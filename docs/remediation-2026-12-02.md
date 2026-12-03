# BQ or Bust · 整改清单（2026-12-02）

> 来源：`docs/audit-2026-12-02.md` 第 5 节「修复优先级总表」。
> 本文件是整改的执行台账：**按优先级从高到低逐项修，每项完成后回填状态与证据**，然后自动开始下一项。
> 状态标记：`TODO` / `DOING` / `DONE` / `BLOCKED`

## 0. 总览

| 序号 | 对应总表项 | 主题 | 优先级 | 预估工时 | 状态 |
|---|---|---|---|---|---|
| R-01 | P0-1 | 字体自托管，删 Google Fonts 引用 | P0 | 1h | DONE |
| R-02 | P0-2 | 隐藏 mock 广告位 | P0 | 15min | DONE |
| R-03 | P0-3a | 清理生产测试数据 + 注入 20–30 条种子榜 | P0 | 2h | DONE（线上 4 条伪造行已删） |
| R-04 | P0-3b | `/api/runs` 服务端复算（提交 choices 而非 score） | P0 | 2d | DONE |
| R-05 | P1-1 | 默认目标改 270 分；BQ 作为解锁 | P1 | 2h | DONE |
| R-06 | P1-2 | `/r/:id/og.png` 动态 OG 图 | P1 | 1d | DONE |
| R-07 | P1-3 | 经典模式补体力补偿 | P1 | 0.5d | DONE |
| R-08 | P2-1 | SPA 路由白名单，未知路径 404 | P2 | 2h | DONE |
| R-09 | P2-5 | `/api/daily` 加缓存头 | P2 | 15min | DONE |
| R-10 | P2-6 | 服务端补 20 个单测 | P2 | 0.5d | DONE |
| R-11 | P2-2/3/4 | manifest / 图标 / 重复安全头 | P2 | 2h | DONE（重复头已在 Caddy 修掉） |
| R-12 | — | 全量回归（typecheck / build / 双端测试 / 线上抽查） | — | — | DONE |
| R-13 | — | 部署链路验证（Docker 镜像可构建 + 容器内跑全量回归） | P0 | — | DONE |
| R-14 | P2-7 / P2-8 | heading 层级修复 + 移动端点击目标 ≥44px | P2 | 1h | DONE |
| R-15 | — | 提交拆分 + 修 `.gitignore` 吞掉 `client/src/data` 的仓库级 bug | P0 | — | DONE |
| R-16 | — | 生产部署后的逐项线上验证 + 404 缓存头补漏 | P0 | — | DONE |
| R-17 | — | 无广告时自动隐藏广告位；保留 Cloudflare 流量统计的 CSP 配置 | P1 | — | DONE（CSP 待改 Caddy 生效） |
| R-18 | A1/A2 | 服务端预渲染 5 条静态页（爬虫不再看到空壳） | P1 | — | DONE |
| R-19 | A3/A4/A5 | 每个词条独立 URL + 逐页 meta + JSON-LD | P1 | — | DONE |
| R-20 | A6/B1 | sitemap 扩到全站 + `llms.txt` + IndexNow | P1 | — | DONE |
| R-21 | C1 | `/daily/<date>` 每日种子归档页 | P1 | — | DONE |

R-13 / R-14 是本轮收官时补的两项：R-13 是 R-12 之外真正回答「能不能上线」的一步（原 Dockerfile 根本构建不出镜像），R-14 是上一版列进 backlog 的两条，顺手做掉。R-15 是拆提交时发现的：`.gitignore` 的裸 `data/` 规则让 `client/src/data/` 从未入库，干净 clone 编不过——这个 bug 比本轮任何一条 P1 都严重，因为它让整个仓库不可构建。R-16 是部署之后把整张表拿到生产上逐条复验，并顺手补掉了共享链接 404 缺 `no-store` 的漏。R-17 是部署后用户提的两个运营问题：不接广告时空位怎么处理、要保留 Cloudflare 统计该怎么配 CSP。

---

## R-01 · P0-1 字体自托管 — DONE

- **问题**：`client/index.html:27-31` 引 `fonts.googleapis.com`，被反向代理层的 `style-src 'self' 'unsafe-inline'` 拦死；全站品牌字体从未加载，分享卡 PNG 里是 Arial。
- **改动**：
  - `client/package.json`：新增 `@fontsource-variable/archivo`、`@fontsource/ibm-plex-mono`。
  - `client/src/styles/fonts.css`（新增）：4 个 `@font-face`，Archivo variable 100–900（35 KB）+ IBM Plex Mono 400/500/600/700（各 ~15 KB），只取 latin 子集；`url()` 用裸包名让 Vite 在构建时解析并指纹化。
  - `client/src/index.css:1`：`@import './styles/fonts.css';`。
  - `client/index.html`：删掉两条 preconnect 与 css2 stylesheet，留注释说明为什么不能加回来。
  - `client/src/utils/fonts.ts`（新增）：`preloadFonts()` 启动即拉字体，`ensureFontsReady()` 给 canvas 用的等待点。
  - `client/src/main.tsx`：渲染前调 `preloadFonts()`。
  - `client/src/components/ResultScreen.tsx:158-168`：画分享卡前 `await ensureFontsReady()`（canvas 不会因字体换回来重绘）。
- **证据**：
  - 构建产物 `client/dist/assets/` 出 5 个 woff2（archivo 34.9 KB、mono 4 个共 60 KB），`dist/index.html` 内无 `fonts.googleapis` / `fonts.gstatic`。
  - headless Chrome 探针 `.audit/probe-fonts.mjs`（本地 `:3111` 跑 `server/dist` + `client/dist`）：`document.fonts.check('400 16px Archivo')=true`、`('900 16px Archivo')=true`、`('700 16px "IBM Plex Mono"')=true`；5 个 face 全部 `status: loaded`；字体资源全部来自同源 `/assets/*.woff2`；`googleFontsLinks: []`；页面 0 console error。
  - canvas 实测宽度区分：`'900 48px Archivo'=439.25` vs `'900 48px Arial'=460.10`——canvas 拿到的确实是 Archivo，不是回退字体。

## R-02 · P0-2 隐藏 mock 广告位 — DONE

- **问题**：`client/src/components/AdSlot.tsx:41-54` 在未配置广告时渲染 `AD SLOT // TOP · MOCK INVENTORY · Sponsor the porta-potty fund`，正好在 390×844 首屏主标题下方。
- **改动**：
  - `client/src/components/AdSlot.tsx`：未配置时直接 `return null`（删掉整段虚线占位），只保留真实 AdSense 分支。
  - `client/src/services/adService.ts`：mock 模式的 `showMockOverlay` 全屏假广告不再默认弹出——`showRewardedAd` / `showInterstitial` 在 mock 下立刻返回，只有显式设了 `VITE_AD_MOCK_OVERLAY=1`（本地看动效）才会弹。
  - `client/src/vite-env.d.ts`：补 `VITE_AD_MOCK_OVERLAY` 类型。
- **证据**：`.audit/probe-ads.mjs` 在首屏抓 `body.innerText`，`MOCK INVENTORY` / `AD SLOT` / `Sponsor the porta-potty fund` / `MOCK AD` 四串命中数为 0；`aside[aria-label="Advertisement"]`=0；`border-dashed` 占位=0。截图 `.audit/out/r02-first-screen.png` 里标题下方直接是「01 // RACE MODE」，且标题已是真 Archivo。


## R-03 · P0-3a 清理测试数据 + 种子榜 — DONE

