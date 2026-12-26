// InputLock native helper (no MSVC needed — compiles with the .NET Framework csc.exe).
// Owns the low-level keyboard/mouse hooks on its own message-pump thread and
// talks to the Electron main process over stdin/stdout (line-delimited JSON).
//
// Commands (stdin, one JSON object per line):
//   {"cmd":"start","mode":<0-4>,"pauseVk":<int>,"paused":<bool>}
//   {"cmd":"setMode","mode":<0-4>}
//   {"cmd":"setPaused","paused":<bool>}
//   {"cmd":"stop"} | {"cmd":"quit"}
// Events (stdout, one JSON object per line):
//   {"event":"ready","ok":true,"error":""} | {"event":"state", ...} | {"event":"stopped"}
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

internal static class Native
{
    public delegate IntPtr LowLevelProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")] public static extern IntPtr SetWindowsHookEx(int idHook, LowLevelProc lpfn, IntPtr hMod, uint dwThreadId);
    [DllImport("user32.dll")] public static extern bool UnhookWindowsHookEx(IntPtr hhk);
    [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
    [DllImport("user32.dll")] public static extern bool TranslateMessage(ref MSG lpMsg);
    [DllImport("user32.dll")] public static extern IntPtr DispatchMessage(ref MSG lpMsg);
    [DllImport("user32.dll")] public static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll", EntryPoint = "GetAsyncKeyState")] public static extern short GetAsyncKeyState(int vKey);
    [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();

    [StructLayout(LayoutKind.Sequential)]
    public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public POINT pt; }
    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int x; public int y; }
    [StructLayout(LayoutKind.Sequential)]
    public struct KBDLLHOOKSTRUCT { public uint vkCode; public uint scanCode; public uint flags; public uint time; public IntPtr dwExtraInfo; }
}

internal sealed class Helper
{
    private const int WH_KEYBOARD_LL = 13;
    private const int WH_MOUSE_LL = 14;
    private const int WM_QUIT = 0x0012;
    private const int WM_KEYDOWN = 0x0100;
    private const int WM_SYSKEYDOWN = 0x0104;
    private const int WM_LBUTTONDOWN = 0x0201;
    private const int WM_RBUTTONDOWN = 0x0204;
    private const int WM_MBUTTONDOWN = 0x0207;
    private const int WM_XBUTTONDOWN = 0x020B;
    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_RBUTTONUP = 0x0205;
    private const int WM_MBUTTONUP = 0x0208;
    private const int WM_XBUTTONUP = 0x020E;
    private const int VK_ESCAPE = 0x1B;
    private const int VK_CONTROL = 0x11;
    private const int VK_MENU = 0x12;
    private const int HOLD_MS = 2000;
    private const int VK_LBUTTON = 0x01;
    private const int VK_RBUTTON = 0x02;
    private const int VK_MBUTTON = 0x04;

    private readonly object _lock = new object();
    private int _mode;           // 0 none, 1 keyboard, 2 mouse, 3 cleaning, 4 touchpad
    private bool _paused;
    private int _pauseVk;
    private int _pauseCount;
    private bool _holdTriggered;
    private long _mouseDownAtMs = -1;
    private int _keyDown;
    private volatile bool _running;
    private Thread _hookThread;
    private uint _hookThreadId;
    private IntPtr _kbHook = IntPtr.Zero;
    private IntPtr _msHook = IntPtr.Zero;
    private Native.LowLevelProc _kbProc;
    private Native.LowLevelProc _msProc;
    private readonly TextWriter _out = Console.Out;

    // ---------------- state pushed to main process ----------------
    private void EmitState()
    {
        long holdLeft = HOLD_MS;
        if (_mouseDownAtMs >= 0)
        {
            long elapsed = Environment.TickCount - _mouseDownAtMs;
            if (elapsed >= HOLD_MS) { _holdTriggered = true; holdLeft = 0; }
            else holdLeft = HOLD_MS - elapsed;
        }
        string line = string.Format(
            "{{\"event\":\"state\",\"mode\":{0},\"paused\":{1},\"pauseCount\":{2},\"holdTriggered\":{3},\"holdMsLeft\":{4},\"keyDown\":{5},\"running\":{6}}}",
            _mode, _paused ? "true" : "false", _pauseCount, _holdTriggered ? "true" : "false",
            holdLeft, _keyDown, _running ? "true" : "false");
        lock (_lock) { _out.WriteLine(line); _out.Flush(); }
    }

