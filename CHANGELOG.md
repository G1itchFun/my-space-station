# Changelog

## 1.2.1

- Public release of verified 1.2.0.7 functionality with the final My Space Station name and approved repository URL.
- Virtual construction duration equals complete rendered Earth rotations; half/full/three-turn tests passed at 1×, 2×, 4×, pause, resume and reopen.
- Native bilingual desktop pets rebuilt; safe explicit new-run reset archived a synthetic 332-module old station, with proof-bound local receipt and no CEF modal dependency.
- Major accident opportunities now average 360 simulation cycles: two active running hours at 1×, 30 minutes at 4×, or eight virtual Earth days. Existing incidents, fragments and repair receipts are retained during schedule migration; unsafe or overlapping opportunities are skipped, and small fault frequency is unchanged.
- Mature-station local AI browser-demo guard correction tested with 95 existing protected reservations, 124→125 modules, occupied port refusal and idempotent retry. Formal AI control remains disabled.
- Actual old/new packed migration preserved all 332 modules, 23645 simulation seconds, original run and storage keys. UI branding and runtime/save identity are separate.
- Offline project manager regenerated with genuine mesh previews and zero broken links. Windows native runtime not tested; intermittent host suspension/freeze remains an environment-specific limitation.

## 1.2.0.7

Fixed mature-station AI connection: actual district reservations now carry distinct IDs without changing any collision volume or authorization rule. Verified on a real local broker with a 124-module demo, adding a hab module to 125.

Unified the visible project name to My Space Station / 我的空间站. Internal save identities, URLs, ports and simulation semantics remain unchanged.

## 1.2.0.6

Construction duration now follows Earth rotation: a complete rendered turn equals 24 virtual hours. The formal wallpaper takes 900 simulation seconds per turn at 1×. Existing speed, pause, background catch-up, resource balance and stored runtime are unchanged. The pet and wallpaper display the same derived clock; reopening does not add closed time.

# Changelog · 1.2.0.5

## 1.2.0.5 — desktop-pet rebuild confirmation fix

- Corrects the actual 1.2.0.4 report that the desktop pet remained on Rebuild unconfirmed. After the user's two confirmations in the native desktop pet, the wallpaper accepts only a fresh, uniquely bound confirmed reset offer and re-verifies it immediately before the atomic new-run commit. No additional browser or Wallpaper Engine modal is required. The desktop pet must be the matching 1.2.0.5 version and the running wallpaper must be visible/connected for the short local lease.
- The local exchange uses distinct random offer/verification challenges and a proof-bound acknowledgement; stale, unconfirmed, mismatched, duplicate and conflicting requests are rejected. Native queue creation is only the actual native button confirmation, never an ordinary HTTP or AI command. The 20-second offer and post-verification 10-second receipt windows are separate. This protects the protocol from stale/mismatched responses, not from a malicious local program emulating the desktop-pet service; it is not cryptographic service authentication. Only start the trusted included pet.
- Existing manual two-step Wallpaper Engine properties and optional keyboard confirmation still work independently. The active run is not cleared: the old graph, resources, robot, repair, cloth, incident, district and event records are archived intact, and a separately namespaced new run begins from zero elapsed and the initial core. Durable IndexedDB transaction/model tests reject missing or uncertain state instead of overwriting old progress.
- Actual packed tests simulated a 332-module station at 23,640 seconds (6h34m). Rebuild passed with the host confirmation function missing, returning false, and throwing an exception; each produced one new zero-time initial core and normal subsequent progress while retaining old records. Wrong client/run, forged challenge, unconfirmed/expired/conflicting request, replay, stale old writes and missing IDB were rejected or isolated. Native binaries are cross-built Windows x64; native Windows host execution and true power interruption are not verified. This is a private test, not a formal public release.

## Private rebuild test 1.2.0.4

- A user-confirmed rebuild creates a new station starting from construction time zero and the initial core, not merely a displayed clock reset. All progress, construction, robot, repair, resource, cloth, incident, event and connected district keys are run-namespaced. The old run remains intact; a complete namespaced raw archive and the new baseline are committed with the active-run pointer in one verified IndexedDB transaction. The next page load uses the new run instead of reviving old mirrors or epochs. Missing durable storage, invalid archive or uncertain pointer fails closed.
- Formal wallpaper entry: in Wallpaper Engine properties, switch both Prepare rebuild and Confirm rebuild off, then enable Prepare, then Confirm in a separate action within 30s. Initial persisted true values never trigger a reset. Alternatively Alt+Shift+R invokes two local confirmations if the host supports keyboard and dialogs. The updated optional bilingual native desktop pet has a Rebuild button enabled for a fresh local target; both native confirmations and wallpaper-side independent confirmation are required. Wallpaper Engine may suppress browser dialogs; use the property sequence in that case. Native receives applied only after the new run is actually committed; transport failure never claims completion. Alt+Shift+B exports the previous verified raw archive if the host supports downloads.
- The previous 1.2.1.1 construction clock correction is retained. No GUI is permanently displayed on the wallpaper.
- Windows x64 companion binaries were cross-compiled and C++ protocol/panel tests passed; actual packed JS reset and failure isolation tested with a transactional IndexedDB model. Native Windows Wallpaper Engine/Lively reset dialogs, storage power-loss and real executable runtime remain to test. This private four-segment package is not a public release. Keep the original installed project/origin so existing saves remain visible; do not delete old storage.

## Private clock correction 1.2.1.1