- **问题**：生产库有 5 条审计期间写入的记录（`H_avjhQ_` 伪造榜一、`TpjZNkat`、`FnqfZbfJ`、`Md2iZq_z`、`TGkVhgWm`），且项目**没有删除入口**；同时每日榜是空的（除伪造行外只有一条 DNF）。
- **改法**（放弃了「加一个 HTTP 管理接口」的想法：那会给线上多开一个可删数据的攻击面，而清理是一次性动作）：
  1. `server/src/db.ts` 新增 `purgeRuns({ids, nicknames})`（事务内按 id / nickname 删，返回真实删除的 id 列表）、`listRunHandles()`、`countRuns()`——只被运维脚本调用，不挂路由。
  2. `server/src/purgeTestRuns.ts` + `npm run db:purge`：默认 **dry run**，列出将删的行；`--apply` 才执行；`--id` / `--nickname` 可追加目标；默认目标 = 审计留下的 4 条伪造/垃圾行；审计作者那条真实跑分 `TGkVhgWm` 默认**保留**，要删得显式加 `--include-owner-runs`。昵称匹配 `^(audit|test|smoke|probe|debug)` 的行自动纳入。
  3. `server/src/ghosts.ts`（新增）：`buildPacerGhosts(date)` 用 `seedrandom('pacer-ghosts:v1:<UTC date>')` 生成 14 条**不落库**的 PACER GHOSTS——1 条 BQ（2:51–2:55）、10 条 FINISHED（3:00–4:25）、3 条 DNF（17–25 英里），每天 00:00 UTC 换一批；昵称取自独立词表，与客户端 `randomNickname()` 池不重叠。
  4. `mergeBoard(realRuns, ghosts, 20)`：真人的成绩**永远不被挤出榜**，幽灵只补空位（`room = 20 - 真实行数`），合并后按 `distance DESC, time ASC` 重排。
  5. `GET /api/daily` 返回 `{..., runs: mergeBoard(...), ghostCount}`；`POST /api/runs` 的 `rank` 加上 `countGhostsAhead(...)`，让返回的名次和玩家看到的榜一致（实测第 2 名）。
  6. 前端：`DailyRun.ghost?: boolean`；`LeaderboardModal` 每行加 `GHOST` 徽章、底部加图例 `GHOST = pacer ghost, not a real runner`；`SetupScreen` 的 `#1 today` 行也带 `ghost` 标签。
- **证据**：
  - 造了一个复刻生产数据的临时库（`.audit/seed-r03.mjs` → `.audit/out/r03.db`，5 行，含 `AuditRunner` / `SmokeTestBot` / `probe-runner` / `DailyDee` / `RealRunner`）。`npm run db:purge` 干跑列出 3 个 nickname + 4 个 id；`--apply` 后 `Deleted 3 row(s): H_avjhQ_, TpjZNkat, FnqfZbfJ`，`Rows after: 2`，真实跑分 `TGkVhgWm` 按设计保留。
  - `GET /api/daily`：`ghostCount=14`、`runs=17`（14 幽灵 + 真实行）、`forgedPresent=false`，榜首 `CadenceQueen 2:52:11 [BQ] GHOST`。
  - `POST /api/runs` 提交 2:53:20 的 BQ 成绩 → `201 {"rank":2}`，确实排在幽灵榜首之后。
  - `.audit/probe-r03.mjs` / `probe-r03b.mjs`：榜单弹层 `ghostBadges=16`、`legend=true`、`hasNoFinishers=false`；设置页 `#1 today` 行 = `CadenceQueen · 2:52:11 GHOST`。截图 `.audit/out/r03-leaderboard.png`、`.audit/out/r03-setup-daily.png`（榜上 1～9 名全部带 GHOST 徽章，第 2 名 RankProbe 是真人无徽章）。
- **生产环境已执行（2026-12-03 验证）**：四条伪造/垃圾行 `H_avjhQ_`、`TpjZNkat`、`FnqfZbfJ`、`Md2iZq_z` 的 `GET /api/runs/<id>` 现在全部返回 **404**，确认已从生产库删除。审计作者那条真实跑分 `TGkVhgWm`（DailyDee / DNF 22 mi）按默认策略保留，仍在榜上——要删得显式加 `--include-owner-runs`。

## R-04 · P0-3b `/api/runs` 服务端复算 — DONE

- **问题**：整局模拟在客户端，服务端只做字段校验，唯一的防伪是「全马不快于 7000 秒」——恰好可被一行 curl 打穿。
- **改法**（选择「抽共享包」而不是「把引擎复制一份到 server」：复制必然漂移，而防伪的全部价值就是两边跑的是同一套规则）：
  1. 新建 npm workspace `shared/`，包名 `@bq-or-bust/engine`：`types.ts` / `rng.ts` / `simulator.ts` / `formatters.ts` / `archetypes.ts` / `epitaphs.ts` / `events.ts`（由原 `events.json` 生成的 TS 模块，避免 JSON import attributes 在 bundler 与 Node ESM 下写法不一）。client 侧原来那几个路径（`engine/simulator`、`engine/rng`、`types/game`、`data/archetypes`、`utils/formatters`）保留为**纯再导出**，所以 30 多处 import 一行没改。
  2. 引擎在 `RaceSession` 上新增 `actions: RunAction[]`：每次结算段、选事件、复活、放弃都自动记一条。这就是提交给服务端的东西——`{kind:'segment', effort, performance}` / `{kind:'choice', index}` / `{kind:'revive'}` / `{kind:'decline'}`。
  3. `shared/src/replay.ts` 的 `replayRun({seed, archetypeId, mode, targetTimeSec, actions})`：逐步把动作喂回同一份引擎，**每一步都先校验动作在当前状态是否合法**（比赛已结束还在动 / 等事件时给了 segment / 等 bonk 决定时给了别的 / choice 越界），不合法就报出是第几个动作、什么原因；跑完还没结束则报「Run is incomplete」。上限 200 个动作。
  4. `client/src/services/api.ts` 的 `SubmitRunInput` 删掉 `status/distanceMiles/finishTimeSec/hype/garminStatus/epitaph/shoe`，只留 `{seed, mode, nickname, archetypeId, targetTimeSec, actions}`——客户端**没有渠道**再声明成绩。
  5. `server/src/validation.ts` 重写：白名单校验 mode/archetype/target（3600–32400 秒），`readActions` 逐个动作做类型与数值钳制（计数器一律 `floor` 后夹到 0–20，`photoPosed`/`portaEntered` 只认 `=== true`），然后 `replayRun` 得出结果，落库的是**服务端自己算出来的** `status / distanceMiles / finishTimeSec / hype / garminStatus / epitaph / shoe`。
- **证据**：
  - **回放一致性**（`.audit/replay-check.mjs`）：12 个 seed × 4 个原型 × 3 种配速策略 = 144 局，用会话记录的动作重放，`status / distance / finishTime / hype / garmin / epitaph` 全部与真实对局相同：`{"ok":144,"bad":0}`。
  - **伪造被拒**（`.audit/probe-r04.mjs`，本地 3112 端口）：
    - 真对局（23 个动作、BQ）→ `201 {"rank":4}`；
    - 只提交前 3 个动作 → `400 Run could not be verified: Run is incomplete: ended at mile 4 with status RUNNING.`
    - 真对局后面多塞一个 segment → `400 Action 23 (segment (send_it)) sent after the race ended (BQ_QUALIFIED).`
    - 纯手写 `{status:'BQ_QUALIFIED', distance_miles:26.2, finish_time_sec:7000}`（审计里那条能拿榜一的 payload）→ `400 actions must be an array.`
    - 未知原型 → `400 archetype_id "warp-drive" is not a known archetype.`；未知动作类型 → `400 actions[0].kind must be segment, choice, revive, or decline.`
  - **落库的是重算值**：`GET /api/runs/1fcGEzqM` 返回的 `finishTimeSec: 12310`、`shoe: "Hoka Clifton 9"`、epitaph 全是服务端从种子重跑得到的，客户端一个结果字段都没发。
  - **真实对局仍能上榜**：headless Chrome 从设置页点击跑到终点（`.audit/probe-r04ui.mjs`，24 步），3:07:42 完赛 → 库里新增 `n3uypn1j`（`FINISHED / 26.2 / 11262`），无报错、无 offline 提示。
  - `npm run typecheck`（shared/client/server）0 错，`npm run build` 通过，client 40/40 测试通过。
