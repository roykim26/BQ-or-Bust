\# BQ or Bust — 验收标准与上线前自查清单 (ACCEPTANCE.md)



> \*\*给 AI Coding Agent 的自查指令：\*\*  

> 请逐项检查当前代码库是否满足以下所有验收标准。对于可自动化验证的项目（编译、类型检查、事件库覆盖率、确定性引擎、API 接口、Docker 构建等），请\*\*实际运行命令或编写临时验证脚本进行测试\*\*；对于代码实现细节（Canvas 换行、移动端布局、SEO/广告合规路由等），请逐文件核查源码。  

> \*\*发现任何不满足项，请直接修复代码并重新验证，直到全部 `\[PASS]`，最后输出一份完整的自查报告。\*\*



\---



\## 1. 编译、类型安全与工程规范

\- \[ ] \*\*前端 TypeScript 检查通过\*\*：在 `client/` 下执行 `npx tsc --noEmit` 零报错。

\- \[ ] \*\*后端 TypeScript 检查通过\*\*：在 `server/` 下执行 `npx tsc --noEmit` 零报错。

\- \[ ] \*\*生产构建成功\*\*：执行 `npm run build`（前后端构建）完整通过，无致命 Warning 或缺失依赖。

\- \[ ] \*\*无硬编码敏感信息或占位垃圾\*\*：代码库中无未处理的 `TODO`、`FIXME`、中文调试日志或硬编码的 `localhost` API 域名（前端请求应使用相对路径 `/api/...` 或环境变量）。



\---



\## 2. 核心模拟引擎与确定性验证 (`client/src/engine/`)

请运行单元测试或编写 Node 验证脚本确认以下逻辑 100% 成立：

\- \[ ] \*\*Seed 绝对确定性\*\*：使用相同 `seed`（如 `"test-seed-2026"`）、相同人设和完全相同的选择序列跑两次模拟，最终的 `elapsedTimeSec`、每段经历的事件 ID、`garminStatus` 和 `status` 必须 \*\*100% 完全一致\*\*。

\- \[ ] \*\*13 个检查点全覆盖\*\*：里程严格按 `\[2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2]` 推进，不跳过、不越界。

\- \[ ] \*\*Code Brown（肠胃危机）触发边界\*\*：当 `giDistress >= 100` 时正确触发厕所停靠（`+180s`、重置 `giDistress = 30`、`portaPottyCount + 1`）；累计触发 3 次正确判定为 `DNF`。

\- \[ ] \*\*Bonk \& 激励视频复活边界\*\*：

&#x20; - 第一次 `stamina <= 0` 时，若 `!adReviveUsed`，状态正确切换为 `BONK\_RESCUE` 弹窗，而不是直接结束。

&#x20; - 点击看广告复活后，`stamina` 恢复至 `32`，`adReviveUsed` 置为 `true`，可继续比赛。

&#x20; - 同一局内\*\*第二次\*\* `stamina <= 0` 时，不再允许复活，直接判定为 `DNF`。

\- \[ ] \*\*Garmin 嘲讽机制\*\*：当 `status === 'BQ\_QUALIFIED'` 时，结果页概率出现 `UNPRODUCTIVE` 徽章且不报错。



\### 2.1 SPEC\_V2 Phase 0：引擎 seam 与确定性基线（2026-11-27）

\- \[ ] \*\*Classic golden 回归\*\*：改造前用 20 个 seed 生成 `client/src/engine/__fixtures__/golden.json`；改造后 Classic `advanceSegment` 每段的 `currentMile`、`elapsedTimeSec`、`stamina`、`giDistress`、`hype`、`stepIndex`、`status`、`currentEvent`、`usedEventIds`、日志数与末条日志必须与 fixture 完全一致。

\- \[ ] \*\*段计划/段结算拆分\*\*：`planSegment` / `beginSegment` / `completeActiveSegment` / `advanceSegment` 存在；`advanceSegment` 不读取 `activePlan`，`performance = null` 路径与改造前数值、日志、RNG 顺序一致。

\- \[ ] \*\*Performance 增量\*\*：`computePerformanceDelta` 满足：零命中 `-4s`；4 次硬命中 `+8s / -24 STA`；1 水 + 1 胶 `+10 STA / +4 GI`；摆拍 `+8 HYPE`；水坑命中不计体力；拾取与命中上限正确。

