# Changelog · 1.2.1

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