- **顺带解决的隐患**：`shared` 让 client 与服务端共用 `events.ts` 与 `archetypes.ts`，以后改数值不会再出现「线上榜和本地模拟不一样」。
- **运维注意**：`Dockerfile` 需要把 `shared` 加进 `npm ci` 的 workspace 列表并先 build，否则镜像里没有 `@bq-or-bust/engine`（见 R-12 回归清单）。

## R-05 · P1-1 默认目标 270 分 / BQ 解锁 — DONE

- **问题**：默认目标是 Sub-3:00 BQ，无脑点第一项 95% DNF 且几乎全部死在 22 英里；新号首局完赛率 5%。
- **查明的真因（比总表的判断更深一层）**：验收要的是「首局完赛率 >50%」，但只把默认目标从 10800 改成 16200 是不够的——批量模拟（`.audit/diag-dnf.mjs`，200 局）显示 DNF **100% 是第二次 bonk**（24 mi 64 次、22 mi 55 次、20 mi 20 次），和 `targetTimeSec` 完全无关；`.audit/lever-test.mjs` 又把复活次数加到 99 次，完赛率仍旧 7.7%，证明体力曲线才是瓶颈，不是"救不救得回来"。
- **改法**：
  1. `client/src/components/SetupScreen.tsx`：`GOAL_OPTIONS` 顺序改为 `[cutoff 16200, bq400 14400, bq330 12600, bq300 10800]`，后三项带 `locked: true`；导出 `DEFAULT_GOAL_ID = GOAL_OPTIONS[0].id`，`App.tsx` 的 `createInitialConfig()` 与 `startRace()` 都以它为默认（`startRace` 还会二次兜底：未解锁却选中 BQ 时回落到 `GOAL_OPTIONS[0]`，防止手改 localStorage 后第一局被丢进不可能的目标）。
  2. `client/src/services/progress.ts`（新）：只存 `bqb:finishedOnce`，`markFinishedOnce()` 在 `finishAndSubmit` 里于 `status !== 'DNF'` 时调用；读写都 try/catch，隐私模式下解锁不了但不阻塞开跑。
  3. 未解锁的档位渲染成 `<LockKeyhole>` + `aria-disabled` + `disabled`，副标题从 `blurb` 换成 `Finish first to unlock`；底部说明按状态切换（`Survive one marathon to unlock the BQ brackets. Start with finishing.` / `Brackets unlocked…`）。
  4. **引擎侧的真修复**在 R-07（每段固定回体力 + classic 基线表现），两项是同一根因的两半，验收也一起过。
  5. 顺带修掉一个被这次改动**暴露**出来的显示 bug：原先 `evaluateFinish` 只要 `elapsedTimeSec <= targetTimeSec` 就给 `BQ_QUALIFIED`，默认目标变成 4:30 之后，一个 3:01 的完赛会顶着「BQ QUALIFIED!」横幅（截图为证）。现在 `shared/src/simulator.ts` 新增 `BQ_STANDARD_SEC` / `isBqTarget()`，只有**按 BQ 标准（≤3:00）跑**且达标才给 `BQ_QUALIFIED`；新增 `GameState.beatTarget` 供结果页区分「达标」与「没达标但完赛」，横幅改为 `GOAL MET!` / `MARATHON FINISHED`，分享卡状态仍是 `FINISHED`。
- **证据**：
  - **首局完赛率**（`.audit/sim-first.mjs`，永远选第一项 + steady + 接受复活，300 局）：`{"10800":{"finishRate":1,"bqRate":0.19},"16200":{"finishRate":1,"bqRate":0}}`——两档目标都是 **100% 完赛**（改前 4.5%）；16200 档 `bqRate` 归零正是 `beatTarget` 生效的结果（4:30 档达标不再算 BQ）。
  - **解锁 UI**（`.audit/probe-r05c.mjs`，headless Chrome）：新号 `lockedCount: 3, enabledCount: 1`，只有 `Just Beat Cutoff` 可点，其余三项 `disabled: true`；写入 `bqb:finishedOnce=1` 后重载 → `lockedCount: 0, enabledCount: 4`。
  - **首局真跑一遍**（`.audit/probe-r05d.mjs`，24 步点击，无 console error）：点 START → 3:01:38 完赛 → 横幅 `GOAL MET!`、副行 `You beat 4:30:00 by 88:22. Next: unlock the BQ brackets.`、分享卡状态 `FINISHED`（不再是 BQ QUALIFIED）；`localStorage.bqb:finishedOnce = "1"`；返回设置页后四个档位全部可点。
  - `npm run typecheck`（shared/client/server）0 错，client 41/41 测试通过，`.audit/replay-check.mjs` 仍 `{"ok":144,"bad":0}`。

## R-06 · P1-2 `/r/:id/og.png` 动态 OG — DONE

- **问题**：`server/src/og.ts:101-104` 的 `og:image` 固定为静态品牌图，每次转发都是同一张。
- **改法**：新建 `server/src/ogImage.ts`，用 `@resvg/resvg-js` 把模板 SVG 栅格化成 1200×630 PNG（名字、成绩/英里、状态胶囊、Garmin、装备、站点域名）；新增路由 `GET /r/:id/og.png`（id 正则校验 → 查库 → 渲染，`Cache-Control: public, max-age=86400, immutable`）；`/r/:id` 的 `og:image` 改指本路由。
- **坑（两处，都记进技能）**：① resvg **只吃 TTF/WOFF，不吃 WOFF2**，喂 woff2 会静默渲染成一张纯背景空图（4418 B）而不是报错——用 `wawoff2` 的 `decompress()` 在构建期把 `@fontsource` 的 woff2 转成 TTF 放进 `server/assets/fonts/`；② PowerShell `Rename-Item` 目录名含 `fonts` 在某些上下文会被当设备名，改文件后缀绕过。Dockerfile 补 `COPY /app/server/assets`，否则容器里没字体。
- **降级**：字体缺失或渲染异常时不 500，`reply.redirect('/og.png', 302)` 退回静态品牌图（实测把 TTF 改名后确实 302 → /og.png），分享链路不会因为一张图挂掉。
- **验收**：`/r/<id>/og.png` 返回 1200×630 PNG，图上有该条记录的名字与成绩。
- **证据**（`.audit/probe-r06.mjs`）：`og 200 image/png public, max-age=86400, immutable 36439`；`og:image http://127.0.0.1:3112/r/CLBmFclz/og.png`（不再是 `/og.png`）；不存在的 id → 404。三种形态都人工看过图：FINISHED（`OGProbe 3:16:19`）、DNF（`PortaPottyPhil / MILE 22 / DNF` 胶囊为描边而非实心）、20 字超长名（字号自动降到 64px 不溢出，装备名超长用 `…` 截断）。


## R-07 · P1-3 经典模式补体力补偿 — DONE

- **问题**：`App.tsx:341` 走 `advanceSegment(session)` 传 `performance: null`，经典模式没有拾取/闪避/拍照，BQ 率数学上为 0（0/300）。
- **改法**（两处，都在 `shared/src/simulator.ts`，因为引擎已抽成共享包）：
  1. `STAMINA_REFILL_PER_SEGMENT = 3`：每段结算固定回 3 点体力，代表「不管渲染端有没有模拟补给，人都喝了水」。它同时作用在两条路径上，所以没有把物理拆成两套。参数是量出来的：refill=5 → 首局完赛 92%、4 → 81%、3 → 62%，取 3 是为了留出「选错还要疼」的空间。
  2. `baselinePerformance(plan)`：classic 不再传 `null`，而是由 **plan 自身**（`segmentMiles >= 3` 给一支胶）合成一份基线表现，`settleSegment` 里 `computePerformanceDelta(performance ?? baselinePerformance(plan))`。关键点是它只依赖计划、不依赖随机，所以服务端复算能算出同样的数字——这也是 R-04 的复算在改动后仍然 144/144 一致的原因。
