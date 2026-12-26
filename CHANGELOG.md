# Changelog · 1.2.0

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
