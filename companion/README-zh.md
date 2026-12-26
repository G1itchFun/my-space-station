# Orbit Pet 1.1.0 · 离线太空人桌宠

本项目是原生 Win32 C++17 独立桌宠源码，不依赖 Qt、Electron、在线 API 或图片文件。像素太空人由程序直接绘制，支持桌面走动、拖动、庆祝和维修动画。

## 构建与运行

在 Windows 的 Visual Studio Build Tools（含 C++ 桌面开发组件）x64 Native Tools Command Prompt 中打开本文件夹，运行 `build-msvc.cmd`。生成 `OrbitPet.exe`。如已有 MinGW-w64，则可运行 `build-mingw.cmd`。

直接双击 `OrbitPet.exe`：独立离线模式。点击像素太空人（或托盘图标）打开紧凑控制面板，直接选择 0.25×、0.5×、1×、2×、4× 倍速及随机事件档位，暂停/继续建造、暂停/继续走动、开启/断开联动或退出。拖曳太空人可改变桌面位置。没有聊天框、文本输入或云 AI。

命令行可用 `OrbitPet.exe --bridge --scale=3`，比例可选择 2–5。

## 壁纸联动协议

联动默认关闭。通过面板开启，或以 `--bridge` 启动，仅监听 `127.0.0.1:37641`，不对局域网或互联网开放，不主动访问网络，不读取壁纸或用户文件，不自启动。

- `POST http://127.0.0.1:37641/event`，`Content-Type: text/plain`，正文 `dock`、`fault`、`repair`、`upgrade`、`celebrate` 或 `idle`。对接和升级触发庆祝，故障和维修触发维修动画。
- `GET http://127.0.0.1:37641/command`，只读返回 `{"seq":0,"speed":1,"paused":false,"eventMode":"normal"}`。点击控制选项后，设置发生变化时 seq 增加。壁纸端需轮询并应用；未开启或没有支持此协议的壁纸时，桌宠仍然独立运行。
- 只接受无 Origin 请求、`null` 文件源，以及本机 localhost/127.0.0.1 和 Lively WebView2 生成的十六进制前缀 .localhost 的 HTTP(S) 源。拒绝外站网页、未知事件、超长正文和其他路径。无网络数据上传或持久化。

本源码可以使用 0BSD 许可自由修改，兼容 GPLv3。

## 已验证与待验证

Linux 下 `g++ -std=c++17 -O2 -Wall -Wextra -pedantic tests.cpp -o pet-tests && ./pet-tests` 已通过 192 种动画状态及 HTTP/命令解析、CORS 测试（含 Lively WebView2 本地虚拟主机与公网伪装拒绝）。本云端没有 Windows SDK、MinGW 或 Wine，因此尚未实际编译 Win32 可执行文件，也没有在 Windows 桌面运行验证。请在 Windows 上用上述构建脚本编译运行。

## 第三方桌宠或本机程序控制壁纸

联动开启后，`GET /status` 返回安全状态（API 版本、联动开启、当前设置、是否要求写入密钥），`GET /command` 返回当前设置，均不返回密钥。桌宠面板中的「复制密钥」按钮会将本次联动随机生成的 32 位十六进制密钥复制到本机剪贴板；断开再开启联动会生成新密钥。

第三方程序只有持有该密钥才能写入：向 `POST http://127.0.0.1:37641/command` 提交 `Content-Type: application/x-www-form-urlencoded`、请求头 `X-Orbit-Key: <本机密钥>`，正文例如 `speed=2&paused=false&eventMode=low`。三个字段可独立提供，速度仅 0.25/0.5/1/2/4，暂停仅 true/false，随机事件仅 off/low/normal/high。成功返回 HTTP 200 和当前设置 JSON；无有效密钥返回 401，非法字段或取值返回 400。状态变化原子更新，不接受任意命令或程序执行。

例如，Windows PowerShell 本地调用（将 `$key` 替换成自己复制的密钥）：

```powershell
$key = '自己的32位密钥'
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:37641/command -Headers @{'X-Orbit-Key'=$key} -ContentType 'application/x-www-form-urlencoded' -Body 'speed=2&eventMode=low'
```

授权只影响本机壁纸的这三个设置。命令端口仍仅监听回环地址，不接收远程网页源。

## 空间站资源显示（1.1.0）

联动开启且壁纸端已开启「Enable local Orbit Pet integration」后，壁纸会通过本机 127.0.0.1:37641 向桌宠发送资源状态。点击桌宠打开选择面板，下方资源区实时显示燃料量与上限、发电与耗电、储能容量、累计货运与已经用于升级的组件、建造舱段数量和故障状态。资源数字均为壁纸已有的模拟单位，并非真实升、千瓦或千瓦时。当前没有独立电池荷电量模型，因此仅显示储能容量；没有添加水、氧气、热控等新系统。

`POST /telemetry` 使用 `Content-Type: text/plain`，仅允许九个约定字段，每秒至多一次，正文最多 256 字节。例如：

```text
fuel=10.000&fuelCapacity=12.000&generation=24.000&load=3.500&bufferCapacity=18.000&cargoDelivered=32.000&kitsUsed=6&installed=29&status=normal
```

状态仅可为 normal、fault、impact、depart、replace。未知、重复、缺失字段或非法数值会拒绝；该接口只更新资源显示，不执行命令或写入任何文件。控制接口仍要求本机密钥。断开联动或超过 5.5 秒未收到资源更新时，显示空值和明确的连接状态。