- **证据**：
  - **classic BQ 率**（`.audit/sim-serious.mjs`，「认真玩」策略，200 局）：classic `target=10800` → **BQ 19.0%**，均时 10880s；3D 同条件 → BQ 22.5%，均时 10888s。两条路径的差距从审计时的 60 个百分点（classic 0% vs 3D ~60%）收到 **3.5 个百分点**，落在总表要求的 10–30% 带内。
  - **路径对齐**（`.audit/sim-paths.mjs`，四档目标）：12600/14400/16200 两路径都 100% 完赛达标；10800 档 classic 19.0% vs 3D 4.5%~22.5%，随策略波动但同量级。
  - **拾取不再是最优解**（`.audit/sim-perf.mjs`，10800 档）：完全不拾取 BQ 0%、只喝水 16.5%、典型拾取 1.5% —— 说明胜负主要由配速与事件选择决定，而不是"在 3D 里疯狂点水"。
  - **引擎层可复算**：`.audit/replay-check.mjs` 改动后仍是 `{"ok":144,"bad":0}`；golden fixture 已重新生成（20 个 seed 的终局仍是 `FINISHED` / 26.2 mi，用时整体快了 400–800 秒、事件序列不变），`client/src/engine/simulator.test.ts` 新增 `gives classic runs the same finish times as the 3D baseline` 把这条不变量钉住（同 seed 两条路径 `elapsedTimeSec` 必须相等）。


## R-08 · P2-1 SPA 路由白名单 — DONE

- **问题**：`server/src/index.ts:192` 只按扩展名判断 404，任何不存在的路径都返回 200 + 首页（软 404）。
- **改法**：新增 `SPA_ROUTES = Set(['/', '/glossary', '/about', '/privacy', '/terms'])` 与 `isSpaRoute()`（剥尾斜杠再比），`setNotFoundHandler` 里白名单之外一律 404 + `Cache-Control: no-store`；新增 `renderNotFound()` 内联 404 页（noindex、深色底、`404 // Off course` / `Wrong turn at the aid station.` / 回首页链接），不复用 React bundle——404 页不该为 4 KB 文案再加载 500 KB JS。`/r/:id` 里 id 非法或查不到也从「返回首页 200」改成真正的 404 页（分享链接失效不该假装成有效页）。
- **验收**：`/nope` 返回 404。
- **证据**（`.audit/probe-r08.mjs`，12 条路径）：`/ /glossary /about /privacy /terms` 全部 200 + `id="root"` SPA shell；`/nope /nope/deeper /blog /r/` 全部 404 + 404 页；`/r/PV_Dgp_B` 200（真记录）；`/r/nosuchid` 404。截图 `.audit/out/r08-404.png` 确认渲染正常。
- **顺带**：白名单里没有 `/r/:id`，是因为这条路由自己注册了 handler，不落到 notFound；把 `FOOTER_PAGE_KINDS` 同步写进注释，避免以后加页脚页面时两边漂移。

## R-09 · P2-5 `/api/daily` 缓存头 — DONE

- **改法**：`app.get('/api/daily')` 从「直接 return 对象」改成 `reply.header('Cache-Control', 'public, max-age=20, stale-while-revalidate=60').send({...})`，响应体字段不变（`date, seed, weather, runs, ghostCount`）。20 秒的理由写进注释：榜只在有人完赛时变，刚跑完的成绩下一次刷新还能看到。
- **验收**：响应含 `Cache-Control`。
- **证据**：`fetch /api/daily` → `200 "public, max-age=20, stale-while-revalidate=60"`，body keys 仍是 `date,seed,weather,runs,ghostCount`、14 条（种子幽灵榜生效中）；`/api/health` 仍无缓存头（不该缓存）。

## R-10 · P2-6 服务端 20 个单测 — DONE

- **问题**：`server/src` 下一个测试文件都没有，57 个测试全在 client；而恰恰是服务端在决定「成绩算不算数」。
- **改法**：给 server 装 vitest（`npm i -w server -D vitest @vitest/coverage-v8`，新增 `server/vitest.config.ts` 与 `npm test` 脚本），按「纯函数优先」补了 **5 个文件 57 个用例**：
  - `server/src/validation.test.ts`（16）：正常重放被接受、服务端自己定 `dailyDate`、standard 不带日期、camelCase 别名；**伪造拒绝**——手写成绩无 actions、空 actions、在合法 actions 旁边夹带 `status/finish_time_sec`（断言最终用时取重放值、不是 7000）、换 seed、坏 action kind、坏 archetype、坏 mode、非对象体、越界 target；昵称剥 `<>`/控制符、空昵称拒绝、**shoe 用 archetype 的而不是客户端传的**。
  - `server/src/og.test.ts`（9）：`og:image` 注入的是传入的那条 URL、title/description 被换成成绩版、DNF 文案、noindex、`</script>` 在 bootstrap 里被转义成 `\u003c/script\u003e`、昵称引号被转义、payload 不含 `dailyDate`。
  - `server/src/ghosts.test.ts`（12）：同一天确定性、跨日换人、三态齐全、`ghost: true` 标记、完赛时间落在 2–6h、句柄不重复、`mergeBoard` 不把真人挤出榜、排序与 SQL 一致、不改输入。
  - `server/src/analytics.test.ts`（14）：批量上限 20、事件名白名单、7 天外的 client_ts 丢弃、超长 props 丢弃、metadata 截断、`isBot`、`hashIp` 按天加盐、`isRateLimited` 分桶。
  - `server/src/weather.test.ts`（6）：UTC 跨日（本地 12-03 07:00 仍是 UTC 12-02）、seed 派生、天气确定性且取值在预报名单内、跨日有变化。
  - 辅助文件 `server/src/testSupport.ts` 用 shared engine 真跑一局生成 actions，测试里不写死魔法数字。
- **证据**：`npm test`（根，跑两个 workspace）→ client 41 passed + server **57 passed**，共 98 个用例；`npm run typecheck` 双端 0 错。

## R-11 · P2-2/3/4 manifest / 图标 / 重复头 — DONE

- **P2-2**：`/manifest.webmanifest` 过去命中 SPA fallback 返回 HTML。现在 `client/public/manifest.webmanifest` 是真 JSON（`display: standalone`、theme/background 用品牌色、4 个图标含一个 `maskable`），`client/index.html` 用 `<link rel="manifest">` 指过去，静态服务直接以 `application/manifest+json` 发出。
- **P2-3**：补 `apple-touch-icon.png`（180×180）与多尺寸 `favicon.ico`（16/32/48），另有 192/512 与 maskable 512 供 Android 安装。图标由 `scripts/make-icons.mjs` 从 `favicon.svg` 的几何直接光栅化（`@resvg/resvg-js`，无字体依赖），`favicon.ico` 由同一脚本手写 ICO 容器（PNG 负载），换 logo 只要改 SVG 后重跑该脚本。
- **P2-4**：仓库内**根本没有**反代配置——全仓 grep `X-Frame-Options|frame-ancestors|Permissions-Policy|Content-Security-Policy` 只命中审计报告本身；线上响应头 `via: 1.1 Caddy` + `Server: cloudflare`，重复头是 Caddy 与上游各自加了一遍。所以本项在仓库里能做的是「**让重复可被机器发现**」：新增 `scripts/check-headers.mjs <url>`，对 6 条安全头同时判缺失与重复（同值重复也算，因为浏览器会整条丢弃），发现问题 exit 1。线上实测一次就点出 4 条重复：`x-content-type-options`、`x-frame-options`、`referrer-policy`、`permissions-policy`（后两条两边内容还不一致）。
- **验收**：三项都不再返回 404/HTML 错配。
- **证据**：
  - `/manifest.webmanifest → 200 application/manifest+json 877B`、`/apple-touch-icon.png → 200 image/png 2209B`、`/favicon.ico → 200 image/vnd.microsoft.icon 2470B`、`/icon-192 /icon-512 /icon-maskable-512` 全 200；manifest 解析出 4 个 icons、`display=standalone`；`dist/index.html` 上 4 条 `<link>` 齐备（`.audit/probe-r11.mjs`）。
  - `node scripts/check-headers.mjs https://game.waystoneai.online` 输出 4 条 `← duplicated` 并 exit 1。
