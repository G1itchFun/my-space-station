@echo off
cd /d "%~dp0"
where cl >nul 2>nul
if errorlevel 1 (
  echo Run this script from the x64 Native Tools Command Prompt for Visual Studio.
  pause
  exit /b 1
)
cl /nologo /std:c++17 /utf-8 /O2 /EHsc /MT /DUNICODE /D_UNICODE orbit_pet.cpp /Fe:OrbitPet.exe user32.lib gdi32.lib shell32.lib ws2_32.lib bcrypt.lib /link /SUBSYSTEM:WINDOWS
if errorlevel 1 exit /b 1
echo Built OrbitPet.exe
