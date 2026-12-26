# Build and verification

The build manifest in `build/manifest.json` fixes the dependency order. Python 3 rebuilds the self-contained HTML files.

```sh
python build/build.py
node tests/run.cjs
```

The dependency-free Node suite tests module/batch scheduling, geometry, approach/cover clearance, deterministic incidents, save migration, optional loopback bridge, pixel-host sizing and renderer regressions, including local night lights, breathing and emergency lamp overrides. Versioned 1.0.0 regression fixtures under `tests/fixtures/` are regression inputs only and are never bundled into the production runtime.

Optional actual raster utilities require `@napi-rs/canvas` to be installed locally:

```sh
node tests/render-preview.cjs 1920 1080
node tests/render-cover.cjs
node tests/test-compat.cjs
node tests/test-host-runtime.cjs
```

Generated screenshots go under `tests/artifacts/`. The wallpaper itself does not need this dependency, a build server, or a network connection.

Native companion build instructions and portable C++ tests are in [companion](../companion/README.md). No native Windows runtime or frame-rate claims are made by these software checks.
