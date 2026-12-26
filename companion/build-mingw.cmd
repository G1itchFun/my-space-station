@echo off
cd /d "%~dp0"
g++ -std=c++17 -O2 -municode -mwindows -static -finput-charset=UTF-8 orbit_pet.cpp -o OrbitPet.exe -lws2_32 -luser32 -lgdi32 -lshell32 -lbcrypt
if errorlevel 1 exit /b 1
echo Built OrbitPet.exe
