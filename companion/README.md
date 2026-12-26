# Orbit Pet R2 — native Windows x64 desktop pet

Extract and run **OrbitPet.exe** for English, or **GuidaoChongwu_OrbitPet.exe** for Chinese. Close the older pet or the other edition first; do not run both simultaneously. No installation, administrator privileges, SDK or PowerShell required.

R2 replaces the light, clipped Win32 controls with a compact dark navy pixel-style panel. Each edition shows a single language and uses actual text measurements and per-monitor DPI sizing. Click the pet to open or close the panel; drag the pet to move it. The panel X closes only the panel. To quit the application, right-click its astronaut icon in the Windows notification area (including the hidden-icons area) or right-click the pet and choose **Exit pet**. The panel Exit button also closes the process. No auto-start or resident background process is added.

Bridge networking is disabled by default; **Connect** enables only the loopback listener 127.0.0.1:37641. Enable the corresponding wallpaper property to receive existing station telemetry and use speed, incident and pause controls. External local control requires the per-session key. No external internet connection. Quitting stops the bridge and timers.

The two actual x64 PE executables were cross-compiled with signed official Debian MinGW-w64 GCC 14. Portable tests cover 16 DPI/workarea cases, 240 nonoverlapping button targets, resource number formatting and the original 192 sprite/protocol cases. The older R1 EXE was actually opened by the user; the changed R2 UI has not yet been tested on Windows. The compiled binaries are included unchanged in the 1.2.1 release. Source and 0BSD license are included. If Windows security policy prevents running the program, verify its origin and follow the existing policy rather than disable protection.

R3 (private 1.2.0.2 test): The pet control panel no longer requests foreground activation. Its buttons remain clickable; the existing wallpaper may still be paused by its host. The bridge status reports actual Winsock start/bind failures, including port 37641 in use (10048) and access denied (10013). With the bridge explicitly enabled, the local diagnostic endpoint is http://127.0.0.1:37641/status (read-only, no key required). If the panel says Bridge on · Waiting, bind/listen already succeeded, but wallpaper telemetry has not arrived. Native R3 execution and the reported connection failure still require Windows verification.

The pet now starts stationary by default. Idle animation and manual dragging remain; choose Start walk to enable autonomous walking.

1.2.1: shows the current wallpaper construction elapsed time (days/hours/minutes) from the actual save via negotiated telemetry/v2. Older versions retain the original nine-field telemetry and show no elapsed value. No reset control or reset endpoint is available. Windows execution still needs testing.

The construction-speed controls offer 1×, 2× and 4× only. Old 0.25×/0.5× commands safely normalize to 1× without resetting the station. The underlying formal wallpaper time unit is unchanged.
