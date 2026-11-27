# BQ or Bust — SPEC_V2：路线 A（Three.js 低多边形 3D 街道）重构开发文档

| 项目 | 内容 |
| --- | --- |
| 文档版本 | 2.0-draft |
| 日期 | 2026-11-27 |
| 适用代码库 | 当前工作区（`client/` + `server/`） |
| 输入依据 | `SPEC.md`、`ACCEPTANCE.md`、`doc_update_v2.md`（路线 A 方案） |
| 本轮范围 | **仅文档，不改代码** |
| 改造范围 | 仅前端 `client/`；`server/`、SQLite、API 契约、排行榜、OG、Docker 不改 |
| 状态 | 待评审；需先确认第 11 节的 D1–D3 |

---

## 0. 一页结论

### 0.1 可行性判断

**路线 A 可行，但不是“把 `RaceScreen` 换成一块 Three.js 画布”这么简单。**

当前代码的分层非常适合做这件事：

- [simulator.ts](client/src/engine/simulator.ts) 是纯状态机，随机数全部走 `SeededRng`；
- [App.tsx](client/src/App.tsx) 只持有 `RaceSession` 并做屏幕切换；
- [RaceScreen.tsx](client/src/components/RaceScreen.tsx) 是纯展示层，不参与数值计算；
- [adService.ts](client/src/services/adService.ts)、[shareCard.ts](client/src/utils/shareCard.ts)、`server/` 与前端游戏逻辑完全解耦；
- [events.json](client/src/data/events.json) 已有 64 条事件，不需要重写内容。

因此可以做到：**换渲染与操作层，保留结算骨架、后端、广告、分享卡与合规页。**

真正的工作量与风险集中在三件事：

1. **确定性边界**：实时操作如果影响成绩，原本“同 seed + 同选择 = 同结果”的验收定义必须修订为“同 seed + 同选择 + 同输入轨迹 = 同结果”；Classic 模式保留旧标准。
2. **移动端性能**：375px 宽、低端 Android、iOS Safari 上稳定跑 60fps，需要对象池、实例化、无阴影、像素比上限、质量档位和自动降级。
3. **动效与美术打磨**：纯代码 Low-Poly 场景能做出干净、有辨识度的效果，但不会像 AAA 实景；目标应是“风格化、可读、搞笑、流畅”，不是写实。

**结论：建议按 Phase 0 → 5 推进，并在 Phase 1 结束设置性能 Go/No-Go 门禁。** 若目标机型实测低于 45fps 且优化无效，渲染层可切换到路线 B（2.5D Canvas），引擎 seam 与验收体系不变。

### 0.2 关键指标

| 指标 | 目标 |
| --- | --- |
| 一局时长 | 90–120 秒（不含重开加载） |
| 检查点 | 严格 13 段，沿用 `[2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2]` |
| 车道 | 3 条（左 / 中 / 右） |
| 实时交互 | 变道躲避、水/胶拾取、摄影师摆拍、流动厕所、冲刺 FOV / 镜头震动 |
| 目标帧率 | 目标 60fps；验收中位数 ≥ 55fps、p10 ≥ 45fps；低档位 ≥ 30fps |
| 首屏影响 | 3D 代码必须懒加载；首屏入口 JS 不因 three 增大 |
| 3D 相关异步 chunk | gzip 合计 ≤ 320KB（three + 游戏层，不含既有首屏） |
| 后端改动 | 0 个文件、0 个 DB 字段、0 个 API 变更 |
| 运行时依赖 | 仅新增 `three@0.187.0`；开发依赖 `@types/three@0.187.0`、`vitest` |
| 降级 | WebGL2 不可用、加载失败、上下文丢失、用户选择时，回退到现有文字版 |

### 0.3 需要先拍板的 3 个决策

| # | 决策 | 推荐 | 不确认的后果 |
| --- | --- | --- | --- |
| D1 | 修订确定性验收：`seed + choices + input trace` | **同意修订** | 实时操作只能做“装饰”，无法真正影响体力/时间，游戏性回到问卷 |
| D2 | 镜头：第三人称追尾 vs 第一人称 | **第三人称追尾** | 第一人称看不到小人，短视频分享和角色表演弱很多 |
| D3 | 事件卡倒计时：8 秒 vs 无倒计时 | **8 秒，超时自动选最后一项** | 无倒计时更易读，但子弹时间的紧张感消失；4 秒对现有 30–40 词文案过短 |

其余默认决策见第 11 节，均可在不改架构的情况下调整。

---

## 1. 现状盘点与改造边界

### 1.1 当前实现分层

| 层 | 关键文件 | 现状 | 本次处置 |
| --- | --- | --- | --- |
| 模拟引擎 | `client/src/engine/simulator.ts`、`rng.ts` | 纯函数状态机，13 段推进，随机事件/天气/Garmin 用同一 seeded RNG | **局部重构**：拆出“段计划 / 段结算”，增加 `SegmentPerformance`，Classic 路径保持旧行为 |
| 会话编排 | `client/src/App.tsx` | `sessionRef` 持有 `RaceSession`，屏幕切换、提交、榜单、广告 | **改造**：增加渲染器选择、结果延迟、终点截图传递 |
| 比赛 UI | `client/src/components/RaceScreen.tsx` | 粘性 HUD、事件卡、日志、配速按钮、推进按钮 | **保留为 Classic fallback**，并抽出可复用的事件卡 |
| 结果/分享 | `ResultScreen.tsx`、`utils/shareCard.ts` | 1080×1350 Canvas 海报，纯客户端生成 | **小幅增强**：终点照片 inset、可折叠日志 |
| 广告 | `services/adService.ts`、`BonkRescueModal.tsx`、`AdSlot.tsx` | mock/adsense 双模式，BONK 复活、重开插屏 | **100% 复用** |
| 数据 | `data/events.json`、`archetypes.ts`、`epitaphs.ts` | 64 条事件、4 个人设 | **不动内容**；仅事件卡展示方式变化 |
| 合规页 | `components/FooterPages.tsx` | `/glossary`、`/about`、`/privacy`、`/terms` | **内容小改**：补充 WebAudio/画质设置/本地生成的终点照片 |
| 后端 | `server/src/*` | Fastify + SQLite，提交/榜单/OG | **0 改动** |

### 1.2 为什么可以不动后端

3D 改造不改变提交契约：

```ts
// App.tsx 现有提交字段保持不变
{
  seed, mode, nickname, archetypeId, shoe, status,
  distanceMiles, finishTimeSec, hype, garminStatus, epitaph
}
```

- 实时玩法只在客户端结算出新的 `elapsedTimeSec / stamina / giDistress / hype`；
- `distanceMiles` 仍然是检查点里程（DNF 时是最后一个完成的检查点）；
- 服务端现有的 `distance_miles` 范围、`finish_time_sec >= 7000` 防刷校验继续有效；
- 排行榜排序、`/r/:id` OG、SQLite schema 不需要感知渲染方式。

**明确不做**：给 `runs` 表加 `renderer` 字段、加回放数据、加技能分字段。若未来需要区分 3D/Classic 榜单，再单独评估。

### 1.3 复用 / 改造 / 重写

| 模块 | 处置 | 说明 |
| --- | --- | --- |
| `server/`、SQLite、OG、排行榜 | **100% 复用** | 不改文件 |
| `adService.ts`、`BonkRescueModal.tsx`、`AdSlot.tsx` | **100% 复用** | 仅确保 z-index 与暂停逻辑配合 |
| `events.json`（64 条） | **100% 复用** | 不压缩文案；事件卡改为子弹时间浮层 |
| `epitaphs.ts`、`archetypes.ts`、`glossary.ts` | **100% 复用** | 不改内容 |
| `shareCard.ts` | **小幅增强** | 保持 1080×1350 布局，增加可选终点照片 inset |
| `simulator.ts` | **局部重构** | 拆分段计划/段结算；Classic 数值与 RNG 顺序不变 |
| `RaceScreen.tsx` | **保留为 Classic** | 作为 WebGL2 不可用/低端设备/用户选择的降级路径 |
| `App.tsx` | **改造** | 渲染器切换、结果延迟、终点截图、错误回退 |
| `RaceScreen` 的事件卡 | **抽出复用** | 新建 `RaceEventCard`，Classic 与 3D 共用 |
| 3D 场景/角色/动效/音效 | **新增** | `client/src/game/**` |

---

## 2. 路线 A 可行性评估

### 2.1 技术可行性

| 维度 | 判断 | 依据 |
| --- | --- | --- |
| Three.js + Vite + React 18 | 高 | 不需要 react-three-fiber；用命令式渲染器 + React 外壳即可，避免每帧 React 协调开销 |
| 程序化 Low-Poly 场景 | 高 | 建筑/树/人群/路障全部用 Box/Cylinder/Plane + CanvasTexture 生成，无外部模型 |
| 3 车道碰撞/拾取 | 高 | 本质是 1D 车道 + z 轴接近判定，不需要物理引擎 |
| 角色动画 | 高 | 程序化摆动四肢即可；无骨骼/动画文件 |
| 移动端性能 | 中 | 需要严格预算与质量档位；目标不是写实，而是低多边形 + 雾 + 实例化 |
| 浏览器兼容 | 中高 | `three@0.187` 的 WebGLRenderer 需要 **WebGL2**；不支持则走 Classic |
| 确定性 | 中高 | 需要引擎 seam + 独立 RNG 流；这是架构问题，不是 Three.js 问题 |
| 终点截图 | 中高 | 用离屏 `WebGLRenderTarget` + `readRenderTargetPixels`，不依赖 `preserveDrawingBuffer` |
| 音频 | 高 | Web Audio 合成，无外部 MP3；首次用户手势解锁 |
| 包体 | 中 | three 实际 gzip 约 170–190KB，加上游戏层约 250–320KB；必须懒加载 |

### 2.2 风险矩阵

