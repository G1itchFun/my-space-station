# My Space Station 1.2.0 verification

Build offline HTML with Python 3: `python build/build.py`. Run Node.js regressions with `node tests/run.cjs`. The raster and integrated-runtime tests require `@napi-rs/canvas` (install the testing dependency separately where unavailable). The wallpaper itself does not depend on Node, Python, Canvas packages or a network service. `tests/manifest.json` records the chosen test processes and historical fixtures; the runner temporarily maps original source names into an isolated test directory and removes it afterwards.

Verified in a Linux-hosted Node.js simulation and actual software raster output. The final corrected main runtime generated 3840×2160 daylight (cycle 81.1, 129 installed) and near-total eclipse (cycle 85.5, 130 installed) images; the 1920×1080 preview is a downsample of the actual daylight render. These are not Windows wallpaper player captures or end-user GPU timing benchmarks.

Release integration evidence:
- Eight active maintenance bays and eight packed robot arrivals, three concurrent jobs, actual maintenance/part delivery and upgrade state; zero network calls in the integrated default-off harness.
- Manual cover crossing grows installed modules from 124 to 125; all 14 measured moving frames satisfy actual fabric separation; motion begins only after the gate clears.
- Deterministic sparse event history validated against legacy behavior, two years simulated (3,155,760 cycles), checkpoint restoration, old mode-history/rate preservation and stale checkpoint rejection. Checkpoint sizes/performance are workload-dependent.
- Module lights: 96 patterns, 380 surface patches, 9,500 supported surface samples and 576 orientation cases; covered surfaces suppressed. District lighting: 60 sampled frames over five district fixtures, installed-only distinct lamps, bounded caches.
- Isolated fleet regression checks include 750,000 collision checks, 400 upgrade frames and cargo/upgrade provenance checks.
- District stream replays deterministically with bounded cache; integrated district save checks prevent backwards progress, and tested layer samples did not overlap the primary station. The integrated host simulation stopped painting while hidden/paused and resumed without network calls.

The tests are conceptual simulation checks, not engineering certification. Windows Wallpaper Engine and Lively native execution and device-specific GPU performance have not been independently verified. The previous native desktop companion source is included separately; the revised native panel is deferred. The reported intermittent blue needle artifact was not reproduced and is not represented as fixed. The new attitude-nozzle effects are deferred.

## 1.2.0.7 regressions

From the actual extracted package root: node --expose-gc --max-old-space-size=1300 Source/Wallpaper/tests/qa-ai-packed-full-station.cjs . <separate output directory>. Requires Node, @napi-rs/canvas and Python 3; opens only an isolated temporary localhost broker and operates a demo memory store. For actual prior-package migration, run LATE_RESET=1 node Source/Wallpaper/tests/qa-packed-brand-migration-v1207.cjs <previous Source/Wallpaper/index.html>.