- Construction time is the wallpaper's own accumulated simulation clock. Foreground uses the monotonic session clock, immune to wall-clock adjustments. Known hidden/host-paused/frozen intervals continue without rendering or local bridge traffic. At resume or a rate boundary, prefer elapsed monotonic time; only if it was effectively stalled (at most 50 ms) use the nonnegative wall-clock interval once, subtract already-counted monotonic seconds, and apply the previous rate. Reject backward or over-24-hour wall intervals. Wall adjustment within this accepted range while the monotonic clock is frozen cannot be distinguished reliably from true elapsed time.
- Desktop pet 1×/2×/4× and explicit pause (0×) use the same authoritative simulation elapsed, with no second multiplication. Wallpaper Engine does not distinguish its manual pause callback from automatic performance pause, so the host callback suspends rendering rather than construction. Use the desktop pet construction Pause to stop the simulation clock.
- On close, stop the session clock and persist; reopening starts from last reliable elapsed checkpoint, never from time since savedAt or computer shutdown. Background heartbeat attempts checkpoint every five seconds; browser throttling, sleep, power loss or forced termination may leave an unrecorded interval, and a same-session sleep can be ambiguous when clocks stall. No promise of native Windows forced-stop recovery beyond last durable checkpoint. Existing valid save, backup and IndexedDB keys/elapsed unchanged; older epoch-only records without a saved peak remain untouched and require a real exported backup.
- No visual, fleet, resource, event, AI or desktop executable replacement. This private four-segment hotfix is not a public formal release. The same source generated both runtime HTML copies and demo.

## 1.2.1
 
- Core enclosure: uniform non-emissive cobalt-blue padded soft skin, rounded inflation, precisely fitted equipment roots, sequential robot transport, unfolding and inflation, reserved apertures opening only when needed. External storage housings remain white.
- Fleet: up to twelve real robot bays, up to six concurrently routed service jobs subject to actual clearance/resources, actual retrieved repair kits, work duration and return receipts, pending retries and saved mid-task states. RCS visualization comes from actual robot motion.
- Severe incidents: persistent real damaged modules and visible fragments; repairs require actual allocated kits and completed on-site work; individual fragments are carried to a physical cache by real robots before clearance. Remaining unreachable work stays pending; automatic retirement/replacement is not enabled.
- Completed remote districts can physically connect through a reserved bridge/truss if a safe route and actual supply exist. If the connected graph is full or a route is unavailable, deterministic remote construction continues without falsely registering a physical connection. Existing distant districts are not teleported.
- Corrected construction gating and material lighting. More stable bounded caches and route planning; actual hidden wallpaper does not render or exchange local telemetry.
- Desktop pet displays elapsed construction time and supports 1×, 2×, 4×. Previous low-speed settings migrate without clearing history. Local optional pet remains stationary by default.
- Offline Project Manager and optional local AIBridge for browser preview. No formal Wallpaper Engine authorization for AI commands; disabled by default.
- Fine nylon weave rendering, all-module L5 expansion, per-module lifetime and a destructive station reset are not enabled in this release.

## 1.2.0.2

- Smooth Earth and cloud movement using fractional pixel sampling and a bounded 30 FPS background cadence. No change to Earth size or base resolution.
- Smooth solar wing hinge motion with unchanged collision-clearance constraints.
- Native pet panel does not activate the foreground window; local connection errors are clearer.


- In this private test, active wallpaper automatically attempts the existing local connection after the user opens the pet bridge. The pet defaults to stationary idle.

## 1.2.0.1

- Improved the visibility of short attitude-control plumes, with a distinct acceleration/braking palette. Construction, storage identifiers and geometry are unchanged.
- Consolidated manual wallpaper import and optional bilingual Windows desktop pet.


## Added / Changed / Fixed

- The original station remains centered and does not shrink indefinitely. Additional independently bounded construction districts grow alongside it, with deterministic zone planning, compact historical state, local energy/fuel/cargo accounting and bounded live caches.
- District freight and construction approach from the lateral screen edge, then align for docking. Canvas edge clipping avoids overlap with the primary station; the final approach is animated rather than teleported.
- The main station and districts share oriented surface-mounted module lights. Fabric covers and covered docking/service regions suppress hidden lamps. Normal eclipse rendering retains localized lights.
- The planned maintenance network reserves robot service paths and covering openings in advance. The fleet can scale to eight independent robots; upgrades require cargo-delivered parts and staged installation.
- Redundant persistence and sparse event checkpoints preserve deterministic history across compatible updates and avoid replaying long intervals indiscriminately.
- Rendering uses bounded caches, scene bounds, responsive backing sizes and CPU fallback, with optional browser control/telemetry; local control is off by default.

Native Windows wallpaper execution has not been independently verified here. The separate native companion remains the existing source edition; a revised native panel layout and additional attitude-nozzle effects are deferred. An intermittent reported blue needle artifact could not be reproduced and is not claimed fixed.

## Verification

Verified in the Linux Node.js integration harness: eight active robot bays, three simultaneous jobs, genuine upgrade and zero network calls. Manual cover crossing: 124→125 modules, 14 moving frames with actual fabric clearance and no early motion. Actual 3840×2160 daylight and eclipse raster previews. [Testing details](./docs/TESTING.md).

## Installation

Manual import only. Extract the supported Wallpaper Engine project ZIP and manually select `index.html` in Wallpaper Engine. Prior one-click scripts are not supported.