| # | 风险 | 概率 | 影响 | 缓解 | 触发条件 / 门禁 |
| --- | --- | --- | --- | --- | --- |
| R1 | 确定性验收与新玩法冲突 | 必然 | 高 | 修订为 input trace 确定性；Classic 保留旧 golden test | 若 D1 不批准，取消实时数值影响 |
| R2 | 低端手机帧率不足/发热 | 中 | 高 | 对象池、实例化、无阴影、DPR 上限、质量档位、自动降级 | Phase 1 目标机型 < 45fps 且优化无效 → 切路线 B |
| R3 | 3D 美术显得廉价/穿模 | 中 | 中 | 低多边形 + 雾 + 强剪影 + 统一品牌色；灰盒先验收可读性 | 灰盒阶段无法在 1 秒内看清 3 条车道 → 调整相机/道路宽度 |
| R4 | React 每帧 setState 导致卡顿 | 中 | 中 | 游戏循环在控制器内；HUD 通过 10Hz external store 更新 | DevTools 出现每帧 commit → 回退方案为直接 DOM 更新 |
| R5 | StrictMode 双挂载/资源泄漏 | 中 | 中 | 控制器幂等 dispose；5 局连续跑内存基线 | `renderer.info.memory` 逐局递增 → 阻止合并 |
| R6 | WebGL 上下文丢失 | 中 | 高 | `webglcontextlost` 暂停 + 重建；失败回退 Classic | 模拟丢失后黑屏 → 阻止合并 |
| R7 | 终点截图失败/画布污染 | 低 | 低 | 全部程序化纹理；离屏 RT 读取；失败则省略 inset | 截图异常时分享卡仍可生成 |
| R8 | 音频自动播放被拦截 | 中 | 低 | Start Run 手势内 `resume()`；静音开关持久化 | 无手势时不得创建/恢复 AudioContext |
| R9 | AdSense 审核/布局偏移 | 低 | 中 | 游戏内不放广告；3D 懒加载；AdSlot 原样保留 | 首屏 LCP/CLS 明显恶化 → 阻止发布 |
| R10 | Classic 与 3D 成绩不可比 | 中 | 低 | 明确 3D 为主模式，Classic 为降级；暂不改后端 | 若要做严格同榜，需单独评审后端字段 |

### 2.3 与 AI 原方案的差异（保留什么、调整什么）

| 原方案 | 本方案 | 原因 |
| --- | --- | --- |
| 程序化实景，不用 Google Street View / Mapbox | **保留** | 零 API 成本、无按次计费、加载快 |
| 3 赛道左右闪避 + 拾取 + FOV 拉伸 | **保留** | 手机竖屏可读性最好，操作直接 |
| 回合制改实时推进 | **保留**，但采用“连续段 + 段末结算” | 完全自由跑会破坏 13 检查点、事件池和 BQ 时间结算 |
| 每 3–4 英里一次子弹时间事件 | **暂保留现有 72%/检查点概率** | 改概率会改变全部 seed 的事件序列与平衡；先按原引擎运行，实测再调常量 |
| 事件卡 4 秒倒计时 | **改为 8 秒，超时选最后一项** | 现有事件文案 30–40 词，4 秒读不完；8 秒兼顾紧张与可读 |
| 精简 `events.json` 到 15–20 词 | **不做** | 64 条重写成本高且会损失笑点；用 8 秒 + 3 行展示解决 |
| Code Brown 必须进厕所否则 DNF | **改为“预防性进厕所 +60s / GI−55”** | 原方案与现有 `applyCodeBrown`（+180s、重置 30、3 次 DNF）冲突；强行 DNF 会造成不可控死亡 |
| Three.js 打包约 150KB | **按 gzip 170–190KB 估算，异步 chunk ≤ 320KB** | 实际包体更接近这个量级；懒加载后不影响首屏 |
| 终点截图嵌进海报 | **保留，但做成 GPS 卡内的 finish cam inset** | 不破坏现有 1080×1350 布局与路线图验收；截图失败可省略 |
| 音效全部代码合成 | **保留** | 无外部 MP3、无 404、无版权素材 |

---

## 3. 产品目标与非目标

### 3.1 目标

1. **第一眼像游戏**：进入比赛即看到向前延伸的 3D 街道、奔跑的小人、路边人群与地标，不再是“点按钮看日志”。
2. **操作有反馈**：变道、躲避、拾取、摆拍、进厕所都有即时视觉/音效/数值反馈。
3. **保留黑色幽默**：64 条事件与原有文案体系不变，事件改为子弹时间抉择卡。
4. **保留分享与变现**：1080×1350 Strava 恶搞卡、`?seed=` 挑战、每日榜、BONK 激励广告、AdSense 合规页全部保留。
5. **移动优先**：375px 宽、单手可玩、60fps、弱网可降级。
6. **可回退**：任何 3D 故障都能回到现有文字版，不出现白屏。

### 3.2 非目标

- 不做真实街景/地图 API（Google Street View、Mapbox、Cesium）。
- 不做外部 3D 模型、图片、音频素材；所有资源程序化生成。
- 不做多人实时对战、服务器权威物理、回放上传。
- 不改后端、数据库 schema、排行榜排序、OG 文案。
- 不做视频录制/导出；短视频由用户录屏。
- 不做横屏/桌面专属操作；桌面端复用键鼠映射。
- 不重写 `events.json` 文案（可作为后续独立内容任务）。
- 不在比赛画面上放 AdSense 广告位。

---

## 4. 玩法与体验设计

### 4.1 一局流程

```text
SETUP
  │ Start Run（用户手势：解锁 AudioContext、开始加载 3D chunk）
  ▼
LOADING（“LACING UP…” 0.3–1.5s，可失败 → Classic）
  ▼
SEGMENT INTRO（0.5s，Mile banner：MILE 4 → 6 / STEADY）
  ▼
RUNNING（实时 4.5–9s：变道 / 躲避 / 拾取 / 摆拍 / 厕所）
  │ 进度 100%
  ▼
SETTLING（调用引擎 completeActiveSegment(performance)）
  ├─ 终态 BQ/FINISHED → FINISH OUTRO（2.6s 彩带 + 环绕 + 拍照）→ RESULT
  ├─ 终态 DNF → DNF OUTRO（1.4s）→ RESULT
  ├─ status=BONK_RESCUE → BONK MODAL（暂停）→ 复活后进入下一段 / 放弃则 DNF
  ├─ currentEvent != null → EVENT SLOW-MO（0.15x + 8s 倒计时）→ 选择后进入下一段
  └─ 否则 → 下一段 INTRO
```

关键点：

- **没有“Run to mile X”按钮**。玩家感知是连续奔跑，段末只做一次 0.5s 的里程牌过渡。
- 引擎仍然在检查点结算，保证 13 段、事件池、BQ 时间、Code Brown、BONK 规则不被破坏。
- 实时段内 HUD 的里程/时间/体力是“镜像显示”；真正的数值在段末一次性提交给引擎。镜像与结算使用同一套增量函数，避免段末跳变。

### 4.2 节奏与时长预算

| 环节 | 时长 | 说明 |
| --- | --- | --- |
| 13 个实时段 | 约 63s | 公式见 5.4；2 英里段约 4.5–5.0s，3.1 英里段约 7–7.7s |
| 13 个里程牌 | 约 6.5s | 每个 0.5s；地标段可延长到 0.9s |
| 约 7–9 个事件卡 | 约 21–45s | 取决于阅读/选择速度；8s 上限 |
| 终点/失败过场 | 1.4–2.6s | 冲线或 DNF |
| **合计** | **约 92–117s** | 符合 90–120s 目标 |

> 若实测偏长，优先缩短里程牌与事件卡，不要压缩实时段；实时段低于 4s 会让操作来不及反应。

### 4.3 三赛道与输入

- 道路 3 条车道，中心 `x = −2.6 / 0 / +2.6`（世界单位，约等于米）。
- 玩家在 `z = 0`，世界向相机方向滚动；相机在玩家后上方。
- 变道使用阻尼插值，单次变道约 0.16–0.20s；碰撞按玩家实际 x 与障碍 x/z 的 AABB 判定。

| 输入 | 行为 |
| --- | --- |
| 左右滑动（水平位移 > 28px） | 切换一条车道 |
| 点击画面左/右 40% 区域 | 切换一条车道（可关闭） |
| 底部左右箭头按钮 | 切换一条车道（44px 触控目标，键盘/无障碍） |
| `A` / `→`、`D` / `←` | 键盘/桌面变道 |
| 摄影师提示期间点击画面 | 摆 Pose（优先级高于变道） |
| `1` / `2` / `3` | 事件卡选项 |
| `P` / `Esc` | 暂停 |
| `M` | 静音切换 |

约束：

- 游戏根容器 `touch-action: none; overscroll-behavior: none;`，避免滑动时页面滚动。
- 事件卡打开时禁用变道输入，避免误触。
- 变道不能越过 0/2 边界；连续快速滑动有 120ms 节流。
- 第一次进入实时段显示 2.5s 的“SWIPE TO DODGE”提示；可在设置中关闭。

### 4.4 道路交互物

| 交互物 | 出现规则 | 命中/成功效果 | 视觉/音效 | 上限 |
| --- | --- | --- | --- | --- |
| 水坑 Puddle | 每段 0–2 个，随机车道 | 时间 +2s（计入 `hits`，不计体力），镜头震动、水花 | 灰蓝椭圆贴地 + 溅水 | 2 |
| 锥桶 Cone | 每段 0–2 个 | 时间 +2s，体力 −6（计入 `hits` + `staminaHits`） | 橙色锥桶 + 撞击闷响 | 2 |
| 遛狗者 Dog | 10 英里后出现 | 时间 +2s，体力 −6（计入 `hits` + `staminaHits`），狗叫 | 低多边形狗 + 牵绳 + 摆动 | 1 |
| 慢跑团 Pace Group | 10 英里后出现，占 2 条车道 | 时间 +2s，体力 −6（计入 `hits` + `staminaHits`） | 3 个并排小人 + “ZONE 2” 衫 | 1 |
| 香蕉人 Banana | 16 英里后出现 | 时间 +2s，体力 −6（计入 `hits` + `staminaHits`） | 黄色胶囊身体 + 滑稽摆动 | 1 |
| 水站 Water | 每段 1 个有效拾取 + 路边水站视觉 | 体力 +4 | 桌面纸杯 + 蓝白水花 + “+4 STAMINA” | 每段 1 次有效 |
| 能量胶 Gel | 每段 1 次 | 体力 +6，GI +4 | 发光小袋 + 绿/橙粒子 + “+6 STA / +4 GI” | 每段 1 次 |
| MarathonFoto 摄影师 | 55% 概率，1 次 | 1.2s 内点击 → Hype +8；闪光 + 快门声 | 三脚架 + 闪光灯 + 白色闪屏 | 每段 1 次 |
| Porta-Potty | 进入该段时 GI ≥ 75 | 进右车道厕所：时间 +60s，GI −55，`portaPottyCount+1`；第 3 次 DNF | 绿色门 + 闪烁箭头 + 冲水声 + 镜头晃动 | 每段 0–1 |

> 上表是“类型池”，不是每段全部出现。每段实际生成 2–4 个障碍（按 `toMile` 决定），按区域权重从池中抽取。

**安全车道保证**：任何一排障碍最多占 2 条车道，至少留 1 条可通行；障碍组之间至少 0.5s（按滚动时间）间隔；段首 15% 与段尾 10% 不生成障碍。

