# 真实配速校准与后半程掉速方案

## Context

用户测试分享卡后发现：18.00 mi / 1:57:58 / 6:33/mi 三数内部一致，但希望游戏配速数值更贴近真人马拉松数据。当前问题：

- 四个 archetype 的 `basePaceSec` 集中在 6:30–7:20/mi，全部快于大众马拉松中位数（约 4:10–4:30），人设之间缺少真实梯度。
- effort 档位差只有 +22 / 0 / −18 秒/英里，easy pace 与马拉松配速差距偏小。
- 撞墙是 `stamina < 35 && nextMile >= 20` 时突然 +45 秒/英里，属于断崖，真实跑者后半程是渐进掉速。

用户已确认：采用**全谱系真实跑者**，并做**数值 + 后半程掉速**。保留事件、体力消耗、GI、RNG、目标档位与分享卡结构不变。

## 目标配速

| Archetype | basePaceSec | 基准马拉松（steady、无掉速） | zone2 (+45s) | steady | send_it (−20s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Carbon Plate Bro | 400 | 2:54:40 | 7:25/mi | 6:40/mi | 6:20/mi |
| Zone 2 Purist | 440 | 3:12:08 | 8:05/mi | 7:20/mi | 7:00/mi |
| Hybrid Athlete | 480 | 3:29:36 | 8:45/mi | 8:00/mi | 7:40/mi |
| Barefoot Lunatic | 540 | 3:55:48 | 9:45/mi | 9:00/mi | 8:40/mi |

> 基准马拉松是“干净执行、无事件/无掉速”的等效值；实际完赛会因 fade、事件和停留更慢，符合真实比赛。Carbon 初版 412 实测 3:00 BQ 率为 0，最终校准到 400（仍在 2:55–3:00 区间附近）。

## 掉速模型

新增导出纯函数（`simulator.ts` 工具区）：

```ts
export function getLateFadeSec(currentMile: number, nextMile: number, stamina: number): number {
  if (nextMile <= currentMile) return 0;
  const midMile = (currentMile + nextMile) / 2;
  const lateMiles = Math.max(0, midMile - 13.1);
  const fatigue = clamp((100 - stamina) / 100, 0, 1);
  return Math.round(Math.min(60, lateMiles * (0.6 + 5 * fatigue)));
}
```

效果：

- 13.1 英里前不掉速；后半程随里程和体力缺口连续增长。
- 体力 100 时到 26.2 只有约 +7 秒/英里（接近匀速，符合 sub-3 跑者）。
- 体力 50 时后半程约 +25–36 秒/英里；体力 0 时封顶 +60 秒/英里（真实撞墙）。
- `wallActive = nextMile >= 20 && stamina < 35` **保留**，但只用于：
  - 体力消耗 ×1.35；
  - 日志 “The Wall is charging rent.”；
  - 不再提供固定 +45 秒/英里配速惩罚。

## 实现步骤

### 1. 校准数据

`client/src/data/archetypes.ts`：`basePaceSec` 430→440（zone2）、390→400（carbon）、440→540（barefoot）、415→480（hybrid），数组顺序不变。Carbon 最初拟用 412，但实测 3:00 BQ 率为 0，最终校准到 400。

### 2. 引擎

`client/src/engine/simulator.ts`：

- `EFFORT_MODIFIERS`（L38–40）：`zone2.paceOffsetSec: 45`、`steady: 0`、`send_it.paceOffsetSec: -20`；体力/GI/hype 不变。
- 新增 `getLateFadeSec`（放在 `planSegment` 之前的工具区或 L473 工具区，导出供 UI/测试使用）。
- `planSegment`（L279–282）：
  - 保留 `wallActive` 与 1.35× drain；
  - `paceSecPerMile = getPaceSecPerMile(state.archetype, state.effort, getLateFadeSec(state.currentMile, nextMile, state.stamina))`；
  - 删除 `(wallActive ? 45 : 0)`。
- `getPaceSecPerMile`（L477–479）：第三参从 `wallPenalty = false` 改为数值 `extraPenaltySec = 0`，返回 `base + offset + extraPenaltySec`；调用点只有 `RaceScreen` 与 `getProjectedFinishSec`，一并更新。
- `getProjectedFinishSec`（L481–491）：从 `state.stepIndex` 开始遍历剩余 `MILE_MILESTONES`，维护 `localStamina`：
  - 每段用 `getLateFadeSec` 算 fade，`pace = getPaceSecPerMile(...)`，累加 `round(pace * segmentMiles)`；
  - 每段按当前 effort 扣 `staminaDrainPerMile * segmentMiles`（`toMile >= 20 && localStamina < 35` 时 ×1.35，clamp 0..max）；
  - 不模拟事件、拾取、Bonk、performance；
  - 已完赛/DNF 仍直接返回 `elapsedTimeSec`。
- `getProjectedDeltaSec` 不变，自动跟随新投影。

### 3. UI

`client/src/components/RaceScreen.tsx` L278：effort 按钮显示当前体力下的真实段速：

```ts
shortPace(
  getPaceSecPerMile(
    state.archetype,
    effort.id,
    getLateFadeSec(state.currentMile, nextMile, state.stamina),
  ),
)
```

`nextMile` 已存在于 L102，不需要新增变量。SetupScreen/ResultScreen/分享卡不手改，数值自动跟随。

### 4. 测试

`client/src/engine/simulator.test.ts`：

- 新增 `late-race fade` 测试：
  - `mid <= 13.1` 返回 0；`next <= current` 返回 0；
  - 同一 mid-mile 下 stamina 越低 fade 越大；
  - 同一 stamina 下 mid-mile 越大 fade 越大；
  - 结果始终在 0–60 秒/英里；
  - `planSegment` 在 18→20、stamina=20 时 `wallActive=true`、drain ×1.35，且配速含 fade、不含旧 +45。
- 新增“真实区间”回归：四个 archetype 固定 steady（可用 `planSegment` 逐段累加、不模拟事件）总时间落在：
  - Carbon 2:59–3:12；Zone2 3:12–3:25；Hybrid 3:29–3:42；Barefoot 3:55–4:10；且严格递增。
- 更新 golden 测试：`version` 断言 1→2，测试名去掉 “pre-refactor”。

### 5. golden fixture 重生成

当前目录不是 git 仓库，先备份：

1. 将 `client/src/engine/__fixtures__/golden.json` 复制到临时目录。
2. 写一次性脚本（临时目录，跑完删除），复用 `GOLDEN_SEEDS` / `archetypeForIndex` / `runGoldenScenario`，输出：
   - `version: 2`
   - `generatedFrom: "realistic pace calibration v2"`
   - 其余 `seeds` / `archetypeIds` / `effortPolicy` / `choicePolicy` / `runs` 结构不变；
   - `JSON.stringify(data, null, 2)` 写入 fixture。
   运行方式优先 `npx vite-node <script>`（能解析 `events.json`），失败再用 `npx tsx`。
3. 跨版本不变量核对（读备份旧 fixture vs 新结果）：
   - 必须完全一致：`eventId` 序列、`usedEventIds`、`portaPottyCount`、`adReviveUsed`、`logCount`；
   - 允许变化：`elapsed`、`lastLog`（含时间/配速文案）、`status`（可能从 BQ_QUALIFIED 变 FINISHED）、`epitaph`（BQ 与 FINISHED 使用不同池）。
   - 若事件序列变化，说明改到了 RNG/选择逻辑，必须停下排查。
4. 连跑两次生成，文件 hash 必须一致，证明确定性。
5. 运行 `npx vitest run src/engine/simulator.test.ts`。

### 6. 平衡验证

临时脚本（不提交）跑 50 seeds × 4 archetype × 3 策略（Perfect / Average / Chaos；事件选择分别取最优 / 第一项 / 最后一项，effort 按体力切换）。输出：

- 完赛率、DNF 率、BQ 率（统一 3:00 与各自 natural goal）；
- 中位完赛时间、中位平均配速；
- BONK、Code Brown、撞墙触发率。

最终实测（50 seeds，Classic 与 3D Perfect 均跑过）：

- 中位完赛时间严格排序：Carbon < Zone2 < Hybrid < Barefoot；
- 3D Perfect：Carbon 3:00 BQ 22/50（44%，中位 3:00:31）；Zone2 3:30 50/50；Hybrid 4:00 50/50；Barefoot 4:00 14/50（28%，4:30 为稳妥目标）；
- Classic Perfect（无 3D 拾取）：Carbon 中位 3:12:47、Zone2 3:28:42、Hybrid 3:46:27、Barefoot 4:13:11，无人 BQ 3:00；
- 统一 3:00 目标：只有 Carbon 有实际 BQ 率，其余人设 ≤5%；
- DNF 率：3D Perfect 0–22%，3D Average 约 84%（Average 的 1 hit/段 + 50% 拾取在现有体力模型下偏惩罚，属于后续体力参数校准项，本次不改）；
- 最终采用：Carbon base 400、fade 系数 5（412/6 会使 Carbon BQ 率归零）。

### 7. 文档同步

- `SPEC.md` §4.2（L315–363）：effort offsets 改 +45/0/−20；删除固定 +45 撞墙，写连续 fade 公式；保留 wallActive 的 1.35× drain 说明。
- `SPEC_V2.md` L556：`getPaceSecPerMile` 第三参改为 `extraPenaltySec`，`getProjectedFinishSec` 改为逐段递推。
- `SPEC_V2.md` L918：撞墙句改为“渐进 fade，最高 +60s/mile”。
- `SPEC_V2.md` §7.4（L938–945）：原“4 人设 BQ 率差异 ≤ ±15pp”改为：
  - 统一 3:00 目标只验证排序与非 Carbon ≤5%；
  - 按各自 natural goal 验证 Perfect/Average/Chaos 的 BQ 率带；
  - 保留 DNF 率带。
- `SPEC_V2.md` L965：golden 改 v2，并补充 trace 不变量验收。

## 验证

```powershell
npm run typecheck
npm test --workspace client
npm run build
```

- 分享卡/DNF/完赛状态由 `elapsedTimeSec` 自动派生；`ResultScreen` 的 avg pace = elapsed/currentMile，会体现 fade。
- 服务端 `finish_time_sec >= 7000` 安全：最快 Carbon send_it 约 2:46 + fade，远高于 7000s。
- 3D `layout.ts` 用 `plan.paceSecPerMile` 算段时长/滚动速度，慢人设会变慢但已有 9s/0.85 clamp；跑 `layout.test.ts`，并做一次 3D 冒烟确认不卡死。
- 启动 dev server 检查 Setup 卡片显示 6:40 / 7:20 / 8:00 / 9:00；Classic Race 页 effort 配速显示 8:05 / 7:20 / 7:00（已用浏览器冒烟验证）。

## 不做

- 不改分享卡 `MOVING TIME` 标签/停表口径。
- 不改 BQ 目标档位文案（UI 已注明 satirical）。
- 不做按 archetype 自动选目标。
- 不改 3D 画面、事件池、体力/GI 数值、RNG。