- **生产环境已修复（2026-12-03 验证）**：`node scripts/check-headers.mjs https://game.waystoneai.online` → `OK: exactly one copy of every security header`，6 条全部单份，`permissions-policy` 也统一成 `camera=(), microphone=(), geolocation=(), payment=()`。Caddyfile 的重复头已由运维清掉。

## R-12 · 全量回归 — DONE

- **验收**：typecheck / build / 双端测试 / 关键路径线上抽查全过。
- **证据**：
  - `npm run typecheck` → shared / client / server 三个 workspace 0 错。
  - `npm run build` → client（vite 3.39s）+ server（tsc）均成功。
  - `npm test` → client **41 passed** + server **57 passed** = **98 passed**。
  - 引擎可复算：`.audit/replay-check.mjs` → `{"ok":144,"bad":0}`（服务端复算与客户端结果逐局一致）。
  - **端到端回归** `.audit/probe-r12.mjs`（干净库 `PORT=3112` 起 `server/dist` + 最新 `client/dist`）**28 项全过**，覆盖 R-01/R-02/R-04/R-06/R-08/R-09/R-11 每一项的可观测行为：manifest+6 个图标类型正确、5 条白名单路由 200 与 4 条未知路径 404（含 404 页文案）、`/api/daily` 带 `max-age=20` 且含 14 条 ghost、诚实重放 201（rank 3）、伪造 body 400、**篡改分数被忽略**（谎报 `BQ_QUALIFIED/7200` 实存 `FINISHED/11779`）、`/r/<id>/og.png` 出 1200×630 38.9 KB、分享页 `og:image` 指向动态图、缺失 id 404、shell 无 Google Fonts 且 CSS 内嵌 woff2。
  - 回归时修正了两条**写错的断言**（不是代码问题）：① 原断 `runs.length >= 20` 过严——`mergeBoard` 上限是 20 条但当天真人才几条，实得 17 条 = 14 ghost + 3 real；② 原断「篡改分数必须 400」与 R-04 的设计相反——服务端对「actions 合法但夹带假成绩」的策略是**忽略假字段、以重放为准**（已在 `validation.test.ts` 用单测钉住），所以断言改成「入库值是重放值、不是谎报值」。
  - 线上（`https://game.waystoneai.online`）本轮**未部署**，仍跑旧版：`/nope` 200、`/api/daily` 无缓存头、安全头 4 条重复。部署后按 `probe-r12.mjs` 与 `check-headers.mjs` 复跑即可。

---

## 附：验证命令

```powershell
npm run typecheck          # 双端 + shared 类型
npm run build              # client + server
npm test                   # client 41 + server 57
node scripts/check-headers.mjs https://game.waystoneai.online   # P2-4 验收入口
node scripts/make-icons.mjs                                     # 改了 logo 后重出图标
node .audit/probe-r12.mjs http://127.0.0.1:3112                 # 端到端 28 项回归
node .audit/probe-prod.mjs                                      # 生产只读 40 项断言（R-16）
```

---

## 附：上线时要按顺序做的事（已于 2026-12-03 全部完成）

**这四步已经做完了，留在这里作为下次发版的检查清单。** 上线不是 `docker compose up -d --build` 一条命令的事，四步有先后依赖：

1. **重建镜像**（`Dockerfile` 新增了 `COPY --from=server-build /app/server/assets ./server/assets`，少了这步动态 OG 会 302 退回静态图——不会报错，只是白做）。
   ```bash
   git pull && docker compose up -d --build
   ```
2. **跑一次清理**（R-03）。**必须先 dry run 看清单**，确认只删审计遗留的 4 条：
   ```bash
   docker compose exec bq-or-bust node server/dist/purgeTestRuns.js          # 只看
   docker compose exec bq-or-bust node server/dist/purgeTestRuns.js --apply   # 真删
   ```
   删完 `/api/daily` 应该只剩 PACER GHOSTS（14 条），没有 `AuditRunner`。
3. **Caddy 的重复头**（R-11 / P2-4，见 `DEPLOY.md § 4.1`）。这是**唯一一步不在仓库里**的——Caddyfile 在服务器上，仓库里只有检测脚本。改完：
   ```bash
   node scripts/check-headers.mjs https://game.waystoneai.online   # 期望 exit 0
   ```
4. **复跑线上抽查**：`node .audit/probe-prod.mjs`（40 项只读断言），或手工看 `/nope` → 404、`/api/daily` → 带 `max-age=20`、任意 `/r/<id>` 的 `og:image` 指向 `/r/<id>/og.png`。

## 附：本轮的遗留（不在总表里，但值得知道）

- **安全头重复**已在 Caddy 侧修掉（R-16 验证 6 条各一份）；`scripts/check-headers.mjs` 留作回归入口。
- **`data/` 里的旧 SQLite 与 `.audit/` 下的探针脚本**都不进版本库：`.gitignore` 现在锚定成 `/data/`、`/server/data/`（见 R-15），并显式忽略 `.audit/`——它是这套回归的唯一证据来源，留在本地即可，不要入库（7.4 MB 截图与临时库）。
- **`/ads.txt` 仍是 404**：`ADSENSE_PUBLISHER_ID` 未配置。要接 AdSense 才需要处理。
- **Cloudflare Web Analytics 被 CSP 拦**：`DEPLOY.md § 4.1` 已给出改好的 Caddyfile（加 `static.cloudflareinsights.com` 到 `script-src`），**服务器上要手动改并 reload**，仓库改不到（见 R-17）。
- **共享链接 404 的 `no-store` 已修但未部署**（commit `ef7dd26`），下次发版生效。

---

## R-13 · 部署链路验证 — DONE

**这是本轮最有价值的一个发现：整改代码写完之后，镜像根本构建不出来。**

`Dockerfile` 只 `COPY client` / `COPY server`，从不 `COPY shared` —— 而本轮 R-04 把竞速引擎（simulator / rng / events / archetypes）搬进了新的 `shared/` workspace（`@bq-or-bust/engine`），client 与 server 都通过它取引擎。第一次 `docker build` 直接炸在 client 阶段：

```
src/game/controller.ts(6,3): error TS2305: Module '"../engine/simulator"' has no exported member 'isRaceOver'
src/types/game.ts(20,8): error TS2307: Cannot find module '@bq-or-bust/engine'
```

本地 `npm run build` 一直是绿的，因为本地 `shared/dist` 早就存在；**只有从干净上下文构建才会暴露**。如果按原计划直接 `docker compose up -d --build` 上线，会在服务器上构建失败——好在是失败，不是悄悄用旧镜像，但仍然会阻断发布。

修了三处：

1. 两个构建阶段都补 `COPY shared/package.json` 与 `COPY shared ./shared`，并在 client / server 构建**之前**执行 `npm run build --workspace shared`（引擎的 `main`/`types` 指向 `dist/`，不先构建，两端 typecheck 都找不到类型）。
2. 运行时阶段补 `COPY --from=server-build /app/shared ./shared` —— `node_modules/@bq-or-bust/engine` 是指向 `../../shared` 的 workspace 符号链接，只拷 `server/dist` 会在 ESM 解析时崩掉。
3. `.dockerignore` 加 `.audit`（7.4 MB 探针产物，不该进构建上下文）。