**碰撞节流**：命中后 0.6s 无敌，避免同一障碍连续扣血；每个障碍/拾取物只结算一次（`Set<id>`）。

### 4.5 事件卡：子弹时间

- 段末若 `currentEvent != null`，世界 `timeScale = 0.15`，背景缓慢滚动，画面加暗角与轻微去饱和（用 CSS 覆盖层，不用后处理）。
- 事件卡从底部滑入，保留现有标题、描述、3 个选项与效果 chips。
- 倒计时 **8 秒**；超时自动选择最后一项（通常是“保守/放弃”选项），并按正常结果结算、写日志。
- 倒计时在 `document.hidden` 或手动暂停时冻结；事件卡打开期间不推进引擎。
- 键盘 `1/2/3` 可选；触控目标 ≥ 44px。
- 事件文案不改；卡片最大高度 62vh，内部可滚动，避免 375px 溢出。
- 选择后卡片 0.18s 飞出，世界恢复 1.0x，进入下一段。

> 为什么是最后一项：现有事件多为“直接吃 / 少量 / 不吃”或“冲 / 稳 / 放弃”，最后一项通常是低风险选项；这是确定性的超时策略，测试可复现。

### 4.6 体力、肠胃、厕所与复活

沿用现有引擎规则，实时层只提供“段内表现增量”：

- **体力**：段末 `stamina = clamp(start − staminaDrain + performance.staminaDelta, 0, max)`。
- **肠胃**：段末 `giDistress = clamp(start + giGain + performance.giDelta, 0, 100)`。
- **Code Brown**：段末仍由 `applyCodeBrown` 处理：`gi >= 100` → `+180s`、GI 重置 30、`portaPottyCount+1`、Hype −15；累计 3 次 DNF。
- **预防性 Porta**：若段首 GI ≥ 75，右车道出现厕所；进入后 `+60s`、GI −55、`portaPottyCount+1`；若这是第 3 次，直接 DNF（沿用“Adopted by the Mile X Porta-Potty”文案）。跳过则继续按上面的 Code Brown 规则。
- **BONK**：段末 `stamina <= 0` 时，若未用过广告复活 → `BONK_RESCUE` 弹窗；复活恢复 32 体力；同一局第二次 → DNF。
- **段内 0 体力**：HUD 会闪红并提示“BONK IMMINENT”，但真正的 BONK 在段末结算。单个实时段最长 9s，不会造成明显延迟。

> 与原 AI 方案不同：不采用“GI 满必须进厕所否则立即 DNF”。原因：会与现有 `applyCodeBrown` 的 3 次规则冲突，且玩家可能因车道被障碍堵死而被迫 DNF，体验不公平。

### 4.7 HUD 与 375px 布局

```text
┌────────────────────────────────────┐
│ MILE 12.4/26.2   TIME 1:28:14  −0:42│  ← 顶部 scrim，10px mono
│ STAMINA ███████░░ 62  GI ███░░ 34  HYPE 34 │
│ ─────────────●──────────────────── │  ← 26.2 总进度
│                                    │
│                                    │
│          3D 街道（追尾）            │
│                                    │
│          [ TAP TO POSE ]           │
│      [PORTA AHEAD → RIGHT LANE]    │
│                                    │
│  ‹        [Z2][STEADY][SEND IT]  ›  │  ← 底部 44px 控制
└────────────────────────────────────┘
```

- 游戏画布仍在现有 `max-w-md` 容器内：移动端全宽，桌面端居中约 448px。
- 顶部 HUD 四格：MILE / ELAPSED / AVG PACE / PROJECTED。`AVG PACE` 与 Result 页、分享卡共用 `getAveragePaceSec(elapsedSec, distanceMiles)`，保证完赛/DNF 的平均配速完全一致；`PROJECTED` 只显示预测时间，不参与配速计算。
- 顶部 HUD 使用深色半透明渐变 scrim，保证白字在天空/建筑上可读。
- 底部控制区不遮挡道路中心；左右箭头半透明，事件卡打开时隐藏。
- 所有文本标签保留英文；数字用 `IBM Plex Mono`，标题用 `Archivo`。
- 安全区：`padding-top: env(safe-area-inset-top)`、`padding-bottom: env(safe-area-inset-bottom)`；高度用 `100dvh`，回退 `100vh`。
- 事件卡、暂停面板、BONK 弹窗层级：
  - canvas `z-0`，vignette `z-10`，HUD `z-20`，floating text `z-25`，event overlay `z-30`，pause/loading `z-40`，BONK `z-50`，toast `z-60`。
- 3D 比赛页不显示 `SiteFooter`（避免误触广告/离开）；Setup/Result/Classic 保留。

### 4.8 场景分区与地标

| 里程 | 区域 | 视觉关键词 | 地标/道具 |
| --- | --- | --- | --- |
| 0–6 | Hopkinton-ish 起点 | 清晨微光、白色教堂尖顶、殖民风格小屋、彩旗 | START 拱门、起跑人群、移动厕所 |
| 6–12 | Framingham/Ashland 郊区 | 树荫、独栋住宅、便利店、稀疏观众 | 水站、路边标语“WORST PARADE EVER” |
| 12–16 | Wellesley 尖叫隧道 | 两侧密集人群、粉色/白色校舍、巨大标语牌 | `WELLESLEY SCREAM TUNNEL`、Kiss Me 标语 |
| 16–21 | Newton 丘陵 | 上坡道路、消防站、稀疏观众、落叶 | `HEARTBREAK HILL` 横幅、消防站 |
| 21–26.2 | Boston-ish 市区 | 高楼、霓虹、三角地标、终点看台 | `CITGO-ISH` 三角牌、FINISH 拱门、彩带 |

- 全部用 Box/Cylinder/Plane/CanvasTexture 生成，无外部模型/图片。
- 地标为**戏仿性 Boston-inspired**，不是真实赛道复刻；`/about` 增加说明。
- 每英里一个里程牌（CanvasTexture 数字牌），每 2 英里一个水站。
- 天气与时段是**表现层**，不参与模拟数值；每日天气来自 `/api/daily` 的字符串，标准模式用独立 `sky:${seed}` RNG 推导。
- 每日天气映射：包含 `Rain`/`Drizzle` → 雨；包含 `85°F`/`92%` → 热浪；包含 `Overcast`/`Crosswind` → 阴天；其余 → 晴朗。标准模式从 5 种表现中按 seed 选取。

### 4.9 Game Juice 清单

| 效果 | 触发 | 实现 | 降级 |
| --- | --- | --- | --- |
| 镜头震动 | 撞击、进厕所、BONK | 相机位置/旋转叠加时间函数噪声，幅度衰减 | reduced motion 关闭 |
| 撞墙暗角 | `mile >= 20 && stamina < 35` 或 `stamina < 20` | CSS 径向渐变 + 呼吸动画 | 降低到静态暗角 |
| 动态天气/光影 | 区域切换 + 里程 | 天空渐变、雾色、光照颜色 lerp；20 英里雨/热浪 | 低档位关闭雨粒子 |
| 速度线/FOV | Send It | FOV 60→68；CSS 斜线纹理 + 透明度 | reduced motion 关闭 |
| 飘字 | 拾取/撞击/摆拍/警告 | DOM 池，最多 12 个，1.0–1.4s 上飘 | 保留 |
| 摄影师闪光 | 摆拍成功 | 白色覆盖层 120ms + 快门声 + 定格 200ms | 改为边框闪烁 |
| 冲线慢镜头 | 26.2 终点 | timeScale 0.25、彩带、相机环绕 2.6s | reduced motion 缩短到 1.2s |
| 弹跳/步态 | 全程 | 程序化四肢摆动、躯干起伏、前倾 | 低档位降低更新频率 |
| 尘土/水花 | 跑步/水坑 | Points/InstancedMesh 粒子池 | 低档位减少数量 |

### 4.10 音频清单（全部 Web Audio 合成）

| 音效 | 触发 | 合成方式 |
| --- | --- | --- |
| 脚步声 | 全程，随配速 | 滤波噪声短脉冲 + 左右声道交替；180spm 基准 |
| 人群环境声 | 全程，Wellesley/终点增强 | 带通噪声 + 慢 LFO 音量 |
| 心跳 | 撞墙/低体力 | 55–70Hz 正弦双击 |
| 拾取水/胶 | 拾取 | 880→1320Hz 短琶音 |
| 撞击 | 障碍 | 80Hz 低频 + 噪声 |
| 狗叫 | 狗障碍 | 短促锯齿波滑音 |
| 快门 | 摆拍成功 | 两段噪声脉冲 |
| 冲水 | 进厕所 | 噪声扫频 + 低频 whoosh |
| 终点欢呼/彩带 | 冲线 | 大调琶音 + 人群 swell + 短脉冲 |
| 子弹时间 | 事件卡 | 主输出低通 1200Hz，恢复时清除 |

- 首次 `Start Run` 手势内 `AudioContext.resume()`；之前不创建/不发声。
- 静音开关持久化 `bqb:muted`；暂停/隐藏页面时 suspend 或 masterGain=0。
- 无外部音频文件，无版权素材。

### 4.11 结果与分享

- 结果页保留现有大标题、统计、墓志铭、榜单、重开、插屏广告。
- 新增：
  - 可折叠的 `RACE LOG // N ENTRIES`，复用 `state.logs`；
  - 终点照片（可选）传入分享卡，作为 GPS 卡右下角的 `FINISH CAM` inset；
  - 3D 模式在终点过场后才进入结果页；提交在终态发生时立即执行，避免用户关页丢成绩。
- 分享卡保持：1080×1350、橙色头图、seed 假 GPS 路线、2×2 数据、Garmin 状态、墓志铭、seed 徽章、水印。
- 分享卡生成保持同步绘制：ResultScreen 先等 `document.fonts.ready`，再异步加载终点照片（`HTMLImageElement`），最后把图片作为第二参数传入 `generateShareCard(data, image)`；照片失败则传 `null`，走原布局。

### 4.12 降级与 Classic 模式

触发任一条件即使用现有文字版 `RaceScreen`：

1. 浏览器不支持 WebGL2（`canvas.getContext('webgl2') === null`）；
2. 3D 异步 chunk 加载失败（网络/构建错误）；
3. 运行中 WebGL 上下文丢失且 2s 内恢复失败；
4. 用户选择 `Classic text mode`（Setup 开关或 `?classic=1`）；
5. 构建开关 `VITE_DISABLE_3D=true`。