\- \[ ] \*\*预防性 Porta\*\*：GI ≥ 75 进入厕所时 `+60s`、GI −55、`portaPottyCount + 1`；第 3 次正确 DNF，墓志铭包含 `Porta-Potty`。

\- \[ ] \*\*原有危险规则不变\*\*：Code Brown 仍为 `+180s`、GI 重置 30、计数 +1、3 次 DNF；第一次 BONK 进入 `BONK_RESCUE`，复活 32 体力，第二次 DNF。

\- \[ ] \*\*事件序列不受 performance 干扰\*\*：同 seed + 同 choices，`advanceSegment`（null）与 `beginSegment + completeActiveSegment(全零 performance)` 的事件 ID 序列一致。

\- \[ ] \*\*测试命令\*\*：`npm test --workspace client` 全绿；`npm run typecheck` 零报错；`npm run build` 成功。

\- \[ ] \*\*Phase 0 边界\*\*：本阶段不接入 3D、不安装 three、不改 `server/`、不改 `events.json`；Classic 文本版线上行为零变化。



\---



\## 3. 事件库内容与防卡死审计 (`client/src/data/events.json`)

请编写校验脚本遍历 `events.json`，确保游戏运行过程中绝不会因为“抽不到事件”而崩溃：

\- \[ ] \*\*数量达标\*\*：有效事件总数 `>= 60` 条，且全部为地道英文跑圈文案（无乱码、无中文字符残留）。

\- \[ ] \*\*全里程段覆盖无死角（关键！）\*\*：针对 13 个里程检查点中的\*\*每一个里程点\*\*（特别是首段 `Mile 2` 和末段 `Mile 25.2 \~ 26.2`），满足 `minMile <= mile <= maxMile` 的可用事件数量均 `>= 5` 条，确保单局不会耗尽事件池。

\- \[ ] \*\*数据结构合法\*\*：每条事件至少包含 `2` 个 `choices`，每个 choice 均包含非空 `label`、`outcomeText` 和合法数值 `effects`。

\- \[ ] \*\*防重复抽取\*\*：单局游戏内已触发的事件 ID 会记录在 `usedEventIds` 中，不会在同一局里连续抽到一模一样的事件。



\---



\## 4. 移动端 UI/UX 与 Canvas 海报生成器验收

\- \[ ] \*\*375px 窄屏零溢出\*\*：核查 `SetupScreen`、`RaceScreen`、`ResultScreen` 及弹窗样式，确保根容器使用 `max-w-md mx-auto` 且无固定超宽元素导致手机端出现横向滚动条（`overflow-x` 安全）。

\- \[ ] \*\*URL `?seed=` 参数自动解析\*\*：打开 `/?seed=abc12345` 时，`SetupScreen` 自动进入挑战模式并锁定/预填该 Seed，界面有明显提示（如 \*"Challenging Seed: abc12345"\*）。

\- \[ ] \*\*Canvas 战绩海报生成器 (`shareCard.ts`) 专项检查\*\*：

&#x20; - 输出画布尺寸严格为 `1080 x 1350`。

&#x20; - \*\*文本自动换行防溢出（重点核查）\*\*：确认 `epitaph`（墓志铭）和长昵称（20 个大写字母 `WWWWWWWWWWWWWWWWWWWW`）在 Canvas 中有\*\*自动换行（word-wrap）或截断逻辑\*\*，绝不会画出画布左右边界或与下方文字重叠。

&#x20; - \*\*假 GPS 路线绘制\*\*：根据 `seed` 生成的路线坐标被严格约束在指定绘图矩形框内，不会飞出边界；DNF 状态会在终点处绘制明显的红色标记。

&#x20; - \*\*异步字体与导出\*\*：导出 PNG 使用 `canvas.toDataURL('image/png')` 或 `toBlob()`，下载按钮触发正常文件名（如 `bq-or-bust-26.2mi.png`）。



\---



\## 5. 后端 API、SQLite 与防刷安全检查 (`server/`)

请在本地启动后端服务（或测试脚本）实际请求以下所有接口并验证返回：

\- \[ ] \*\*健康检查\*\*：`GET /api/health` 返回 `200 { ok: true }`。

\- \[ ] \*\*每日赛道接口\*\*：`GET /api/daily` 返回正确的当天 UTC 日期（`YYYY-MM-DD`）、确定性每日种子 `daily-YYYY-MM-DD`、天气文案及排行榜数组（按完赛距离降序、耗时升序排列，最多 20 条）。

\- \[ ] \*\*战绩提交校验 (`POST /api/runs`)\*\*：