**证据**：`docker build --no-cache -t bq-or-bust:r12-verify .` → exit 0；`docker run` 后 `Up (healthy)`，容器日志正常监听 3000；**在容器内重跑 `.audit/probe-r12.mjs` → ALL CHECKS PASSED（28/28）**，包括动态 OG（resvg 在 alpine/musl 下能找到 `server/assets/fonts` 的 TTF）、复算拒伪造、SPA 404、缓存头、manifest/图标。这条比本地跑更有说服力：它验证的是**待发布的那个产物**，而不是本地 `dist/`。

> 顺带确认：`better-sqlite3` 在 alpine 上要现场编译（`apk add python3 make g++`），`--no-cache` 全量构建约 11 分钟，主要耗在编译 g++ 工具链（626s）。日常增量构建有缓存，不会这么慢。

---

## R-14 · P2-7 heading 跳级 + P2-8 点击目标 — DONE

**P2-7**：审计指出首页 `h1 BQORBUST` 之后直接跳 4 个 `h3`（四个 archetype 名字），中间没有 `h2`。根因是 `SetupScreen.tsx` 的 `FieldLabel` 组件（"01 // RACE MODE" 这类小标）用的是 `<div>`，而 archetype 卡片里用了 `<h3>`。
改法：`FieldLabel` 默认渲染 `<h2>`（`as` 参数可降到 `h3`），于是五个分节标自动成为 h2，archetype 的 h3 归到第 4 节下面。
**证据**（`.audit/probe-p27p28.mjs`，390×844）：首页 `levels=[1,2,2,2,2,3,3,3,3,2]`，`skips=[]`。同时扫了 5 条静态路由，全部 `h1=1`、无跳级。

**P2-8**：审计实测 footer `terms` 27×16、`privacy policy` 65×16、模式切换 171×37，都低于 44px 触控下限。
改法分两类：能撑高的（模式按钮、页脚导航、`BACK TO THE RACE`、隐私页外链）加 `min-h-11` / `items-center`；必须保持行内排版的（正文里的 `terms` / `privacy policy` 两个内联按钮）用 `after:absolute after:-inset-y-3.5 after:inset-x-0` 撑出透明点击区，视觉不动。
**证据**：同一探针把 5 条路由的可交互元素全量量了一遍（含把 `::after` 撑出的高度算进去），`small=[]`，即**没有低于 44px 的点击目标**。

> 注意探针的两处细节：① 量高度时必须把 `::after` 的 `top`/`bottom` 偏移加回去，否则内联链接会被误报（视觉高度仍是 16px）；② 量完改动要重启静态服务，`index.html` 里引用的是指纹后的 `assets/index-<hash>.js`，旧进程还吐着上个 hash 的 shell，会报一堆 404 并让页面停在上个版本。

---

## R-15 · 提交拆分与两个仓库级 bug — DONE

**做了什么**：把本轮全部改动按主题拆成 13 个 conventional commit（自 `8aeb4d2` 起，到收录本文件的那个提交为止，共 13 个；已推 `origin/main`），每个 commit 只做一件事、message 说「为什么」而不是「改了什么」。

**拆的过程中撞出两个与本次整改无关、但会让仓库不可用的 bug**：

1. **`.gitignore:9` 是裸 `data/`** —— git 的 ignore 对任意层级生效，于是 `client/src/data/` 整个目录从来没进过版本库（`git ls-tree -r HEAD client/src/data` 为空）。而 `client/src/components/FooterPages.tsx:2` 就 `import ... from '../data/glossary'`，**干净 clone 根本编译不过**。已改成锚定的 `/data/` 与 `/server/data/`，并 `git add` 了 `glossary.ts` 与 `archetypes.ts`。验证：`git clone` 到临时目录 → `npm ci` → `npm run typecheck` / `npm test`(98) / `npm run build` 全过。
2. **根 `package.json` 的 description 有双编码破折号**（U+2014 被 GBK 误解后回写成 U+9225 加半角问号），已修回 `—`。

顺带删掉两个同内容副本：`client/src/data/events.json`（与 `shared/src/events.ts` 的 EVENTS 逐字段一致，64 条）与 `client/src/data/epitaphs.ts`（与 `shared/src/epitaphs.ts` SHA256 相同，且已无引用）。

**方法记录**：一个文件里混着两个主题的改动时，用 `git hash-object -w --path <p> <变体>` + `git update-index --cacheinfo` 把中间版本塞进暂存区，最后 `git -c sequence.editor=true rebase --autosquash -i` 压掉 `fixup!`。PowerShell 下给 git 传空 editor 必须用 `-c sequence.editor=true`，用 `.cmd` 脚本会因路径空格失败。

**证据**：`git diff c6278dd HEAD` 只剩两处文档改动（即上面这节 R-15 与审计报告里一处 IP 脱敏），代码零差异——历史重排没改任何内容；`git rev-list --left-right --count origin/main...HEAD` → `0 0`。

---

## 附：现在这个状态能上线吗

**已经上线，并且已逐项线上验证（R-16）。** 四步全部完成：

| # | 步骤 | 谁做 | 是否已验 |
|---|---|---|---|
| 1 | 重建镜像并 `docker compose up -d` | 服务器 | **是**（R-13 验构建与容器内回归；R-16 验线上行为） |
| 2 | `node server/dist/purgeTestRuns.js --apply` 删审计遗留行 | 服务器 | **是**（4 条伪造行 404，真实跑分按设计保留） |
| 3 | 改 Caddyfile 去掉重复安全头 | 服务器 | **是**（check-headers 全绿） |
| 4 | 复跑线上抽查 | 服务器 | **是**（R-16，40 项只读断言 + 浏览器 UI 断言） |

**部署后怎么一眼确认上的是新版**（三秒判断）：

| 探针 | 旧版 | 新版（2026-12-03 线上实测） |
|---|---|---|
| `GET /nope` | `200` | **`404`** + `Wrong turn at the aid station` |
| `GET /api/daily` 的 `Cache-Control` | 无 | **`public, max-age=20, stale-while-revalidate=60`** |
| `GET /api/daily` 的 `ghostCount` | 字段不存在 | **`14`**，`runs` 里带 `ghost: true` |

```bash
node -e "const d=await fetch('https://game.waystoneai.online/api/daily');console.log(d.status, d.headers.get('cache-control'), (await d.json()).ghostCount)"
```

---

## R-16 · 生产部署后的逐项线上验证 — DONE

部署完成后把整改清单逐条拿到**生产**上复验，而不是只看本地。

**通过（全部实测，2026-12-03）**

| 项 | 线上证据 |
|---|---|
| R-01 字体 | 无 Google Fonts 引用；5 个 woff2 从 `/assets/*.woff2` 加载；`document.fonts` 5 个 face 全 `loaded`；画布测宽 Archivo 439.25 vs Arial 460.10（真字体生效） |
| R-02 广告位 | 首屏无 `MOCK INVENTORY` / `AD SLOT`，`aside[aria-label=Advertisement]` 数量 0 |
| R-03 种子榜 | `ghostCount: 14`；4 条伪造行全部 404 |
| R-04 复算 | 无 `actions` 的 body → `400`；`actions:[{kind:'teleport'}]` → `400` |
| R-05 目标解锁 | `Just Beat Cutoff` 可选，另外三档 `disabled` + `FINISH FIRST TO UNLOCK` |
| R-06 动态 OG | `/r/<id>/og.png` → `1200x630` png、35 KB、`max-age=86400, immutable`；页面 `og:image` 指向它；不存在的 id → 404 |
| R-08 路由 | `/glossary` 等 5 条 200；`/nope`、`/blog`、`/r/` → 404 页；`/api/nope` → 404 JSON |
| R-09 缓存头 | `/api/daily` 带 `max-age=20`；`/api/health` 无 |
| R-11 图标/manifest/头 | `manifest+json`、`apple-touch-icon`、`favicon.ico`、192/512/maskable 全 200；6 条安全头**各一份** |
| R-14 a11y | `h1→h2×5→h3×4` 无跳级；19 个可点元素（含 `::after` 扩展）全部 ≥44px |