- Classic 模式保留现有 `advanceSegment` 路径，数值与旧版一致。
- Classic 模式不获得 3D 的 performance 加成；它是无障碍/兼容降级，不保证与 3D 同榜公平（见第 11 节 D7）。
- 降级时用 toast 说明原因，不白屏；当前 `currentMile` 之前的进度保留。

---

## 5. 技术架构与改动方式

### 5.1 分层架构

```text
App.tsx
  ├─ screen: setup | race | result
  ├─ sessionRef: RaceSession（唯一权威状态机）
  ├─ rendererMode: '3d' | 'classic'
  └─ finishPhotoUrl / submitted / daily
        │
        ├─ ClassicRaceScreen (existing RaceScreen.tsx)
        │     └─ advanceSegment(session)  （旧路径，零 performance）
        │
        └─ RaceGame (lazy chunk, game/RaceGame.tsx)
              ├─ controller.ts       固定步长循环 / 阶段机 / 暂停 / 段调度
              ├─ layout.ts           纯函数：确定性障碍布局（可单测，不依赖 three）
              ├─ input.ts            滑动/键盘/按钮 → 车道目标与动作
              ├─ scene.ts            renderer / camera / lights / sky / fog
              ├─ world.ts            道路、分区、建筑、人群、地标、对象池
              ├─ runner.ts           低多边形小人 + 程序化动画
              ├─ effects.ts          雨、尘土、水花、彩带、速度线、震屏
              ├─ textures.ts         程序化 CanvasTexture（招牌/横幅/沥青）
              ├─ audio.ts            Web Audio 合成引擎（单例）
              ├─ capture.ts          离屏 WebGLRenderTarget 终点截图
              └─ ui/*                HUD / EventOverlay / MileBanner / FloatingText / Pause
```

**依赖方向**：`game/**` 可以依赖 `engine/simulator` 的类型与纯函数；`engine` 不得依赖 `game` 或 `three`；`App` 负责把两者接起来。这样未来换 2.5D 渲染器时，引擎和验收不变。

### 5.2 确定性与 RNG 流

**新的确定性定义：**

> 相同 `seed` + 相同选择序列 + 相同 `SegmentPerformance[]` 输入轨迹 → 完全相同的最终状态、日志与事件序列。
>
> 相同 `seed` → 完全相同的障碍/拾取布局、天气表现、事件候选序列（给定相同状态）。
>
> Classic 模式仍满足旧定义：相同 `seed` + 相同选择 → 完全相同结果。

RNG 分流：

| 流 | seed | 用途 | 是否影响成绩 |
| --- | --- | --- | --- |
| main | `seed` | 事件抽取、Garmin 嘲讽、墓志铭 | 是（保持原顺序） |
| layout | `layout:${seed}:${stepIndex}` | 障碍/拾取/摄影师/porta 位置 | 间接（布局固定，命中由玩家输入决定） |
| scenery | `scenery:${seed}:${chunkIndex}` | 建筑、树、人群、招牌 | 否 |
| sky | `sky:${seed}` | 标准模式天气/时段 | 否 |
| daily weather | 服务端 `weather:${dailySeed}` | 每日天气文案 | 否（表现层） |

铁律：

1. **3D 层不得调用 main RNG**。所有视觉随机使用独立的 `createSeededRng` 流。
2. **段末结算只消费 main RNG 的既有位置**：`applyCodeBrown` → `applyBonk` → `evaluateFinish` → `pickEvent` 的顺序不变。
3. `SegmentPerformance` 本身不消费 RNG；只有触发 DNF（第 3 次 Porta / BONK / Code Brown）时，才按现有 `finishRun` 路径消费 Garmin roll。
4. `SegmentPerformance` 只包含整数计数与布尔值，不含帧时间/随机数，保证可复现。
5. 事件超时选最后一项，不消耗额外 RNG。
6. 测试必须证明：同一 seed + 同一选择，在 performance 为 null 与 performance 为“全零”时，事件 ID 序列一致（performance 为 null 走旧路径；全零会触发 clean 奖励，仅比较事件序列）。

### 5.3 引擎拆分（`client/src/engine/simulator.ts`）

新增类型（`SegmentPlan` / `SegmentPerformance` / `PerformanceDelta` 放 `client/src/types/game.ts`；`RaceSession` 保留在 `simulator.ts`）：

```ts
export interface SegmentPlan {
  stepIndex: number;
  fromMile: number;
  toMile: number;
  segmentMiles: number;
  effort: EffortLevel;
  paceSecPerMile: number;
  segmentTimeSec: number;
  staminaDrain: number;
  giGain: number;
  hypeGain: number;
  wallActive: boolean;
}

export interface SegmentPerformance {
  hits: number;        // 所有命中，用于时间惩罚
  staminaHits: number; // 造成体力损失的命中（水坑不计）
  waterPickups: number;
  gelPickups: number;
  photoPosed: boolean;
  portaEntered: boolean;
}

export interface PerformanceDelta {
  timeDeltaSec: number;
  staminaDelta: number;
  giDelta: number;
  hypeDelta: number;
}

export interface RaceSession {
  state: GameState;
  rng: SeededRng;
  activePlan: SegmentPlan | null; // 3D 用；Classic 始终为 null
}
```

新增/调整函数：

```ts
export function planSegment(state: GameState): SegmentPlan | null;

export function beginSegment(session: RaceSession): SegmentPlan | null;
// 记录 activePlan；不消费 RNG；事件打开/非 RUNNING 时返回 null

export function completeActiveSegment(
  session: RaceSession,
  performance: SegmentPerformance,
): GameState;
// 使用 activePlan 结算；段内改 effort 只影响下一段

export function advanceSegment(session: RaceSession): GameState;
// Classic 兼容：planSegment(state) + performance=null，保持旧数值与日志

export function computePerformanceDelta(performance: SegmentPerformance): PerformanceDelta;
```

- `createRace` 初始化时 `activePlan = null`。
- `completeActiveSegment` 在没有 `activePlan` 时直接返回原 state，不得隐式结算。
- `advanceSegment` 不读取 `activePlan`，避免 3D 残留计划污染 Classic 路径。

`computePerformanceDelta`（初始数值，允许按 7.4 校准）：

```ts
const hits = Math.min(performance.hits, 4);
const staminaHits = Math.min(performance.staminaHits, hits, 4);
const waters = Math.min(performance.waterPickups, 1);
const gels = Math.min(performance.gelPickups, 1);

const timeDeltaSec = clamp((hits === 0 ? -4 : 0) + hits * 2, -4, 8);
const staminaDelta = clamp(waters * 4 + gels * 6 - staminaHits * 6, -24, 10);
const giDelta = gels * 4;
const hypeDelta = performance.photoPosed ? 8 : 0;
```

结算顺序（必须固定）：

1. 复制 `draft`；
2. 应用 plan 的基础时间/体力/GI/Hype；
3. 应用 performance 增量；
4. 写段日志（Classic 的 null 路径保持原文案）；
5. 若 `performance.portaEntered` → 预防性 Porta（+60s、GI−55、count+1；第 3 次 DNF）；
6. `applyCodeBrown`（原有 +180s / 重置 30 / 3 次 DNF）；
7. `applyBonk`（原有 BONK_RESCUE / 第二次 DNF）；
8. `evaluateFinish`（26.2 / BQ）；
9. `pickEvent`（原有 72% 概率与事件池）；
10. 清空 `activePlan`，写回 `session.state`。

> Classic 路径 `performance = null` 时，第 2–10 步仍保持原有顺序；本次配速校准后，golden v2 用 trace 不变量验证事件与体力轨迹，`elapsedTimeSec` 与日志时间允许变化。

`getNextMilestone` 不变；`getPaceSecPerMile(archetype, effort, extraPenaltySec = 0)` 的第三参改为数值，`planSegment` 与 UI 共用 `getLateFadeSec`。`getProjectedFinishSec` 改为从 `stepIndex` 开始逐段递推剩余里程碑，按当前 effort 扣体力并应用 fade。段内改 effort 时，`state.effort` 影响下一段计划与投影；当前段的 `activePlan.effort` 不随之改变。

### 5.4 段布局生成（`client/src/game/layout.ts`，纯函数）

```ts
export type ObstacleKind = 'puddle' | 'cone' | 'dog' | 'pace-group' | 'banana';
export type Lane = 0 | 1 | 2;

export interface ObstacleSpawn {
  id: string;
  kind: ObstacleKind;
  lanes: Lane[]; // 1 或 2 条车道，绝不为 3
  t: number;     // 0..1 段内时间比例
}

export interface PickupSpawn {
  id: string;
  kind: 'water' | 'gel';
  lane: Lane;
  t: number;
}

export interface SegmentLayout {
  stepIndex: number;
  durationSec: number;
  scrollSpeed: number;
  obstacles: ObstacleSpawn[];
  pickups: PickupSpawn[];
  photoT: number | null;
  portaT: number | null; // 仅当进入段时 GI >= 75
}

export function buildSegmentLayout(args: {
  seed: string;
  plan: SegmentPlan;
  giDistress: number;
}): SegmentLayout;
```

时长与滚动：

```ts
const durationSec = clamp(
  plan.segmentMiles * 2.2 * (plan.paceSecPerMile / 400),
  4.5,
  9.0,
);
const scrollSpeed = 22 * clamp(420 / plan.paceSecPerMile, 0.85, 1.15);
```

生成规则：

1. `rng = createSeededRng(\`layout:${seed}:${stepIndex}\`)`。
2. 障碍数量：`toMile < 10 ? 2 : toMile < 20 ? 3 : 4`；段首 15%、段尾 10% 不生成。
3. 每个障碍随机占 1 或 2 条车道（`lanes`），**不得占满 3 条**；两条占道时留出的安全车道必须可在 0.5s 内到达。
4. 障碍类型按区域权重：早期水坑/锥桶，中段狗/慢跑团，后期香蕉人/锥桶；同段不重复太多次。
5. 拾取：1 次水 + 1 次胶，优先放在障碍未占用的车道，时间点与障碍错开 ≥ 0.06；水站桌台是视觉道具，不重复计数。
6. 摄影师：55% 概率在 `t=0.55`，不占车道，触发全宽提示。
7. Porta：进入段时 `giDistress >= 75` 才生成，`t=0.72`，固定右车道；该时刻右车道不能有障碍。
8. 同一个 `seed + stepIndex + SegmentPlan（含 effort/pace）+ giDistress` 必须生成完全相同的 JSON（单测）。

### 5.5 游戏循环与状态机（`game/controller.ts`）

```ts
type Phase =
  | 'loading' | 'intro' | 'running' | 'settling'
  | 'event' | 'paused' | 'bonk' | 'finishing' | 'dnf' | 'done';
```

固定步长循环：

