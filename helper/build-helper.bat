@echo off
cd /d "%~dp0"
set CSC=C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist "%CSC%" set CSC=C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe
"%CSC%" /nologo /optimize+ /out:InputLockHelper.exe InputLockHelper.cs
if errorlevel 1 exit /b 1
echo Built InputLockHelper.exe