    private void EmitReady(bool ok, string error)
    {
        string line = "{\"event\":\"ready\",\"ok\":" + (ok ? "true" : "false") +
                      ",\"error\":" + JsonString(error) + "}";
        lock (_lock) { _out.WriteLine(line); _out.Flush(); }
    }

    private static string JsonString(string s)
    {
        if (s == null) return "\"\"";
        return "\"" + s.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
    }

    private static bool IsMouseMode(int m) { return m == 2 || m == 3 || m == 4; }
    private static bool IsKeyboardMode(int m) { return m == 1 || m == 3; }

    // Ctrl+Alt+Esc = emergency unlock, always recognised (checked in the hook).
    private bool IsEmergencyCombo(int vk)
    {
        return vk == VK_ESCAPE &&
               (Native.GetAsyncKeyState(VK_CONTROL) & -32768) != 0 &&
               (Native.GetAsyncKeyState(VK_MENU) & -32768) != 0;
    }

    private bool IsPauseCombo(int vk)
    {
        if (_pauseVk == 0 || vk != _pauseVk) return false;
        return (Native.GetAsyncKeyState(VK_CONTROL) & -32768) != 0 &&
               (Native.GetAsyncKeyState(VK_MENU) & -32768) != 0;
    }

    // ---------------- hook procs (keep tiny; Windows drops slow hooks) ----------------
    private IntPtr KeyboardProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        try
        {
            if (nCode >= 0 && (wParam == (IntPtr)WM_KEYDOWN || wParam == (IntPtr)WM_SYSKEYDOWN))
            {
                Native.KBDLLHOOKSTRUCT kb = (Native.KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Native.KBDLLHOOKSTRUCT));
                _keyDown = (int)kb.vkCode;
                int m = _mode;
                if (IsEmergencyCombo((int)kb.vkCode))
                {
                    _holdTriggered = true; // reuse the emergency-exit flag
                    return (IntPtr)1;
                }
                if (IsPauseCombo((int)kb.vkCode))
                {
                    // Toggle pause, but never pause on auto-repeat: a held key
                    // must not flip-flop the lock.
                    if ((kb.flags & 0x40000000) == 0)
                    {
                        _paused = !_paused;
                        _pauseCount++;
                    }
                    return (IntPtr)1;
                }
                if (_paused) return Native.CallNextHookEx(_kbHook, nCode, wParam, lParam);
                if (IsKeyboardMode(m)) return (IntPtr)1;
                if ((m == 2 || m == 4) && kb.vkCode == VK_ESCAPE)
                {
                    _holdTriggered = true;
                    return (IntPtr)1;
                }
            }
        }
        catch { }
        return Native.CallNextHookEx(_kbHook, nCode, wParam, lParam);
    }

    private IntPtr MouseProc(int nCode, IntPtr wParam, IntPtr lParam)
    {
        try
        {
            if (nCode >= 0)
            {
                int msg = wParam.ToInt32();
                if (msg == WM_LBUTTONDOWN || msg == WM_RBUTTONDOWN || msg == WM_MBUTTONDOWN || msg == WM_XBUTTONDOWN)
                {
                    // Hold-to-exit: record even while paused/locked so EmitState
                    // can report hold progress and the main process can unlock.
                    if (_mouseDownAtMs < 0) _mouseDownAtMs = Environment.TickCount;
                }
                else if (msg == WM_LBUTTONUP || msg == WM_RBUTTONUP || msg == WM_MBUTTONUP || msg == WM_XBUTTONUP)
                    _mouseDownAtMs = -1;

                if (_paused) return Native.CallNextHookEx(_msHook, nCode, wParam, lParam);
                if (IsMouseMode(_mode)) return (IntPtr)1;
            }
        }
        catch { }
        return Native.CallNextHookEx(_msHook, nCode, wParam, lParam);
    }

    private void HookThreadMain()
    {
        _hookThreadId = Native.GetCurrentThreadId();
        _kbProc = KeyboardProc;
        _msProc = MouseProc; // keep a strong reference: collected delegates silently kill hooks
        _kbHook = Native.SetWindowsHookEx(WH_KEYBOARD_LL, _kbProc, IntPtr.Zero, 0);
        _msHook = Native.SetWindowsHookEx(WH_MOUSE_LL, _msProc, IntPtr.Zero, 0);
        bool ok = _kbHook != IntPtr.Zero && (IsMouseMode(_mode) ? _msHook != IntPtr.Zero : true);
        EmitReady(ok, ok ? "" : "Failed to install input hook");
        // Always install the mouse hook too (hold-to-exit needs it in every mode).
        Native.MSG msg;
        while (Native.GetMessage(out msg, IntPtr.Zero, 0, 0))
        {
            Native.TranslateMessage(ref msg);
            Native.DispatchMessage(ref msg);
        }
        if (_kbHook != IntPtr.Zero) Native.UnhookWindowsHookEx(_kbHook);
        if (_msHook != IntPtr.Zero) Native.UnhookWindowsHookEx(_msHook);
        _kbHook = IntPtr.Zero;
        _msHook = IntPtr.Zero;
    }

    // ---------------- commands ----------------
    public void Start(int mode, int pauseVk, bool paused)
    {
        StopInternal();
        _mode = mode < 0 || mode > 4 ? 0 : mode;
        _pauseVk = pauseVk < 1 || pauseVk > 254 ? 0 : pauseVk;
        _paused = paused;
        _pauseCount = 0;
        _holdTriggered = false;
        _keyDown = 0;
        _mouseDownAtMs = -1;
        _running = true;
        _hookThread = new Thread(HookThreadMain) { IsBackground = true, Name = "InputLockHooks" };
        _hookThread.Start();
        Thread.Sleep(30);
        EmitState();
    }

    public void SetMode(int mode)
    {
        if (!_running) return;
        _mode = mode < 0 || mode > 4 ? 0 : mode;
        EmitState();
    }

    public void SetPaused(bool paused)
    {
        if (!_running) return;
        _paused = paused;
        EmitState();
    }

    private void StopInternal()
    {
        if (_hookThread != null && _hookThread.IsAlive)
        {
            try { Native.PostThreadMessage(_hookThreadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero); } catch { }
            _hookThread.Join(1500);
        }
        _hookThread = null;
        _running = false;
        _mode = 0;
        _paused = false;
        _holdTriggered = false;
        _keyDown = 0;
        _mouseDownAtMs = -1;
    }

    public void Stop()
    {
        StopInternal();
        lock (_lock) { _out.WriteLine("{\"event\":\"stopped\"}"); _out.Flush(); }
    }

    // ---------------- tiny JSON parsing (flat objects only) ----------------
    private static int GetInt(string json, string key, int def)
    {
        string pat = "\"" + key + "\"";
        int i = json.IndexOf(pat, StringComparison.Ordinal);
        if (i < 0) return def;
        int colon = json.IndexOf(':', i + pat.Length);
        if (colon < 0) return def;
        int start = colon + 1;
        while (start < json.Length && (json[start] == ' ' || json[start] == '\t')) start++;
        int end = start;
        if (end < json.Length && json[end] == '-') end++;
        while (end < json.Length && char.IsDigit(json[end])) end++;
        if (end == start) return def;
        int v;
        return int.TryParse(json.Substring(start, end - start), out v) ? v : def;
    }

    private static bool GetBool(string json, string key, bool def)
    {
        string pat = "\"" + key + "\"";
        int i = json.IndexOf(pat, StringComparison.Ordinal);
        if (i < 0) return def;
        int colon = json.IndexOf(':', i + pat.Length);
        if (colon < 0) return def;
        string rest = json.Substring(colon + 1).TrimStart();
        if (rest.StartsWith("true")) return true;
        if (rest.StartsWith("false")) return false;
        return def;
    }

    private static string GetString(string json, string key, string def)
    {
        string pat = "\"" + key + "\"";
        int i = json.IndexOf(pat, StringComparison.Ordinal);
        if (i < 0) return def;
        int colon = json.IndexOf(':', i + pat.Length);
        if (colon < 0) return def;
        int q1 = json.IndexOf('"', colon + 1);
        if (q1 < 0) return def;
        int q2 = json.IndexOf('"', q1 + 1);
        if (q2 < 0) return def;
        return json.Substring(q1 + 1, q2 - q1 - 1);
    }

    public void Run()
    {
        string line;
        while ((line = Console.In.ReadLine()) != null)
        {
            try
            {
                string cmd = GetString(line, "cmd", "");
                if (cmd == "start") Start(GetInt(line, "mode", 0), GetInt(line, "pauseVk", 0), GetBool(line, "paused", false));
                else if (cmd == "setMode") SetMode(GetInt(line, "mode", 0));
                else if (cmd == "setPaused") SetPaused(GetBool(line, "paused", false));
                else if (cmd == "stop") Stop();
                else if (cmd == "quit") { Stop(); return; }
                else if (cmd == "getState") EmitState();
            }
            catch (Exception ex)
            {
                EmitReady(false, ex.Message);
            }
        }
        StopInternal();
    }

    private static void Main()
    {
        try { new Helper().Run(); }
        catch { /* never crash loudly; main process detects EOF */ }
    }
}
