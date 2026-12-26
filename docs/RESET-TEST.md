# Private rebuild verification 1.2.0.5

## Private rebuild test 1.2.0.4

- A user-confirmed rebuild creates a new station starting from construction time zero and the initial core, not merely a displayed clock reset. All progress, construction, robot, repair, resource, cloth, incident, event and connected district keys are run-namespaced. The old run remains intact; a complete namespaced raw archive and the new baseline are committed with the active-run pointer in one verified IndexedDB transaction. The next page load uses the new run instead of reviving old mirrors or epochs. Missing durable storage, invalid archive or uncertain pointer fails closed.
- Formal wallpaper entry: in Wallpaper Engine properties, switch both Prepare rebuild and Confirm rebuild off, then enable Prepare, then Confirm in a separate action within 30s. Initial persisted true values never trigger a reset. Alternatively Alt+Shift+R invokes two local confirmations if the host supports keyboard and dialogs. The updated optional bilingual native desktop pet has a Rebuild button enabled for a fresh local target; two native confirmations and a freshly reverified local request are required. No wallpaper modal is required. Native receives applied only after the new run is actually committed; transport failure never claims completion. Alt+Shift+B exports the previous verified raw archive if the host supports downloads.
- The previous 1.2.1.1 construction clock correction is retained. No GUI is permanently displayed on the wallpaper.
- Windows x64 companion binaries were cross-compiled and C++ protocol/panel tests passed; actual packed JS reset and failure isolation tested with a transactional IndexedDB model. Native Windows Wallpaper Engine/Lively reset dialogs, storage power-loss and real executable runtime remain to test. This private four-segment package is not a public release. Keep the original installed project/origin so existing saves remain visible; do not delete old storage.

## 私有重新建造测试版 1.2.0.4

- 用户确认后真正开全新空间站：建设累计时间归零，只有初始核心开始重新建造，不是只改显示。所有建设、机器人、维修、资源、布、事故、事件、副站等实际存档按运行分支隔离。原旧档不删除；完整旧原始记录归档、新0秒基线和活动分支指针在同一个经验证的IndexedDB事务提交，重开不会把原镜像和旧epoch带回新站。无法验证持久存储、归档损坏或指针状态不明时停止，拒绝误重置。
- 正式壁纸操作：Wallpaper Engine属性中先关闭“准备重新建造”与“确认重新建造”，再开启准备，30秒内另行开启确认。初次加载即为true的旧设置不会触发。也可在支持键盘/对话框的宿主使用Alt+Shift+R，两次本地确认。新版可选中英文原生桌宠增加“重新建造”按键，必须有效本地目标、两次桌宠确认及有效重新校验的本机请求；无需另一个壁纸弹窗。原生只有真实新分支已提交才收到成功回执；传输中断不能假报。宿主允许下载时Alt+Shift+B可导出上一个真实旧档原始归档。
- 保留1.2.1.1建设时钟修复，无壁纸常驻UI。
- Windows x64桌宠已交叉编译，C++协议与面板测试通过；真实packed JS重置和异常隔离使用事务型IndexedDB模型测试。Windows Wallpaper Engine/Lively真实弹窗、断电持久性和原生EXE运行仍待实机验证。此四段为私有测试包，非公开正式版。更新保留同一安装项目/存储来源，勿删旧存档。

## Reproducible tests

- node tests/qa-run-reset-v1212.cjs — wrong target, cancel, expired, checkpoint fail, authorization fail, atomic transaction abort, old pointer retained, duplicate stale writer, exact full archive export, unrelated data excluded, old epoch not used, missing pointer/archive lock.
- node tests/qa-packed-reset-v1212.cjs — actual packed runtime seeded with 4000s and primary done122, expired confirmation progresses to 4031s, old raw 13 local/4 session keys plus IDB base archive, new 0s / one core / no old robots, repair stock or severe event, five seconds advances to five, stale pagehide isolated, old true properties do not re-trigger.
- NATIVE_RESET=1 node tests/qa-packed-reset-v1212.cjs — real packed bridge with controlled native-response mock; reject forged/unconfirmed/wrong-target/expired/conflicting responses then actual safe branch commit, immediate pending recheck, applied receipt before reload, new 0s; old records unaffected.
- node tests/qa-reset-bridge.cjs — protocol fixture. Cross-language C++ probe verified separately; compile Source/DesktopPet/reset-bridge-probe.cpp and pass its binary path to node tests/qa-reset-bridge-native.cjs.
- 1.2.1.1 running-clock, IDB mirror and packed clock regression again pass.

