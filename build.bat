@echo off
title Build InputLock.exe
cd /d "%~dp0"
echo The C# hook helper is compiled with the built-in .NET Framework csc.exe - no Visual Studio needed.
call npm install
if errorlevel 1 pause & exit /b 1
call npm run pack
echo.
echo Done: release\InputLock Setup*.exe  (installer)  /  release\win-unpacked\InputLock.exe (portable)
pause
