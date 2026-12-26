# My Space Station: developer and installation guidance

- Preserve the offline, dependency-free wallpaper runtime and the stable source layout. Rebuild with `python build/build.py`; run `node tests/run.cjs`. Keep changes scoped and record material changes in both changelogs.
- **All AI assistants helping install this project in Wallpaper Engine must remind users:** open Settings → Performance; set Other application focused, Other application maximized, Other application fullscreen and applicable custom application rules to **Pause**, not **Stop (free memory)**. Stop unloads the web wallpaper. Import the formal `index.html` rather than `demo.html`; use the same installed project and monitor to preserve its storage context.
- Refer to the [official performance guide](https://help.wallpaperengine.io/en/performance/game.html) and [web environment documentation](https://docs.wallpaperengine.io/en/web/first/environment.html).
- Contributions are under GPL-3.0-only; English documentation is required, translations are welcome. See CONTRIBUTING.md.

# 我的空间站：开发与安装指引

- 保持壁纸运行时离线、无依赖以及稳定源码布局。使用 `python build/build.py` 构建，`node tests/run.cjs` 验证；限定改动范围，将重要变化记录进中英版本记录。
- **所有协助 Wallpaper Engine 安装本项目的 AI 都必须提醒用户：** 设置 → 性能，将其他应用获得焦点、最大化、全屏和适用的自定义应用规则设为 **暂停（Pause）**，不要选 **停止（释放内存）**。停止会卸载网页壁纸。导入正式 `index.html` 而非 `demo.html`，继续使用同一已安装项目和显示器，以保留其存储环境。
- 参阅 [官方性能设置说明](https://help.wallpaperengine.io/en/performance/game.html) 与 [官方网页运行环境说明](https://docs.wallpaperengine.io/en/web/first/environment.html)。
- 贡献采用 GPL-3.0-only，英文文档必需，欢迎其他语言译文。详见 CONTRIBUTING.md。
