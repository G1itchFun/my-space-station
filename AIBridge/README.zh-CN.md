# 可选本机 AI 建造接口

**本版仅支持网页预览接入。** 正式 Wallpaper Engine 壁纸没有可信的外部 AI 授权入口，不能声称已支持正式运行时接入。壁纸平常离线运行，不需要启动此服务。已有原生桌宠遥测控制接口与这里的建造接口是两套功能。

## 启用

1. 完整解压总包，在 AIBridge 文件夹打开终端，运行 `python broker.py`（Python 3.10+，仅标准库）。亲自核对提示并输入 `ENABLE`。服务仅监听 127.0.0.1:37642，无需注册或安装依赖。
2. 打开壁纸源码目录中的 `demo.html`，打开网页桌宠 → 编辑 → 本机 AI 接入 → 填端口 37642 和终端显示的**壁纸专用密钥**，核对并确认。
3. 只向可信的本机 AI 客户端提供另一个 **AI client token**。它用固定本机 HTTP 接口提交结构化请求，不能执行代码。不要将密钥加入 URL、日志、源码、存档或 GitHub。两个密钥只保留在会话内存中。
4. 不再使用时，在预览选择断开 AI 并禁用，再按 Ctrl+C 停止服务。壁纸切后台暂停轮询；显式授权未撤销时恢复前台才恢复。已经持久化入队的任务不因断连被删除。

预览存档可能是临时的；建议完整独立副本测试，避免影响正式进度。真实浏览器可能因 file:// 安全策略拒绝本机调用；不要关闭安全机制或开放远程来源。本次在云端真实本机 HTTP 和真实 JS 建造程序上验证，Windows 原生 Wallpaper Engine 未实测。

## 接口

每次请求携带 `Authorization: Bearer <AI client token>`。POST 为 UTF-8 JSON（最多2048字节），GET 无请求体。

| 方法 | 路径 | 用途 |
|---|---|---|
| GET | /v1/build-state | 获取已建舱段、接口、资源、队列及状态版本 |
| POST | /v1/preview | 安全校验，不入队、不扣物资 |
| POST | /v1/commands | 将结构化建造指令提交实际队列 |

每项新任务使用独立固定 ASCII ID，不得使用 manual- 前缀。先预览，再提交相同 JSON。提交或执行时状态变化仍可能被拒绝。重试超时任务必须复用原 ID 与完全相同的请求体，避免重复建造。

```json
{"schema":1,"id":"ai-add-001","action":"add","parentId":0,"direction":"-x","moduleType":"storage"}
{"schema":1,"id":"ai-up-001","action":"upgrade","targetId":26,"level":2}
{"schema":1,"id":"ai-maint-001","action":"maintenance","targetId":26}
{"schema":1,"id":"ai-remove-001","action":"remove","targetId":26}
{"schema":1,"id":"ai-replace-001","action":"replace","targetId":26}
{"schema":1,"id":"ai-cargo-001","action":"resupply","kind":"cargo"}
```

每行是独立请求示例，舱段 ID 和类型从实际状态获取。六向接口、逐级升级、燃料/货运补给；所有空间占位、资源余量、碰撞、保护舱段、真实部件与任务执行、存档均由壁纸本身校验。单任务并发，每秒最多12个请求、3次提交，8秒超时。拒绝非本机连接、错误 Host、外站 Origin、错误密钥、未知地址或超限内容。严禁向公网、局域网、隧道、反向代理暴露服务。

200 预览/读取/重复，202 已入队，409 相同ID不同内容，422 安全拒绝，429 限流/繁忙（稍后重试），503 未接入/暂不可用/存档待核验，504 结果未知（原ID原内容重试）。入队不是建造完成，应读取实际状态确认。英文指南含 Python 客户端例子。

## 测试及后续

维护者在解压根目录运行 `python AIBridge/qa-broker.py Source/Wallpaper`（测试另需 Node.js 18+）。测试会运行真实本地 HTTP 和真实建造 JS，检查预览、提交、幂等、存档、密钥隔离、远程来源/Host 拒绝、限流与后台停止。


Repository / 项目仓库: https://github.com/G1itchFun/my-space-station