```ts
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (phase === 'running') {
    acc += dt * timeScale; // 正常 1
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
  }

  render(acc / STEP);
  raf = requestAnimationFrame(frame);
}
```

- `timeScale`：正常 1，事件子弹时间 0.15（仅表现），终点 0.25（仅表现），暂停 0。
- `intro` 由 0.5s 计时器切到 `running`，只播放里程牌/场景淡入，**不推进段进度**；`event/finishing/dnf` 同样只做表现，不推进段进度。事件阶段用独立的视觉时钟以 0.15x 滚动背景，不参与碰撞/判定。
- `dt` 上限 0.1s，避免切后台回来大跳。
- 固定步长保证不同帧率下障碍移动/判定一致；输入采样在 `update` 内读取当前车道目标。
- 段进度 `progress += dt / durationSec`（受 timeScale 影响）；到 1 时进入 `settling`，只结算一次。
- `syncState(state)` 由 React `useEffect` 在 `GameState` 变化时调用；控制器据此切换 `event / bonk / terminal / next segment`，避免自己重复结算。
- 暂停条件：手动暂停、`document.visibilitychange` 隐藏、BONK 弹窗、事件卡（时间冻结但画面慢放）。
- 只有 `phase === 'running'` 接受变道/摆拍输入；`intro` 只接受 effort 切换。

### 5.6 React 集成与 HUD 节流

- `RaceGame` 用 `React.lazy` 动态加载；three 与游戏层进入独立异步 chunk。
- 组件只负责：创建 host DOM、实例化 `GameController`、在 `state` 变化时 `syncState`、渲染 HUD/Overlay。
- **禁止每帧 `setState`**。HUD 通过 `TelemetryStore` + `useSyncExternalStore` 以 **10Hz** 更新：

```ts
export interface LiveTelemetry {
  mile: number;
  elapsedSec: number;
  projectedSec: number;
  stamina: number;
  giDistress: number;
  hype: number;
  segmentProgress: number;
  strideSpm: number;
  portaAhead: boolean;
  photoPrompt: boolean;
  speedFactor: number;
}
```

- 事件卡、BONK、终点等离散状态由 App 的 `GameState` 驱动，走正常 React 更新；暂停属于游戏本地 `phase`，不写入 `GameState`。
- HUD 的里程是连续的（`plan.fromMile + segmentProgress * segmentMiles`）；引擎的 `state.currentMile` 仍是检查点值。
- HUD 的体力/GI 镜像使用 `computePerformanceDelta` 同一函数，保证段末不跳变：

```ts
staminaMirror = clamp(
  planStartStamina - plan.staminaDrain * progress + computePerformanceDelta(perfSoFar).staminaDelta,
  0,
  max,
);
```

- 段末开发环境断言：镜像值 vs 引擎结算值误差 ≤ 1；生产环境不输出。

### 5.7 渲染预算与质量档位

| 档位 | DPR 上限 | 人群 | 雨粒子 | 其他粒子 | Draw calls | 三角形 | 抗锯齿 | 触发 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| High | 2.0 | 100% | 400 | 300 | ≤ 120 | ≤ 80k | 开 | 桌面/高端机 |
| Medium | 1.5 | 60% | 200 | 150 | ≤ 80 | ≤ 50k | 关 | 移动端默认 |
| Low | 1.25 | 30% | 0 | 60 | ≤ 50 | ≤ 30k | 关 | 自动降级/用户选择 |

自动策略：

- 启动 Medium；每 2s 统计最近 120 帧平均 FPS。
- 平均 < 45fps 连续 3s → 降一档；Low 仍 < 30fps → 提示切换 Classic。
- 平均 > 57fps 连续 5s 且设备允许 → 升一档；每局最多升一次，避免抖动。
- `prefers-reduced-motion` 不降画质，但关闭震屏/环绕/速度线/闪光。
- 手动画质设置持久化 `bqb:quality`（auto/high/medium/low）。

渲染约束：

- 无阴影（`renderer.shadowMap.enabled = false`）；用椭圆假阴影贴地。
- 无后处理；暗角/速度线/闪光用 CSS overlay。
- 建筑/树/栏杆/车道线用 `InstancedMesh` 或按 chunk 合并几何；人群/观众实例化。
- 8 个 32m chunk 循环；远景用雾隐藏 pop-in；远景不生成细节。
- 所有纹理来自 `document.createElement('canvas')`，单张 ≤ 512×512，缓存复用；总纹理内存 ≤ 16MB。
- 雨/尘土/彩带用对象池；禁止每帧创建几何/材质/纹理。
- `renderer.setPixelRatio(Math.min(devicePixelRatio, tier.dprCap))`；resize 用 `ResizeObserver`。
- `powerPreference: 'high-performance'`；Context 属性只创建一次。

### 5.8 音频引擎（`game/audio.ts`）

```ts
export class AudioEngine {
  ensureStarted(): Promise<void>; // 必须在用户手势内调用
  setMuted(muted: boolean): void;
  setPaused(paused: boolean): void;
  setCadence(spm: number): void;
  setCrowd(intensity: number): void;
  setSlowMo(on: boolean): void;
  playPickup(kind: 'water' | 'gel'): void;
  playHit(kind: ObstacleKind): void;
  playShutter(): void;
  playPorta(): void;
  playFinish(): void;
  dispose(): void; // suspend，不 close，避免 StrictMode/iOS 上下文抖动
}
```

- 模块级单例，跨局复用；首次 `Start Run` 手势内 `resume()`。
- 脚步用 Web Audio lookahead 调度（25ms timer），不依赖 RAF；暂停/静音时停止调度。
- 主输出低通用于子弹时间；结束后恢复。
- 所有音量保守（master 0.6，脚步 0.15），避免惊吓；静音持久化。

### 5.9 终点截图与分享卡

**截图（`game/capture.ts`）**：

1. 终点过场时，场景已摆好（小人冲线、彩带、正面/侧面相机）。
2. 创建 `WebGLRenderTarget(540, 675)`，设置 `texture.colorSpace = SRGBColorSpace`。
3. `renderer.setRenderTarget(rt); renderer.render(scene, finishCamera);`
4. `gl.readRenderTargetPixels(...)` 读取 RGBA；按行翻转 Y。
5. 写入 2D canvas，`toDataURL('image/jpeg', 0.85)`。
6. 清理 render target；任何异常返回 `null`。

**分享卡（`utils/shareCard.ts`）**：

- `ShareCardData` 增加 `finishPhotoUrl?: string | null`（用于 ResultScreen 加载）。
- `generateShareCard(data, finishPhoto?: HTMLImageElement | null): string` 保持同步；ResultScreen 在 `document.fonts.ready` 后加载照片，再调用。
- 照片画在 GPS 卡右下角：约 190×270 + 8px 白边，带 `FINISH CAM` 小标签；使用 cover 裁剪；不遮挡起点/终点标记与路线主路径。
- 照片缺失时完全走现有布局，不报错。
- 仍输出 1080×1350 PNG；路线、2×2 数据、Garmin、墓志铭、seed 徽章、水印全部保留。

### 5.10 错误处理、上下文丢失与回退

| 故障 | 处理 |
| --- | --- |
| WebGL2 不支持 | 启动前检测 → Classic，Setup 显示说明 |
| 3D chunk 加载失败 | Error Boundary 捕获 → Classic + toast；不白屏 |
| 首帧渲染异常 | 捕获 → dispose → Classic；当前检查点状态保留 |
| `webglcontextlost` | `preventDefault()`，暂停，显示“RECOVERING…”；`webglcontextrestored` 后重建场景并恢复当前段（若同一段已结算则从下一段开始） |
| 恢复失败（2s） | 回退 Classic；段内未结算的进度丢弃，保留上一检查点 |
| 音频不可用 | 静默降级，不抛错 |
| 截图失败 | 分享卡省略照片 |
| 用户切后台 | 暂停循环/音频；回来重置 `lastTime`，不补帧 |

### 5.11 包体与加载预算

- `three` 只允许通过 `import('./game/RaceGame')` 进入异步 chunk；Setup/Result/Footer 不 import。
- 使用具名导入（`import { Scene, PerspectiveCamera, ... } from 'three'`），避免把未用模块带进来。
- 不引入 `react-three-fiber`、`drei`、物理引擎、后处理库。
- 3D 相关异步 chunk gzip 合计目标 ≤ 320KB；若超出，优先裁剪场景细节/纹理，不裁剪质量档位逻辑。
- 首屏入口 JS 不因本次改造增加；`client/dist` 构建后对比 chunk 列表。
- 不新增外部字体/图片请求；现有 Google Fonts 保持。

---

## 6. 改动范围清单

### 6.1 新增文件

| 文件 | 职责 | 预估行数 |
| --- | --- | --- |
| `client/src/game/RaceGame.tsx` | React 外壳、lazy 入口、HUD/Overlay 组合、生命周期 | 150–200 |
| `client/src/game/controller.ts` | 固定步长循环、阶段机、段调度、暂停、遥测 | 300–400 |
| `client/src/game/layout.ts` | 纯函数障碍/拾取/摄影师/porta 布局（可单测） | 180–240 |
| `client/src/game/input.ts` | 滑动/点击/键盘/按钮 → 变道与摆拍 | 120–180 |
| `client/src/game/scene.ts` | renderer/camera/lights/sky/fog/resize | 180–240 |
| `client/src/game/world.ts` | 道路、分区、建筑、人群、地标、chunk 回收 | 450–600 |
| `client/src/game/runner.ts` | 低多边形小人 + 跑步/踉跄/跪下/摆拍/庆祝 | 220–300 |
| `client/src/game/effects.ts` | 雨、尘土、水花、彩带、震屏、速度线 | 220–300 |
| `client/src/game/textures.ts` | 程序化 CanvasTexture（招牌/横幅/沥青/窗户） | 180–240 |
| `client/src/game/audio.ts` | Web Audio 合成引擎 | 260–340 |
| `client/src/game/capture.ts` | 离屏终点截图 | 60–100 |
| `client/src/game/types.ts` | 游戏层类型（Phase/Telemetry/Layout） | 100–150 |
| `client/src/game/ui/GameHud.tsx` | 顶部 HUD + 底部控制 | 180–240 |
| `client/src/game/ui/EventOverlay.tsx` | 子弹时间事件卡 + 倒计时 | 120–180 |
| `client/src/game/ui/MileBanner.tsx` | 里程/地标过渡 | 50–80 |
| `client/src/game/ui/FloatingText.tsx` | 飘字池 | 70–110 |
| `client/src/game/ui/PauseOverlay.tsx` | 暂停/画质/静音/退出 | 100–150 |
| `client/src/game/ui/GameLoading.tsx` | 3D 加载态 | 30–50 |
| `client/src/game/GameErrorBoundary.tsx` | 加载/渲染失败回退 | 50–80 |
| `client/src/components/RaceEventCard.tsx` | 从 RaceScreen 抽出的事件卡（Classic/3D 共用） | 150–200 |
| `client/src/engine/simulator.test.ts` | 确定性/结算/边界单测 | 200–300 |
| `client/src/game/layout.test.ts` | 布局确定性与安全车道单测 | 100–160 |
| `SPEC_V2.md` | 本文档 | — |