No real user save modified. Test mock IndexedDB enforces atomic commit/abort; not actual Windows session or power interruption. Native PE32+ x64 built and source is included.

## 1.2.0.5 — desktop-pet rebuild confirmation fix

- Corrects the actual 1.2.0.4 report that the desktop pet remained on Rebuild unconfirmed. After the user's two confirmations in the native desktop pet, the wallpaper accepts only a fresh, uniquely bound confirmed reset offer and re-verifies it immediately before the atomic new-run commit. No additional browser or Wallpaper Engine modal is required. The desktop pet must be the matching 1.2.0.5 version and the running wallpaper must be visible/connected for the short local lease.
- The local exchange uses distinct random offer/verification challenges and a proof-bound acknowledgement; stale, unconfirmed, mismatched, duplicate and conflicting requests are rejected. Native queue creation is only the actual native button confirmation, never an ordinary HTTP or AI command. The 20-second offer and post-verification 10-second receipt windows are separate. This protects the protocol from stale/mismatched responses, not from a malicious local program emulating the desktop-pet service; it is not cryptographic service authentication. Only start the trusted included pet.
- Existing manual two-step Wallpaper Engine properties and optional keyboard confirmation still work independently. The active run is not cleared: the old graph, resources, robot, repair, cloth, incident, district and event records are archived intact, and a separately namespaced new run begins from zero elapsed and the initial core. Durable IndexedDB transaction/model tests reject missing or uncertain state instead of overwriting old progress.
- Actual packed tests simulated a 332-module station at 23,640 seconds (6h34m). Rebuild passed with the host confirmation function missing, returning false, and throwing an exception; each produced one new zero-time initial core and normal subsequent progress while retaining old records. Wrong client/run, forged challenge, unconfirmed/expired/conflicting request, replay, stale old writes and missing IDB were rejected or isolated. Native binaries are cross-built Windows x64; native Windows host execution and true power interruption are not verified. This is a private test, not a formal public release.

## 1.2.0.5 桌宠重置确认修复

- 修复1.2.0.4实际使用时桌宠显示“重置未确认”。在新版桌宠点击“重新建造”并完成两次原生确认后，壁纸只接受唯一活动run/client绑定的已确认短期请求，并在原子切换前最后复核，不再要求 Wallpaper Engine 或 CEF 再弹确认框。请同时更换1.2.0.5壁纸和桌宠EXE，并保持壁纸处于显示/已联动状态。
- 使用独立随机offer/verify挑战及匹配proof成功回执，拒绝过期、未确认、错误目标、冲突、重复请求；只有真实桌宠按钮确认能发起队列，普通HTTP或AI不提供发起接口。待确认20秒与最终验证后10秒回执窗口分开。此机制防旧响应误用，不等同服务身份加密认证，不能抵御恶意本机程序冒充桌宠。只运行可信的随包桌宠。
- Wallpaper Engine属性的两步确认仍为独立备用入口（先关闭准备和确认、再分别开启），快捷键仍可用。真正从0秒和初始核心建立新运行，完整旧图、资源、机器人、维修、布、事故、副站及事件档隔离保留。不可靠或不明确的持久存储状态拒绝误重置。
- 真实packed程序模拟了23640秒（6小时34分）、恰好332舱的旧站：宿主confirm函数不存在、返回false、抛错误三种情形均重置成功，各自从0秒/1核心开始，5秒正常推进；旧档完整保留。伪造、错run/client、未确认、过期、冲突和重放拒绝，迟到旧写隔离，丢失IDB闭锁。桌宠Windows x64交叉编译；Windows宿主实机、真实断电仍未验证。此包是私有测试版，不是公开正式版。


## Exact late-stage QA

Run LATE_RESET=1 NATIVE_RESET=1 NATIVE_MODAL=missing node tests/qa-packed-reset-v1212.cjs, repeat with NATIVE_MODAL=false and NATIVE_MODAL=throw. All three use exact packed real runtime, seeded 23640s and 332 installed modules, and transactional IndexedDB model. Old exact raw archive retained. Native C++/JS challenge protocol tested separately, including 19.9s verification then valid receipt at 22s. No user data touched.