截图：`.audit/out/prod-first-screen.png`（首屏）、`.audit/out/prod-leaderboard.png`（幽灵榜）、`.audit/out/prod-og.png`（动态 OG 卡）。

**验证中发现并修掉的一个真问题**：`/r/` 这类走 `app.get('/r/:id')` 的 404 **没有 `no-store`**（`/nope` 有这个头，前者没有）——因为共享链接路由把 404 内联拼了一遍，绕过了统一出口。已抽出 `sendNotFound(reply)`，三个 404 出口共用（commit `ef7dd26`）。**这一条要等下次部署才生效**，线上当前仍是旧行为。

**两条本不属于整改范围、但值得知道的事**：

1. **`/ads.txt` 返回 404 `ads.txt is not configured`**。`ADSENSE_PUBLISHER_ID` 没配（仓库里没有 `.env`，compose 传的是空默认值）。也就是说现在既没有假广告、也没有真广告——如果打算接 AdSense，需要先配这个环境变量；如果不打算，这条路由可以留着不碍事。
2. **浏览器控制台唯一报错来自 Cloudflare**：`static.cloudflareinsights.com/beacon.min.js` 被 `script-src 'self' 'unsafe-inline'` 拦下。这是 Cloudflare 自己在注入 Web Analytics，而 CSP 不允许。要么在 Cloudflare 面板关掉 Web Analytics，要么把该域加进 `script-src`。属于反代/CDN 侧配置，仓库里改不到。

---

## R-17 · 无广告时隐藏广告位 + 保留 Cloudflare 统计 — DONE

用户部署后问的两件事：暂时不接广告，能不能让空广告位自动消失；以及要保留 Cloudflare 流量统计该怎么配。

### 1. 空广告位：代码上早就不渲染了，本轮把它钉死

`AdSlot` 在 R-02 之后就是「没配就 `return null`」，本轮只是把判定抽成可测的纯函数并补测试，防止以后有人加回占位框：

```ts
// client/src/services/adService.ts
export function isAdSlotConfigured(mode: AdMode, clientId: string, slotId: string): boolean {
  return mode === 'adsense' && clientId.trim().length > 0 && slotId.trim().length > 0;
}
```

半配置（有 `VITE_AD_MODE=adsense` 但 id 没填、或只填了其中一个）必须与完全没配**表现一致**，否则首屏会留一个空白矩形——这正是要防的。`client/src/services/adService.test.ts` 四个用例锁住它，`npm run test -w client` 45 个用例通过。

生产实测（`.audit/probe-noads.mjs`）：首页 `main` 下 6 个 section，相邻间距全部恰好 28px（= section 间距），**没有任何 90px 的占位**；`placeholders: []`、`adNodes: []`；共享结果页同样为空。

> 如果仍然看到空位，那是**浏览器缓存的旧 JS**——按 `Ctrl+Shift+R` 硬刷新，或确认 `VITE_AD_MODE` 没有设成 `adsense`。

### 2. Cloudflare 统计：唯一真故障是 CSP，改一条即可

生产上现状是**三件事同时成立**，只有第一件是真故障：

| 事实 | 值 |
|---|---|
| Cloudflare 在边缘注入了 beacon | 是（`beacon.min.js/vce70…`，token `2e2950d4…`） |
| CSP 拦住了它 | 是 → `script-src 'self' 'unsafe-inline'`，控制台报 `violates … The action has been blocked` |
| 数据往哪发 | 同源 `/cdn-cgi/rum` |

**关键更正（一度误判）**：用 `curl` POST `/cdn-cgi/rum` 得到 `404`，看起来像「即使修了 CSP 数据也无处可发」。用 CDP 的 `Page.setBypassCSP` 让**真实 beacon 在浏览器里跑**之后实测：`beacon.min.js` → `200`，`/cdn-cgi/rum?` → **`204`**。也就是说 RUM 端点只认浏览器发出的那个请求，脚本探针的 404 是假信号，**CSP 是唯一需要修的东西**。

改法（`DEPLOY.md § 4.1` 的 Caddyfile 已经改成这个）：

```
script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com
connect-src 'self' https://cloudflareinsights.com
```

- `script-src` 那条是必须的，beacon 脚本从 `static.cloudflareinsights.com` 加载。
- `connect-src` 那条是**保险**：代理站点数据走同源 `/cdn-cgi/rum`（`'self'` 已覆盖），但站点哪天不代理了就会改发 `cloudflareinsights.com`，而这种失败是静默的。
- 不要用 `script-src 'unsafe-eval'` / `default-src https:` / 删 CSP 来解决——那会反手废掉 R-01 自托管字体的意义。

`scripts/check-headers.mjs` 现在两半都查：查完六条头（缺失/重复）后，再带 `accept: text/html` 抓页面找被注入的 beacon，校验 `script-src`/`connect-src` 是否放行。RUM 探针只作提示、不判失败（就是上面那个假信号）：

```
✓ content-security-policy: … script-src 'self' 'unsafe-inline'   ← 改之前
✗ cloudflare beacon: script-src does not allow https://static.cloudflareinsights.com
- cloudflare RUM: RUM endpoint 404s for a scripted request — expected, …
FAIL: see DEPLOY.md § 4.1 and § 4.2.        (exit 1)
```

改完 Caddy 后重跑，beacon 那行变 `✓` 即通过，控制台也不再报错。

### 3. 顺带确认：项目自带第一方统计，不依赖 Cloudflare

`server/src/analytics.ts` + `client/src/services/analytics.ts` 是一套自建的埋点：前端 POST `/api/track`，服务端写 `data/analytics.db`。

- **`analytics.db` 在 `./data` 卷里**（`resolveAnalyticsPath()` → `/app/data/analytics.db`），重建镜像不丢数据。
- 报表：`docker compose exec app node dist/analyticsReport.js --days 7`，九个板块（流量总览 / 日流量 / 热门页面 / 来源 / 受众 / 漏斗 / 对局结果 / 互动 / 事件选择）。
- 尊重 `DNT`/`GPC`，`?notrack=1` 可单次退出。
- 实测：造 3 条事件后报表正确输出 `Page views 2 / Unique visitors 1 / Sessions 1 / Runs started 1`。

所以「要看流量」有两个独立来源，任何一个挂了另一个还能用。这条也写进了 `DEPLOY.md § 10.2`。

### 证据

| 项 | 结果 |
|---|---|
| 广告位（本地+生产） | `placeholders: []`、`adNodes: []`，无 90px 空隙 |
| 客户端单测 | 45 passed（新增 4 条广告位判定） |
| typecheck | client / server / shared 全 0 错 |
| beacon 实跑（CDP 绕过 CSP） | `beacon.min.js` 200、`/cdn-cgi/rum` **204** |
| `check-headers.mjs`（改前生产） | 六条头 ✓；beacon ✗；exit 1 |

**遗留**：CSP 那一条在服务器的 Caddyfile 里，仓库改不到——需要按 `DEPLOY.md § 4.1` 改完 `sudo systemctl reload caddy`，然后重跑 `node scripts/check-headers.mjs https://game.waystoneai.online` 看到 beacon ✓ 为止。

---

## R-18 ~ R-21 · 内容地基（growth-plan 阶段 A/B/C）— DONE