### 6.2 修改文件

| 文件 | 改什么 | 风险 |
| --- | --- | --- |
| `client/package.json` | 增加 `three@0.187.0`、`@types/three@0.187.0`、`vitest`；增加 `test` 脚本 | 低 |
| `client/src/types/game.ts` | 增加 `SegmentPlan`、`SegmentPerformance`、`PerformanceDelta`；`RaceSession` 保留在 `simulator.ts` 并增加 `activePlan` | 低 |
| `client/src/engine/simulator.ts` | 拆分 `planSegment` / `beginSegment` / `completeActiveSegment`；`advanceSegment` 兼容；porta 预留；`computePerformanceDelta` | **高**（核心） |
| `client/src/App.tsx` | 渲染器检测/切换、lazy 加载、结果延迟、终点截图、错误回退、Classic 分支 | **高** |
| `client/src/components/RaceScreen.tsx` | 使用抽出的事件卡；作为 Classic 保留；不改变结算 | 中 |
| `client/src/components/SetupScreen.tsx` | 增加 How to Play、3D/Classic 选择、WebGL2 不可用提示 | 低 |
| `client/src/components/ResultScreen.tsx` | 接收终点照片、异步分享卡、可折叠日志 | 中 |
| `client/src/utils/shareCard.ts` | 可选 finish cam inset；异步字体/图片；保持 1080×1350 | 中 |
| `client/src/components/FooterPages.tsx` | Privacy/About 补充 WebAudio、画质/静音 localStorage、本地生成照片 | 低 |
| `client/src/index.css` | 游戏根、vignette、速度线、飘字、安全区、reduced motion | 低 |
| `client/tailwind.config.js` | 新动画/关键帧（飘字、脉冲、滑入） | 低 |
| `client/src/vite-env.d.ts` | 增加 `VITE_DISABLE_3D` | 低 |
| `client/vitest.config.ts` | Node 环境单测配置 | 低 |
| `SPEC.md` | 标注 2D 比赛 UI 被 SPEC_V2 取代；更新确定性表述 | 文档 |
| `ACCEPTANCE.md` | 增加 3D 验收；修订确定性条目 | 文档 |
| `package.json`（根） | 可选：增加 `test` 脚本转发到 client | 低 |

### 6.3 明确不动的文件

| 范围 | 文件 |
| --- | --- |
| 后端 | `server/src/index.ts`、`db.ts`、`og.ts`、`validation.ts`、`weather.ts` |
| 数据 | `data/events.json`、`epitaphs.ts`、`archetypes.ts`、`glossary.ts` |
| 服务 | `services/api.ts`、`services/adService.ts` |
| 广告/榜单 | `components/AdSlot.tsx`、`LeaderboardModal.tsx`、`BonkRescueModal.tsx` |
| 工具 | `utils/formatters.ts`、`engine/rng.ts` |
| 部署 | `Dockerfile`、`docker-compose.yml`、`DEPLOY.md` |
| 入口 | `client/index.html`、`main.tsx`（保持 StrictMode） |

### 6.4 依赖与脚本

```bash
# client
npm install three@0.187.0
npm install -D @types/three@0.187.0 vitest
```

- `three@0.187` 的渲染器要求 WebGL2；不支持则 Classic。
- 不引入 `@react-three/fiber`、`three-stdlib`、后处理库。
- `client/package.json`：

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

### 6.5 代码规模估算

| 类别 | 规模 |
| --- | --- |
| 新 3D 游戏层 | 约 2,700–3,600 行 |
| UI/Overlay | 约 550–800 行 |
| 引擎重构 | 约 150–250 行改动 |
| 单测/夹具 | 约 300–460 行 |
| App/Result/ShareCard/合规改动 | 约 350–550 行 |
| **合计** | **约 4,000–5,600 行新增/改动** |

不包含 64 条事件文案重写（明确不做）。

---

## 7. 数值与平衡

### 7.1 性能增量上限

| 项目 | 单段范围 | 13 段理论极值 |
| --- | --- | --- |
| 时间 | −4s（零命中）～ +8s（4 次命中） | −52s ～ +104s |
| 体力 | −24（4 次硬命中）～ +10（1 水 + 1 胶） | −312 ～ +130（实际被 0–100 clamp） |
| GI | 0 ～ +4（胶） | 0 ～ +52 |
| Hype | 0 ～ +8（摆拍） | 0 ～ +104 |

- 体力增量被 clamp 到 `0..max`；拾取溢出会浪费，这是设计意图。
- 时间极值不含撞墙、Code Brown、BONK 带来的后续影响；这些由现有引擎规则放大。
- 目标：完美操作相对无操作有明确优势，但不能把 BQ 变成必然；粗糙操作会因体力耗尽撞墙/Code Brown 自然受罚。
- 初始值必须通过 7.4 的回归脚本校准后才能合并；不得只凭手感上线。

### 7.2 Porta / Code Brown 边界

| 场景 | 结果 |
| --- | --- |
| 段首 GI ≥ 75，进入右车道厕所 | +60s，GI −55（最低 0），`portaPottyCount+1`；第 3 次 DNF |
| 段首 GI ≥ 75，跳过厕所 | 该段正常结算；若段末 GI ≥ 100，走原 Code Brown：+180s、GI=30、count+1、Hype−15；第 3 次 DNF |
| 段首 GI < 75 | 不生成厕所；段末 GI ≥ 100 走原 Code Brown |
| 段内拾取胶 +4 GI | 在段末与 effort GI 一起结算；可能触发 Code Brown |
| 第 3 次 porta（预防或 Code Brown） | DNF，墓志铭使用“Adopted by the Mile X Porta-Potty.” |

> 预防性 Porta 的 60s 比 Code Brown 的 180s 更划算，但会消耗一次“3 次上限”，形成风险决策。

### 7.3 时间与 BQ 影响

- 完美操作最多省 52s；Carbon 的 3:00 BQ 目标留有约 5 分钟基础余量（400s/mi ≈ 2:54:40），事件、掉速与停留仍是主要变量。
- 粗糙操作最多多花 104s，加上后半程渐进 fade（最高 +60s/mile）与 Code Brown（+180s），会显著掉出 BQ。
- 现有服务端 `finish_time_sec >= 7000` 校验不受影响；最快人设 + 完美操作仍 > 7000s。
- 事件选择仍是成绩的主要来源；实时操作是“第二层技巧”，不是唯一决定因素。

### 7.4 平衡回归方法

Phase 0/5 运行脚本（Vitest 或独立 Node 脚本），至少覆盖：

| 策略 | 每段 hits | 拾取 | 摆拍 | 厕所 | 事件选择 |
| --- | --- | --- | --- | --- | --- |
| Perfect | 0 | 1 水 + 1 胶 | 是 | GI≥75 时进 | 固定第 1 项 |
| Average | 1 | 50% 概率 | 50% | GI≥90 时进 | 固定第 1 项 |
| Chaos | 3 | 0 | 否 | 跳过 | 固定最后一项 |

对 50 个 seed、4 个人设分别统计：

- 完赛率、BQ 率、DNF 率、平均完赛时间；
- Code Brown 次数、BONK 次数、撞墙触发率；
- 与改造前 Classic 基线对比。

建议目标带（初始，允许校准后调整并记录）：

- 统一 3:00 目标：Carbon 是唯一有实际 BQ 率的人设（Perfect 25–60%，其余人设 ≤5%）；不再要求 4 人设 BQ 率差 ≤ ±15pp，因为全谱系基础配速有意拉开差距。
- 各自 natural goal：Carbon 3:00 / Zone2 3:30 / Hybrid 4:00 / Barefoot 4:00（stretch）；Perfect 目标带分别 25–60% / 60–100% / 60–100% / 15–50%。
- DNF 率作为后续体力与 performance 参数的校准目标（当前实测：3D Perfect 0–22%，3D Average 约 84%）；本次配速校准不调整事件效果、体力消耗与拾取。

若偏离：优先调 `timeDeltaSec` 的 clean 奖励与命中惩罚，其次调拾取体力，不动事件效果与基础配速。

---

## 8. 验收标准

> 以下为 SPEC_V2 的新增/修订验收项。`ACCEPTANCE.md` 中原有后端、广告、Docker、合规条目继续有效。

### 8.1 A. 工程与构建

- [ ] `npm run typecheck`（client + server）零报错。
- [ ] `npm run build`（client + server）成功，无致命 warning。
- [ ] `npm test --workspace client` 全部通过。
- [ ] `three` 与 `game/**` 只出现在异步 chunk；Setup/Result 首屏不加载 three。
- [ ] 3D 相关异步 chunk gzip 合计 ≤ 320KB；首屏入口 JS 相比改造前不增加超过 5%。
- [ ] 无新增外部图片/模型/音频请求；无 `TODO`/`FIXME`/调试中文日志。
- [ ] `server/` 代码、SQLite schema、API 契约零改动。

### 8.2 B. 确定性与引擎

- [ ] **Classic golden v2**：20 个 seed 的 fixture 标记 `version: 2`。`elapsedTimeSec` 与含时间的日志允许因配速校准变化；`eventId` 序列、`usedEventIds`、`portaPottyCount`、`adReviveUsed`、`logCount`、`mile/stamina/gi/hype/effort` 必须与旧 fixture 完全一致。
- [ ] **输入轨迹确定性**：同 seed + 同选择 + 同 `SegmentPerformance[]` 跑两次，最终状态、日志、事件序列完全一致。
- [ ] **事件序列不受 performance 干扰**：同 seed + 同选择，performance=null 与全零 performance 的事件 ID 序列一致。
- [ ] **布局确定性**：同 seed + stepIndex + SegmentPlan + GI 调用 `buildSegmentLayout` 两次，JSON 深比较相等。
- [ ] **安全车道**：任意障碍时间点至少 1 条车道无阻挡；障碍组间隔 ≥ 0.5s；段首/段尾留空。
- [ ] **13 检查点**：不跳过、不越界；HUD 连续里程在段末与 `state.currentMile` 一致。
- [ ] **段内改 effort**：当前段计划不变，下一段生效；投影按新 effort 更新。
- [ ] **事件超时**：8s 无操作自动选最后一项，日志正常，不额外消费 RNG。

