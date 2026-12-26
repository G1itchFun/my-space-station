## 1.2.0.6 display contract

The historical runtime clock below remains the authoritative construction, resource, scheduler and save clock. The displayed construction duration is now virtual world time derived from the rendered Earth longitude: 450 visual seconds per complete turn, formal visual time = runtime elapsed × 0.5, so 900 simulation seconds = exactly 1 virtual day. The negotiated desktop-pet /telemetry/v2 elapsedSeconds field carries virtual seconds; it must never feed back into the simulation or saved runtime. The existing desktop-pet binary already formats these seconds as days/hours/minutes.

建设显示时间：地球旋转一圈就是一天，正式1×每900模拟秒一圈，演示每450模拟秒一圈。不修改旧档累计时间或施工速度。

# 1.2.1.1 Clock-only private test

## Private clock correction 1.2.1.1

- Construction time is the wallpaper's own accumulated simulation clock. Foreground uses the monotonic session clock, immune to wall-clock adjustments. Known hidden/host-paused/frozen intervals continue without rendering or local bridge traffic. At resume or a rate boundary, prefer elapsed monotonic time; only if it was effectively stalled (at most 50 ms) use the nonnegative wall-clock interval once, subtract already-counted monotonic seconds, and apply the previous rate. Reject backward or over-24-hour wall intervals. Wall adjustment within this accepted range while the monotonic clock is frozen cannot be distinguished reliably from true elapsed time.
- Desktop pet 1×/2×/4× and explicit pause (0×) use the same authoritative simulation elapsed, with no second multiplication. Wallpaper Engine does not distinguish its manual pause callback from automatic performance pause, so the host callback suspends rendering rather than construction. Use the desktop pet construction Pause to stop the simulation clock.
- On close, stop the session clock and persist; reopening starts from last reliable elapsed checkpoint, never from time since savedAt or computer shutdown. Background heartbeat attempts checkpoint every five seconds; browser throttling, sleep, power loss or forced termination may leave an unrecorded interval, and a same-session sleep can be ambiguous when clocks stall. No promise of native Windows forced-stop recovery beyond last durable checkpoint. Existing valid save, backup and IndexedDB keys/elapsed unchanged; older epoch-only records without a saved peak remain untouched and require a real exported backup.
- No visual, fleet, resource, event, AI or desktop executable replacement. This private four-segment hotfix is not a public formal release. The same source generated both runtime HTML copies and demo.

## 私有建设时钟修正 1.2.1.1

- 建设时间取壁纸自身累计的空间站模拟时钟，不是电脑的墙上时间。前台仅用单调时钟。已知隐藏/宿主暂停/冻结期间零绘制、无本机联动请求，仍补建设时间。恢复或倍率变化时优先单调钟；仅在单调钟基本冻结（最多50毫秒）时，使用该已知后台区间非负电脑时间差一次，扣除已记时间，按当时倍率计入。负时间差或超过24小时直接拒绝，不截断虚增。后台单调钟冻结时，无法可靠区分24小时内改钟与实际经过。
- 桌宠1×/2×/4×与主动暂停0×使用同一权威建设时钟，不二次相乘。Wallpaper Engine手动暂停与自动性能暂停使用相同回调，无法准确辨别原因；宿主暂停只停止渲染。若要停止建设计时，请用桌宠的建设暂停。
- 关闭时停止本会话并存档，重新打开仅续接最后可靠累计进度，不按保存日期或关机时间补算。后台每5秒尝试存档，宿主节流、睡眠、断电及强杀可能丢失最后未落盘时间；同会话睡眠在计时器冻结时也可能无法区分。保留既有存档/备份/IndexedDB键和有效累计值；只存在旧epoch而没有累计时间记录时，旧值不覆盖，需导入实际备份。
- 不改美术、机器人、资源、事件、AI或桌宠EXE。此为私有四段测试热修，非公开正式版。Source、WallpaperEngine和demo由同一源码生成。

## Actual software verification

- qa-running-clock-v1211.cjs: monotonic foreground, legacy mirror, rate boundaries, 1×/2× wall assistance, 0× pause, repeated resume, backward / >24h rejection, freeze, close/reopen, abnormal exit checkpoint, epoch-only preservation and missing monotonic freeze.
- qa-idb-running-clock-v1211.cjs: asynchronous IDB transaction mock with older local save and missing local save; 840→842 recovered without wall gap. Not actual browser IDB.
- qa-packed-running-clock-v1211.cjs: actual packed formal main, 320×180 host/renderer observation harness. Old 100s restored; hidden+host paused mono 165s; zero hidden draw or network increments; 2× stalled mono +30 wall seconds gives 60 simulation seconds; explicit 0× no increment; 4× 3s gives 12; telemetry/v2 elapsedSeconds matches authoritative 246; 1× stall +30→276; closed/reopened simulated two-year gap retains 276 then advances normally.
- Historical qa-bridge-save-v120.js passes with the new no-offline-wall-clock contract and unchanged event schedule.

No native Windows Wallpaper Engine or device-specific sleep/power-loss verification. No user data was touched.
