This source directory contains the offline ProjectManager generator and UI. Open the generated ProjectManager/index.html from the complete My Space Station 1.2.1 release ZIP, not the flattened source checkout.

# Offline Project Manager

Extract the entire My Space Station package and open ProjectManager/index.html directly in a browser. No server, account or internet is required. Search and filter the actual package files, select English or Chinese, and switch the available distinct model mesh stages. An executable link is only a local file link; browsers may download rather than run it. The manager never auto-starts programs.

## Packaging

Copy ProjectManager and the root AGENTS.md into the final assembled package, preserving folder paths. Run from the package root:

- python ProjectManager/generate.py --root . --require-previews
- python ProjectManager/generate.py --root . --verify-only

The generator reads actual files and the build manifest, uses Node with @napi-rs/canvas and the included project CPU renderer to render actual model previews. Dependencies are needed only by the packaging process, never by the shipped manager or wallpaper. Re-run after every package change. It refuses missing image/source/link targets and stale catalogs. Distinct mesh levels are identified by real geometry hashes, not declared guesses. A source present but not in the active build is listed as a file, not falsely rendered as an active implemented model.

Optional QA: python ProjectManager/qa-manager.py . uses lxml, Pillow and Node for static HTML parsing, actual thumbnail validation, and JavaScript interactions with a real generated HTML-derived DOM harness. model-preview-montage.png is an actual CPU model-render montage, not a browser screenshot. The cloud environment's Chromium executable was absent, so native file:// browser presentation was not verified there. Static HTML and links are validated, and the shipped page performs zero network requests. A browser with normal local-file support is needed for interactive use.

The generated index/catalog describe the assembled formal 1.2.1 release package. Regenerate after subsequent package changes; the file inventory reflects this package, not an older sample. No future roadmap capability is presented as currently implemented.

This generated manager describes the formal 1.2.1 release generated from verified private 1.2.0.7; all preceding archives are unchanged.


Repository / 项目仓库: https://github.com/G1itchFun/my-space-station
Release / 正式下载: https://github.com/G1itchFun/my-space-station/releases/tag/v1.2.1