### 8.3 C. 玩法功能

- [ ] 左右滑动、`A/D`、方向键、底部箭头都能变道；连续滑动有节流，不越界。
- [ ] 触屏滑动不会导致页面滚动/下拉刷新。
- [ ] 水坑/锥桶/狗/慢跑团/香蕉人命中各结算一次；0.6s 无敌生效。
- [ ] 水 +4 体力、胶 +6 体力 +4 GI；每段有效次数不超过 1 水 + 1 胶。
- [ ] 摄影师提示 1.2s；点击成功 +8 Hype，闪光/快门/飘字；每段最多一次。
- [ ] GI ≥ 75 时段首生成右车道 Porta；进入后 +60s、GI−55、count+1；第 3 次 DNF。
- [ ] 跳过 Porta 且段末 GI ≥ 100，仍走 +180s / GI=30 / count+1 的原规则。
- [ ] 段末体力 ≤ 0：第一次弹 BONK 复活；复活 32 体力；第二次 DNF；放弃 DNF。
- [ ] 26.2 冲线：BQ/FINISHED 由引擎计算；终点过场后进入结果页；成绩已提交。
- [ ] 手动暂停、切后台暂停、回来不补帧、不跳里程。
- [ ] 事件卡打开时变道禁用；关闭后恢复；倒计时冻结逻辑正确。

### 8.4 D. 视觉与动效

- [ ] 5 个区域按里程出现，地标（Wellesley、Heartbreak Hill、Citgo-ish、Finish）在正确区间可见。
- [ ] 3 条车道、中心线、路缘、障碍在 375px 宽度下 1 秒内可辨认。
- [ ] 小人跑步动画连续，无肢体穿模；撞击踉跄、BONK 跪下、摆拍举手、冲线庆祝可见。
- [ ] 天气/时段随里程平滑过渡；20 英里雨/热浪在对应天气下出现，无突跳。
- [ ] 震屏、暗角、速度线、飘字、闪光、彩带均生效；`prefers-reduced-motion` 下关闭震屏/环绕/速度线/闪光。
- [ ] 无新增外部素材请求；首次加载完成后，除字体外不依赖第三方资源。
- [ ] 无 z-fighting、无明显穿模、无“整条路被障碍堵死”。
- [ ] 终点截图成功时，分享卡出现 `FINISH CAM` inset；失败时分享卡仍正常生成。

### 8.5 E. 性能与移动端

- [ ] 目标机型（iPhone 12 或同级、Pixel 6 或同级、低端 Android 一台）在 375×667/390×844 下：
  - 中位数 ≥ 55fps，p10 ≥ 45fps；
  - Low 档 ≥ 30fps；
  - 无持续降频导致的输入延迟 > 100ms。
- [ ] High/Medium/Low 的 draw calls 与三角形数符合 5.7 预算（用 `?debug=1` 或 `renderer.info` 验证）。
- [ ] 连续 5 局：`renderer.info.memory.geometries/textures` 回到基线；JS heap 无持续增长（DevTools Memory 对比）。
- [ ] 3D 加载失败/慢网：显示加载态；> 8s 或失败 → Classic，不白屏。
- [ ] `webglcontextlost` 模拟：出现恢复提示；恢复成功可继续；失败回退 Classic。
- [ ] 页面切后台 30s 回来：不跳帧、不一次性结算两段、音频恢复正确。
- [ ] 首屏 LCP/CLS 不因 3D 改造明显恶化（与改造前对比；AdSlot 仍无跳动）。

### 8.6 F. 音频

- [ ] 首次 Start Run 前无声音；手势后可听到脚步/环境声。
- [ ] 静音开关立即生效，刷新后保持（`bqb:muted`）。
- [ ] 脚步节奏随 effort 变化；撞墙心跳、拾取、撞击、快门、冲水、终点欢呼可辨。
- [ ] 事件子弹时间低通生效，结束后恢复；暂停/切后台静音。
- [ ] 不支持 AudioContext 的浏览器不报错、不阻塞游戏。

### 8.7 G. 结果与分享

- [ ] 分享卡仍为 1080×1350 PNG；路线、2×2 数据、Garmin、墓志铭、seed、水印完整。
- [ ] 有终点照片时 inset 不遮挡路线起终点/数据；无照片时布局与旧版一致。
- [ ] iOS Safari 长按保存/下载正常；Android Chrome/桌面下载正常。
- [ ] 挑战链接、seed、每日榜、排名、重开插屏均不变。
- [ ] 3D 终态后成绩已提交（关页不丢）；结果页在过场后出现。
- [ ] 结果页可展开 Race Log，条目数与 `state.logs` 一致。

### 8.8 H. 广告与合规

- [ ] 比赛画面上无 AdSense 广告位；AdSlot 仅在 Setup/Result。
- [ ] BONK 激励广告在 mock/adsense 两种模式下都能复活或安全失败。
- [ ] 重开插屏冷却逻辑不变；adblock 下不白屏。
- [ ] `/glossary`、`/about`、`/privacy`、`/terms` 路由正常；Privacy 补充新增 localStorage 键与“终点照片仅本地生成、不上传”。
- [ ] About 补充“3D 地标为戏仿，非真实赛道复刻/无官方关联”。
- [ ] `ads.txt`/`robots.txt` 静态文件不被 SPA fallback 吞掉（回归原验收）。

### 8.9 I. 后端回归

- [ ] `GET /api/health` → `{ ok: true }`。
- [ ] `GET /api/daily` 返回日期、种子、天气、榜单不变。
- [ ] `POST /api/runs` 正常提交；XSS 昵称清洗；26.2 英里 + 500s 被 400 拒绝；昵称截断。
- [ ] `GET /api/runs/:id` 返回存储记录；不存在时 404。
- [ ] `GET /r/:id` 动态 OG 标签与 `window.__SHARED_RUN__` 正常；不存在的 id 安全降级。
- [ ] Docker 镜像可构建并启动；SQLite 数据持久化；端口仍只绑定 `127.0.0.1:3000`。

### 8.10 J. 可访问性与降级

- [ ] 375px 宽无横向滚动；HUD 不被刘海/安全区遮挡；触控目标 ≥ 44px。
- [ ] `?classic=1` 进入文字版；WebGL2 不可用自动文字版；3D 加载失败自动文字版。
- [ ] 文字版可完整跑完、提交、生成分享卡。
- [ ] 键盘可完成变道、事件选择、暂停、静音；焦点可见。
- [ ] HUD 不只靠颜色区分体力/GI（有标签/数值/图标）。
- [ ] 无 > 3Hz 闪烁；摄影师闪光为单次短闪；reduced motion 下无震屏/环绕。
- [ ] 事件卡为 `role="dialog"`，焦点进入卡片，选择后归还；HUD 状态用 `aria-live="polite"` 但不在 10Hz 刷屏。

### 8.11 K. 设备 / 浏览器矩阵

| 设备/浏览器 | 必测 |
| --- | --- |
| iPhone 12/13，iOS Safari 17+ | 性能、音频解锁、分享卡下载、WebGL 上下文 |
| Android Chrome，Pixel 6 或同级 | 性能、滑动手势、音频 |
| 低端 Android（4GB 内存级别） | 自动降档、Classic 回退、内存 |
| 桌面 Chrome/Edge | 键盘、窗口缩放、性能 |
| 桌面 Safari | WebGL2、音频、分享卡 |
| 375×667 小屏 | HUD 溢出、事件卡滚动、按钮可达 |

### 8.12 Definition of Done

全部满足才算完成：

1. 8.1–8.10 的 P0 项全部 `[x]`；
2. Classic golden 与 3D 输入轨迹确定性测试通过；
3. 目标机型性能达标；未达标时已记录并切换 Low/Classic，不得静默发布；
4. 分享卡、BONK 广告、每日榜、OG 四条变现/传播链路回归通过；
5. `SPEC.md`、`ACCEPTANCE.md`、Privacy/About 文案同步更新；
6. 无 P0/P1 缺陷；P2 有明确后续任务。

---

## 9. 实施阶段

> 每个阶段结束都必须保持 `npm run typecheck`、`npm run build`、`?classic=1` 可用。任何阶段不得把后端改动混进来。

### Phase 0 — 引擎 seam 与回归基线

**内容：**

- 用当前版本生成 20 个 seed 的 golden fixture（每段 state + event ID + 最终结果）。
- 增加 `SegmentPlan` / `SegmentPerformance` / `PerformanceDelta` 类型。
- 拆分 `planSegment` / `beginSegment` / `completeActiveSegment`；`advanceSegment` 走 null performance 兼容路径。
- 增加预防性 Porta 结算与 `computePerformanceDelta`。
- 增加 Vitest、`simulator.test.ts`、golden 对照。
- 更新 `SPEC.md` 的确定性表述、`ACCEPTANCE.md` 的新增条目（文档变更）。

**退出标准：**

- Classic golden 100% 一致；
- performance 全零与 null 的事件序列一致（只比较事件）；
- 单测全绿；构建通过；
- 3D 代码尚未接入，线上行为零变化。

### Phase 1 — 3D 骨架与性能门禁

**内容：**

- 安装 three/@types/three；`RaceGame` lazy chunk + Error Boundary + Classic 回退。
- scene/camera/road/runner/chunk 循环/雾/光照/天空。
- HUD 只读（里程/时间/体力/GI/进度），10Hz telemetry store。
- 质量档位、自动降档、`?debug=1` 性能面板。
- 5 个区域的基础 palette 与地标占位。

**退出标准：**

- 能进入 3D、连续滚动、看到小人与 HUD；无玩法交互也能跑完 13 段（段末空 performance 或全零）。
- 目标机型性能达标；否则进入 Go/No-Go：优化 → 低档 → 路线 B。
- 5 局内存基线稳定；上下文丢失可回退。

### Phase 2 — 核心玩法

**内容：**

- `layout.ts` 确定性布局；3 车道输入与碰撞/拾取。
- controller 阶段机、段末结算、effort 切换、暂停/切后台。
- HUD 镜像值、飘字、基础音效（脚步/拾取/撞击）。
- 单测：布局安全车道、确定性、段末结算。

**退出标准：**

- 可从 Mile 0 实时玩到 26.2，13 段不跳；DNF/BQ 状态正确。
- 同 seed + 同输入轨迹结果一致；Classic 仍可玩。
- 目标机型在玩法开启后仍满足性能预算。

### Phase 3 — Juice、天气、音频与终点

**内容：**