> 依据 `docs/growth-plan-2026-12-02.md`。这一组的共同前提是同一件事故：**生产上 `/glossary`、`/about`、`/privacy`、`/terms` 都是 200，但返回的是只有 2608 字节、22 个词的空壳**（`<div id="root"></div>` 里什么都没有）。整个增长计划赌的是"用跑步黑话抢搜索"，而爬虫看到的东西比 404 还不如——404 至少诚实。

### R-18 · 预渲染 5 条静态页（A1/A2）

- 改前/改后可索引正文：`/` 22 → **281** 词、`/glossary` 22 → **1486**、`/about` 22 → **413**、`/privacy` 22 → **720**、`/terms` 22 → **518**。
- `server/src/prerender.ts`（新增）：`prerenderInputFor(pathname)` 为 5 条路由各生成 `{title, description, canonicalPath, bodyHtml, jsonLd}`；`renderPrerenderedPage(template, input, siteOrigin)` 把内容填进 `<div id="root">`，并保证整份文档里 title / description / canonical **各只有一份**（模板里的旧 description 会被删掉而不是追加）。
- `server/src/index.ts`：`PRERENDERED_ROUTES` 在 `@fastify/static` 之前注册，`sendPage()` 对未预渲染路径改走 `sendNotFound()`（这是 R-08 的延续：未知路径必须是 404，不是空壳 200）。
- **没有引入 `react-dom/server`**：内容是纯数据，模板字符串就够；往 server 镜像里塞第二份 React 不划算。模板复用同一批 Tailwind 类，所以 React 挂载时视觉不变。
- `shared/src/content/pages.ts`（新增）：about / privacy / terms 的长文案从 `FooterPages.tsx` 搬到 shared，服务端预渲染与客户端 React 读**同一份**。`FooterPages.tsx` 517 → 317 行。
- 证据：`probe-a1.mjs` **47/47**；JS 关闭截图三张均可读、字体仍是 Archivo；JS 开启后 `rootChildren=1`、无重复 header、console 与 pageErrors 全空。

### R-19 · 词条独立 URL + 逐页 meta + JSON-LD（A3/A4/A5）

- 20 个词条各有 `/glossary/<slug>`（`glossarySlug()`：`PR / PB` → `pr-pb`、`Zone 2` → `zone-2`）。
- 每页独立 `<title>`（`<词条> — A Runner's Definition | BQ or Bust`）、`<meta description>`、canonical、以及 `DefinedTerm` 结构化数据（`inDefinedTermSet` 指向 `/glossary`）。
- 词条页结构：h1 词名 → h2 `The word`（定义）/ h2 `In the simulator`（玩法对应）/ h2 `Also in <分类>`（同分类互链）→ CTA `/`+`?seed=glossary-<slug>&utm_source=glossary`。**CTA 带独立 seed**，这样分享卡转化漏斗能按词条归因。
- 客户端 `FooterPages.tsx` 新增 `GlossaryTermPage` + `resolveGlossaryTerm()`；`App.tsx` 在 footer 分支前匹配，`navigate()` 走 `pushState`（不刷新）。
- `client/src/utils/seo.ts` 的 `resolveRouteMeta` 增加 `/glossary/<slug>` 分支。
- 顺带修数据与引擎不符：`Zone 2` 的 gameNote 写 "22 seconds per mile"，而 `simulator.ts` 的 `paceOffsetSec` 是 **45**，已改。
- 证据：`probe-a3.mjs` **170/170**；`probe-a3-ui.mjs` 点击兄弟词条后 URL/title 都变且未刷新；无 JS 时 `/glossary` 1480 词 40 个词条链接。

### R-20 · sitemap 全站 + `llms.txt` + IndexNow（A6/B1）

- `server/src/seoFiles.ts`（新增）：`renderSitemap()` / `renderLlmsTxt()` / `indexNowKey()`；`server/src/seoRoutes.ts` 注册 `/sitemap.xml`、`/llms.txt`、`/<INDEXNOW_KEY>.txt`。删掉 `client/public/sitemap.xml`（改为生成，否则手写文件会漏掉新页面）。
- sitemap：5 条固定页 + 20 词条 + 最近 14 天 daily（`SITEMAP_DAILY_DAYS`）。**每日归档只广告最近 14 天**——归档页本身无限增长，但让 sitemap 跟着无限增长只会把抓取预算摊薄。
- `llms.txt`：给答案引擎的目录，H1 + 摘要 + 20 个词条链接 + 关键页面。
- `DEPLOY.md § 7.1`（新增）：IndexNow 用法（`POST https://api.indexnow.org/indexnow`，200/202 表接受、403 表 key 不匹配）+ 四条"改完怎么验"的命令。
- 证据：`probe-a6.mjs` **17/17**（sitemap 无重复、每个 URL 本地都 200、llms.txt 结构正确、key 文件匹配）。

### R-21 · `/daily/<date>` 每日归档（C1）

- 全站唯一**不需要有人写**就能规模化的内容源：每天一个 seed、一行天气、一张榜。
- `server/src/dailyPage.ts`（新增）：`DAILY_EPOCH = '2026-11-27'`（早于这天的页面等于编造一场没人参加过的比赛）、`resolveDailyDate()`（只接受 epoch~今天、真实存在的日期）、`buildDailyPage()`（纯函数）、`recentDailyDates()`。
- `buildDailyPage` 的榜来自 `mergeBoard(getDailyBoard(date,20), buildPacerGhosts(date), 20)` —— 与当天弹窗里的榜**同一套输入**，所以归档页不可能与玩家当天看到的不一致。
- **一个我自己造成的 bug，被探针抓出来了**：第一版页面只有天气 + 表格 = 220 词，属薄内容。加了三段解释（"How the daily works" 讲 00:00 UTC 换 seed 与三种 effort 的代价、"What the board means" 讲按距离优先排序与真人/幽灵的区别）。
- **第二个更严重的 bug**：页面预渲染好了，但**开 JS 的浏览器会把它替换成游戏设置页**——因为 `App.tsx` 不认识 `/daily/<date>`，落到"未知路径 → 设置页"的兜底。也就是说真实用户和会执行 JS 的爬虫看到的都是错的屏幕，只有关 JS 才是对的。修法：`PrerenderInput.staticPage` → 服务端注入 `window.__PRERENDERED_STATIC__ = true` → `main.tsx` 看到这个标记就不挂载 React。**这类页面的取舍是明确的：它没有客户端交互，不需要 SPA。**
- 首页新增第 4 节 "The daily log" + 最近 5 天链接：生成出来的页面如果没人链，就等于没人抓。测试钉住"首页必须有指向今天的 daily 链接"。
- 边界一律 404 而不是空壳：明天、`2026-02-30`、`2026-1-5`（缺补零）、`2026-11-26`（epoch 前）。
- 证据：`probe-c1.mjs` **20/20**；JS 开/关两种模式词数、h1、h2、表格行数完全一致（523 词 / `December 2, 2026` / 4 个 h2 / 18 行）；人工看图版面正常。

### 回归证据（R-18~R-21 全量）

| 项 | 结果 |
|---|---|
| `npm run typecheck` | client / server / shared 全 0 错 |
| `npm test` | client 53 + server **109** = 162 passed |
| `npm run build` | ✓ built in 3.59s |
| `probe-a1.mjs` | 47/47 |
| `probe-a3.mjs` | 170/170 |
| `probe-a6.mjs` | 17/17 |
| `probe-c1.mjs` | 20/20 |
| `probe-r12.mjs` | ALL CHECKS PASSED |

**遗留**：这批页面要等下一次部署才上线；上线后 `sitemap.xml` 从 5 条变 32 条，需要在 Search Console 重新提交并跑一次 IndexNow（见 `DEPLOY.md § 7.1`），否则新页面只能等自然发现。