&#x20; - 正常数据提交成功，返回 `id`（8位 nanoid）、`sharePath` (`/r/:id`) 和排名。

&#x20; - \*\*XSS 过滤\*\*：提交昵称 `<script>alert(1)</script>` 时，后端进行了转义或清洗，且前端渲染及 OG 标签注入时不会执行脚本。

&#x20; - \*\*防作弊拦截\*\*：提交 `distance\_miles: 26.2, finish\_time\_sec: 500`（人类不可能的8分钟全马）时，后端返回 `400` 拒绝入库。

&#x20; - \*\*昵称长度限制\*\*：超过 20 字符的昵称被截断或拒绝。

\- \[ ] \*\*动态 OG 分享页 (`GET /r/:id`)\*\*：

&#x20; - 使用 `curl -s http://localhost:3000/r/<合法ID>` 检查返回的 HTML，`<head>` 中必须真实包含动态替换后的 `<meta property="og:title"`、`<meta property="og:description"` 和 `window.\_\_SHARED\_RUN\_\_`。

&#x20; - 访问不存在的 `/r/nonexistent` 不会导致服务器崩溃（能安全降级回正常首页）。

\- \[ ] \*\*AdSense 关键静态文件不被 SPA 吞掉（关键！）\*\*：

&#x20; - 确保当站点根目录后续放入 `ads.txt` 或 `robots.txt` 时，Fastify 静态托管逻辑能正确返回文件本身，而\*\*不会被 SPA 的 `\*` 通配符 Fallback 劫持并返回 `index.html`\*\*。



\---



\## 6. 广告抽象层与 AdSense 合规页面检查

\- \[ ] \*\*`AdService` 双模式切换正常\*\*：

&#x20; - `VITE\_AD\_MODE=mock` 时，复活按钮弹出 3 秒倒计时模拟弹窗并成功回调恢复体力；点击“再来一局”能正常走完 `showInterstitial()` 钩子不卡死。

&#x20; - `VITE\_AD\_MODE=adsense` 时，正确预留 `<ins class="adsbygoogle">` 与 `adBreak` 调用接口，且在 `window.adBreak` 未加载（如用户开了 AdBlocker）时有 `try/catch` 兜底，不会导致页面白屏报错。

\- \[ ] \*\*防布局偏移 (CLS)\*\*：`<AdSlot />` 组件外层有固定最小高度（如 `min-h-\[90px]` 或 `min-h-\[50px]`）。

\- \[ ] \*\*合规静态页面内容饱满\*\*：

&#x20; - 底部导航可正常点击跳转 `/glossary`、`/about`、`/privacy`、`/terms` 且刷新页面不报 404。

&#x20; - `/glossary` 页面包含至少 \*\*15 个\*\* 真实、有阅读价值的英文跑圈术语科普与配速对照表（满足 AdSense 内容审核需求）。

&#x20; - `/about` 页面包含非官方恶搞免责声明（与 Strava / Garmin / B.A.A. 无关联）。

&#x20; - `/privacy` 页面明确声明了 `localStorage` 与 Google AdSense Cookie 使用条款。



\---



\## 7. Docker 构建与部署配置检查 (`Dockerfile` / `docker-compose.yml` / `DEPLOY.md`)

\- \[ ] \*\*Docker 镜像可成功构建并启动\*\*：

&#x20; - 执行 `docker build -t bq-or-bust-test .` 成功（`better-sqlite3` 在 Alpine Linux 环境下原生编译无报错）。

&#x20; - 容器启动后，访问 `http://localhost:3000` 能正常打开前端页面且 API 请求全部通畅。

\- \[ ] \*\*SQLite 持久化路径正确\*\*：`docker-compose.yml` 将 `./data:/app/data` 挂载到容器内，且 `DB\_PATH` 环境变量指向 `/app/data/bqorbust.db`，重启容器后历史排行榜数据依然保留。

\- \[ ] \*\*端口绑定安全\*\*：`docker-compose.yml` 仅绑定 `127.0.0.1:3000:3000`（供 Nginx 反代），未直接把 3000 端口暴露到公网 `0.0.0.0`。

\- \[ ] \*\*`DEPLOY.md` 完整性\*\*：文档包含阿里云安全组/防火墙放行 `80/443` 提醒、Nginx 反代与 Cloudflare Origin SSL 配置、Cloudflare `/assets/\*` 缓存规则和 `/api/runs` 限流规则。