- 天气/时段过渡、雨/热浪、尘土/水花、速度线、震屏、暗角。
- 摄影师、Porta、Code Brown 表现；BONK 跪下。
- 完整 AudioEngine（心跳/快门/冲水/欢呼/子弹时间低通）。
- 冲线慢镜头、彩带、相机环绕、离屏终点截图。
- reduced motion 分支。

**退出标准：**

- 所有 4.9/4.10 效果可见/可听；reduced motion 下无不适动画。
- 终点截图成功/失败两种路径都正常。
- 性能仍达标；无音频自动播放报错。

### Phase 4 — 事件、结果与分享

**内容：**

- 抽出 `RaceEventCard`；Classic 与 3D 共用。
- 子弹时间事件浮层、8s 倒计时、超时最后一项、键盘选择。
- App 结果延迟、终态即时提交、终点照片传递。
- ResultScreen 折叠日志；shareCard finish cam inset（异步字体/图片）。
- Privacy/About 文案更新。

**退出标准：**

- 完整流程（BQ / FINISHED / DNF / BONK 复活 / 放弃）全部可走通。
- 分享卡 1080×1350；有/无照片均正常；iOS 下载通过。
- 广告、榜单、OG、挑战链接回归通过。

### Phase 5 — 硬化与验收

**内容：**

- 5 局内存 soak、上下文丢失、弱网、切后台。
- 设备矩阵实测；Low/Classic 回退验证。
- 平衡回归脚本跑 50 seed × 3 策略；记录结果并校准。
- 可访问性（键盘/焦点/对比度/触控）。
- 更新 `SPEC.md` / `ACCEPTANCE.md` / DEPLOY 说明（如需）。
- 清理 `?debug=1` 生产暴露策略（保留但仅 URL 开启，或仅 DEV）。

**退出标准：**

- 第 8 节全部 P0 通过；
- 无 P0/P1；性能/公平性/回退均有记录；
- 可安全发布，且可一键切回 Classic。

---

## 10. 风险、回滚与监控

### 10.1 回滚开关

| 开关 | 行为 | 用途 |
| --- | --- | --- |
| `?classic=1` | 本次会话强制文字版 | 用户/QA 快速对比 |
| Setup 的 `Classic text mode` | 持久化 `bqb:renderer=classic` | 低端设备/偏好 |
| `VITE_DISABLE_3D=true` | 构建时禁用 3D，默认 Classic | 线上紧急回滚（重新构建前端） |
| 运行时 WebGL2 检测 | 不支持自动 Classic | 兼容性 |
| Error Boundary / 加载超时 | 自动 Classic + toast | 故障兜底 |

### 10.2 回滚边界

- 后端、DB、API 无改动，回滚只需重新部署前端构建。
- 3D 代码是独立异步 chunk；即使 chunk 404，入口页面仍可用（Error Boundary）。
- Classic 路径始终保留，不允许在重构中删除 `RaceScreen`。

### 10.3 监控与调试

- 不引入第三方分析 SDK。
- `?debug=1`（仅 URL 开启）显示：FPS、draw calls、triangles、quality tier、当前 phase、activePlan、performance 计数。
- 开发环境在段末断言镜像值 vs 引擎值；生产不输出。
- 控制台错误必须为零；音频/截图失败只降级，不抛未捕获异常。

### 10.4 不承诺的事项

- 不承诺写实画质；这是 Low-Poly 风格化。
- 不承诺所有低端设备 60fps；Low/Classic 是兜底。
- 不承诺终点截图 100% 成功；失败时分享卡仍可用。
- 不承诺 Classic 与 3D 成绩严格同榜公平；本轮不改后端。
- 不承诺真实 Boston 赛道地理准确；地标为戏仿。

---

## 11. 待确认决策

| # | 决策 | 推荐 | 备选 | 影响 |
| --- | --- | --- | --- | --- |
| D1 | 修订确定性验收 | **同意**：`seed + choices + input trace`；Classic 保留旧标准 | 拒绝：实时操作只能装饰 | 决定游戏是否真正可玩；影响单测/文档 |
| D2 | 镜头 | **第三人称追尾** | 第一人称 | 角色表演、短视频观感、截图 |
| D3 | 事件倒计时 | **8s，超时最后一项** | 无倒计时 / 4s | 节奏、可读性、公平性 |
| D4 | 事件触发频率 | **沿用 72%/检查点**，实测再调 | 改为每 3–4 英里 | 改频率会重排全部 seed 的事件 |
| D5 | Porta 规则 | **预防性 +60s / GI−55** | 原 AI 方案：不进则 DNF | 与现有 Code Brown 的一致性 |
| D6 | Classic 入口 | **Setup 开关 + `?classic=1` + 自动回退** | 仅 URL | 可访问性、支持成本 |
| D7 | Classic/3D 同榜 | **接受软不公平，不改后端** | 后端加 renderer 字段/分榜 | 后端改动、部署成本 |
| D8 | 分享卡终点照片 | **GPS 卡内 inset** | 整张背景 / 不做 | 分享卡布局风险/传播效果 |
| D9 | 事件文案 | **不重写 64 条** | 精简到 15–20 词 | 内容工作量/笑点保留 |
| D10 | 游戏内广告 | **不放** | 底部 banner | AdSense 合规/误触/帧率 |

**必须在 Phase 0 前确认：D1、D2、D3。** 其余可在实现中按推荐默认执行，后续调整不需要改架构。

---

## 12. 附录

### 12.1 常量表（初始值）

```ts
// 段时长/滚动
const SEGMENT_SEC_PER_MILE = 2.2;
const SEGMENT_MIN_SEC = 4.5;
const SEGMENT_MAX_SEC = 9.0;
const BASE_SCROLL_SPEED = 22;

// 车道
const LANE_X = [-2.6, 0, 2.6] as const;
const LANE_CHANGE_SEC = 0.18;
const SWIPE_THRESHOLD_PX = 28;

// 性能增量
const CLEAN_TIME_BONUS_SEC = -4;
const HIT_TIME_PENALTY_SEC = 2;
const MAX_HITS_PER_SEGMENT = 4;
const MAX_STAMINA_HITS_PER_SEGMENT = 4;
const WATER_STAMINA = 4;
const GEL_STAMINA = 6;
const GEL_GI = 4;
const HIT_STAMINA = -6;
const PHOTO_HYPE = 8;
const MAX_WATER_PER_SEGMENT = 1;
const MAX_GEL_PER_SEGMENT = 1;

// Porta
const PORTA_GI_THRESHOLD = 75;
const PORTA_TIME_PENALTY_SEC = 60;
const PORTA_GI_RELIEF = 55;

// 事件
const EVENT_TIMEOUT_SEC = 8;

// 渲染
const CHUNK_LENGTH = 32;
const ACTIVE_CHUNKS = 8;
const HIGH_DPR_CAP = 2.0;
const MEDIUM_DPR_CAP = 1.5;
const LOW_DPR_CAP = 1.25;

// 分享
const SHARE_CARD_WIDTH = 1080;
const SHARE_CARD_HEIGHT = 1350;
const FINISH_PHOTO_W = 540;
const FINISH_PHOTO_H = 675;
```

### 12.2 `SegmentPerformance` 记录点

| 字段 | 何时 +1 / true | 备注 |
| --- | --- | --- |
| `hits` | 与障碍 AABB 相交且不在无敌帧 | 每个障碍最多 1 次；水坑也计入 |
| `staminaHits` | 命中造成体力损失的障碍（锥桶/狗/慢跑团/香蕉人） | 水坑不计；`<= hits` |
| `waterPickups` | 碰到水站拾取物 | 每段有效 1 次 |
| `gelPickups` | 碰到能量胶 | 每段有效 1 次 |
| `photoPosed` | 摄影师窗口内点击 | 每段最多 1 次 |
| `portaEntered` | 进入右车道厕所触发区 | 仅 GI≥75 的段生成 |

### 12.3 测试用例清单

| ID | 用例 | 期望 |
| --- | --- | --- |
| T01 | Classic golden，20 seed | 每段状态与 event ID 一致 |
| T02 | 同 seed + 同 choices + 同 perf×2 | 最终状态/日志一致 |
| T03 | performance=null vs 全零，比事件序列 | 一致 |
| T04 | 布局同参数×2 | JSON 深比较一致 |
| T05 | 布局安全车道 | 每个障碍时刻 ≥1 空车道 |
| T06 | 4 次硬命中 | 时间 +8s、体力 −24 |
| T07 | 0 命中 + 1 水 + 1 胶 | 时间 −4s、体力 +10、GI +4 |
| T08 | GI 75 进 Porta | +60s、GI−55、count+1 |
| T09 | GI 100 不进口 | +180s、GI=30、count+1 |
| T10 | 第 3 次 Porta/Code Brown | DNF + 指定墓志铭 |
| T11 | 第一次体力 0 | BONK_RESCUE；复活 32 |
| T12 | 第二次体力 0 | DNF |
| T13 | 26.2 + 时间 ≤ target | BQ_QUALIFIED |
| T14 | 26.2 + 时间 > target | FINISHED |
| T15 | 事件超时 | 选最后一项，日志正常 |

### 12.4 文件树（改造后新增部分）

```text
client/src/
├── game/
│   ├── RaceGame.tsx
│   ├── controller.ts
│   ├── layout.ts
│   ├── layout.test.ts
│   ├── input.ts
│   ├── scene.ts
│   ├── world.ts
│   ├── runner.ts
│   ├── effects.ts
│   ├── textures.ts
│   ├── audio.ts
│   ├── capture.ts
│   ├── types.ts
│   ├── GameErrorBoundary.tsx
│   └── ui/
│       ├── GameHud.tsx
│       ├── EventOverlay.tsx
│       ├── MileBanner.tsx
│       ├── FloatingText.tsx
│       ├── PauseOverlay.tsx
│       └── GameLoading.tsx
├── components/
│   └── RaceEventCard.tsx        # 从 RaceScreen 抽出
├── engine/
│   ├── simulator.ts             # 改造
│   ├── simulator.test.ts        # 新增
│   └── __fixtures__/golden.json # 新增
```

### 12.5 一页验收速查

- [ ] 能玩：3 车道、变道/拾取/摆拍/厕所/配速、13 段、BQ/DNF/BONK 全通。
- [ ] 好看：5 区地标、天气、震屏/暗角/飘字/彩蛋。
- [ ] 好听：脚步/人群/心跳/快门/冲水/欢呼。
- [ ] 好快：目标机型 60fps；Low/Classic 兜底。
- [ ] 不丢：后端/榜单/OG/分享卡/广告/合规全部回归。
- [ ] 可复现：同 seed + 同选择 + 同输入轨迹 = 同结果。

---

**文档结束。**
