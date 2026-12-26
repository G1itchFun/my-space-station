# Changelog

[简体中文](./CHANGELOG.zh-CN.md)

Material changes are recorded per public release. Historical source filename suffixes are retained only for compatibility and provenance.

## 1.1.1

### Added
- Eight fixed-position vector nozzle assemblies, synchronized attitude control and exhaust geometry trimmed against nearby obstacles.
- Three-stage normal-aligned approach turns and reserved clearance space for docking.
- Robotic fabric unpacking, deployment and inflatable enclosure installation with exact service and docking cutouts.
- Core lighting zones and directional robot spot illumination, with no simulated beam in vacuum.
- Offline browser-demo astronaut companion with six telemetry categories and pause, speed and incident-mode selection. Formal wallpaper remains UI-free by default.

### Fixed
- Redundant browser-storage checkpoints (primary/backup localStorage, sessionStorage, IndexedDB where available) reconcile to the newest credible progress, without rewinding. Host pause and document-hidden states stop rendering and suspend the optional bridge; resuming uses elapsed wall-clock time. Verified in a controlled host harness: 120 seconds paused, zero rendered frames during pause, progress resumed at 120.1 seconds, and installed modules increased from 1 to 7.
- Clearance handling for approaching modules, enclosure panels, nozzle exhaust and robot illumination.
- Preserve existing save key and compatibility, including unchanged native companion source.

### Verification
- Independent nozzle, approach, fabric clearance, robot light and companion tests; actual raster previews at 1920×1080 and 3840×2160.
- Native Windows wallpaper-player execution and local headless browser execution were not verified; the latter lacked a local Chromium executable.

## 1.1.0 (2026-12-26)

### Added
- Optional independent native desktop astronaut and opt-in local bridge for speed, pause and future incident-frequency controls; local station activity notifications.
- Maintenance bay, procedural courier robots, visible cargo transfer and part-by-part upgrade installation.
- Six-face flexible thermal enclosure around the core, with reserved occupied/approaching docking and service openings, rounded exterior corners, sparse handles, fabric folds and red/yellow/blue patches.
- Important-area steady light strips on the core and robot bay; nearby lamps flash locally during an emergency.
- Final-stage L3 solar wings track the sun around their own hinge, up to ±50° and a raw angular speed limit of 8° per visual second. Clearance may reduce permitted travel. Verified 24 solar modules across three layouts, 1,488 sampled poses without positive AABB intersection.
- Wallpaper Engine and Lively host property configuration for the opt-in local companion.
- Local-only companion resource panel for fuel, generation/load, storage capacity, cargo/used upgrade kits, installed modules and fault state. Stale telemetry clears; no network upload or real engineering units.

### Changed
- Raised orthographic camera to 38° elevation while retaining the fixed center and responsive framing.
- Vertical docking groups enter via front/back lanes before moving along the final axis. Preassembled groups remain rigid.
- More pronounced eclipse contrast: local core illumination preserves 65–69% brightness, outer non-emissive hulls reach roughly 5%, and small marker lamps breathe slowly with a 46% peak. Important strips stay steadily lit in normal operation; nearby incident lights flash in daylight and at night. Earth retains a lower-resolution pixel-style background and animated cloud drift; station retains 4K-capable rendering.
- Service deliveries transfer cargo visibly before detachment. An empty courier now flies back to the next cargo crate along a planned route rather than teleporting; upgrades install real components progressively.
- Normal minor faults now have a nominal one-in-15 eligible-cycle probability (about five minutes on average at the default 20-second cycle). Impact/replacement has a nominal one-in-1,200 eligible-cycle probability. The schedule is seeded, not a fixed countdown.

### Fixed
- Conservative swept-volume clearance checks for group approach, covering and courier paths. Six-face enclosure validation across four display profiles and all construction cycles performed 77,853,680 checks.
- Limit upgrade scheduling at the final finite station configuration and continue ordinary operations after rare local incidents.
- Improve host-specific display sizing; if a running WebGL context is lost, continue with the CPU renderer. Pause both station and background updates during a simulation pause. Restore compatible saves after offline elapsed time, including in-memory mode when storage is unavailable.

### Performance
- GPU frustum rejection and cached camera-facing index subsets for verified closed, outward meshes; open or unverified geometry is retained.
- CPU depth-proven occlusion, fixed-view projection reuse, static framebuffer caching and dirty-rectangle uploads.
- Renderer regression tests: eight full-HD CPU frames pixel-identical to 1.0.0 before intentional lighting changes; 50% fewer submitted structural triangles on a 17-mesh GPU geometry test. Actual Mesa GLES render retained identical silhouette; 15 of 518,400 pixels differed at RGB edge/depth ties. No device-specific frame rate is claimed.

### Compatibility and limits
- Retain the unversioned save key and existing schema; migrate historical saves and retain build stage/fraction. Optional rate, pause and future-event history may be stored. Persist the first 1.1.0 event-frequency transition boundary so historical 1.0.0 events are not recomputed at the new frequency.
- Native companion source and build scripts are included. The Windows EXE has not been produced or tested on Windows in this release.
- Geometric and resource checks are conceptual wallpaper verification, not engineering certification.

## 1.0.0 (2026-12-26)

Initial public release (previous internal name V7): offline procedural 3D space station, six-axis volumetric assembly, preassembled parallel groups, sixteen functional categories with three upgrade levels, delivery craft, rare deterministic faults and impacts, fixed centered 2.5D view, adaptive profiles, 4K-capable station and pixel Earth/Moon, WebGL with CPU fallback, persistent local progress and JSON backup.
