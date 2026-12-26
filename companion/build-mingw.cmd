@echo off
cd /d "%~dp0"
g++ -std=c++17 -O2 -municode -mwindows -static -finput-charset=UTF-8 -DORBIT_PET_ENGLISH=0 orbit_pet.cpp -o WoDeKongJianZhan_Pet.exe -lws2_32 -luser32 -lgdi32 -lshell32 -lbcrypt
if errorlevel 1 exit /b 1
g++ -std=c++17 -O2 -municode -mwindows -static -finput-charset=UTF-8 -DORBIT_PET_ENGLISH=1 orbit_pet.cpp -o MySpaceStationPet.exe -lws2_32 -luser32 -lgdi32 -lshell32 -lbcrypt
if errorlevel 1 exit /b 1
