@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%Start-RapiFile.ps1"
if errorlevel 1 (
  echo.
  echo [ERROR] RapiFile mengalami masalah saat dijalankan.
  pause
)
endlocal
