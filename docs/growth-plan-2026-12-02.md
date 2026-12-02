# BQ or Bust 免费流量作战计划（SEO + GEO）

> 目标：**不花一分钱**，把自然流量从 0 做到能验证产品价值的量级（北极星：**每周 200 次真实开局**）。
> 前提：先修完审查报告里的 P0（字体 / mock 广告 / 假榜），否则**引流等于漏水**。
> 日期：2026-12-02

---

## 0. 一句话战略

**不要跟"跑步游戏"这个词竞争，去抢"跑步黑话"这个词。**

`/glossary` 已经有 20 个词条、8364 字符的真内容——**这是全站唯一能被搜索引擎吃进去的东西**。而它现在藏在 footer 最底下一个 16px 的小链接里，且无 JS 时只输出 7 个单词。

所以战术是：**把词汇表拆成 20 个独立落地页，每页回答一个真实搜索意图，每页底部挂一个"90 秒玩一把"的入口。** 这是唯一一条"内容 → 产品"的低成本通路，其余渠道（Reddit/X/群）属于运营动作，不在本计划范围。

---

## 1. 现在为什么一个字都排不上

实测（无 JS 抓取，模拟 Bingbot / GPTBot）：

```
/glossary  status=200  bytes=2083  visibleWords=7   sample="BQ or Bust — Marathon Survival Simulator"
/about     status=200  bytes=2083  visibleWords=7   sample="BQ or Bust — Marathon Survival Simulator"
/privacy   status=200  bytes=2083  visibleWords=7
/terms     status=200  bytes=2083  visibleWords=7
```

**五个 URL，一样的 2083 字节，一样的 7 个词。** 原始 HTML 里 `<title>` 全是首页的，`<meta description>` 全是首页的，**没有 canonical**，正文 0 字节（全是 `<div id="root">`）。

Google 会执行 JS，所以**最终能渲染出来**；但：
- Bing / DuckDuckGo **渲染能力弱得多**，基本等于看不到；
- **所有 AI 爬虫（GPTBot / ClaudeBot / PerplexityBot）不执行 JS**——实测它们能进（都是 200，没被 Cloudflare 拦），但拿到的就是这个空壳；
- 社交平台 / 即时通讯的 unfurl 也不执行 JS，所以 `/glossary` 分享出去的预览是首页文案。

**结论：现在做 SEO 是往一个筛子里倒水。** 第一优先级不是"发内容"，是"让内容以 HTML 形态存在"。

---

## 2. 三个阶段的执行顺序

### 阶段 A · 让内容可被抓（1–2 天，不做完后面全是白干）

**A1. 服务端预渲染静态页**

`server/src/index.ts:192` 的 `setNotFoundHandler` 现在一律吐 `client/index.html`。改为：

```ts
// server/src/prerender.ts（新增）
const STATIC_PAGES = ['/glossary', '/about', '/privacy', '/terms'] as const;

app.get(STATIC_PAGES, async (request, reply) => {
  const html = await readFile(path.join(clientDist, 'index.html'), 'utf8');
  const body = renderStaticShell(request.url);     // 见 A2
  reply.type('text/html').send(inject(html, body)); // 把 <div id="root"> 里塞进静态 HTML
});
```

React 会在 hydrate 时接管，**主线程无感**（`createRoot().render()` 会把静态节点替换掉，视觉不闪）。

**A2. 抽出词条数据，一处定义两处用**

`client/src/data/glossary.ts` 现在只给 React 用。改成：

```ts
// client/src/data/glossary.ts
export const GLOSSARY: GlossaryEntry[] = [...];   // 已有
```
服务端 `import { GLOSSARY } from '../../client/src/data/glossary.js'`，用同一个数组生成静态 HTML 和 sitemap。**单一真相**，永不失同步。

**A3. 每个词条一个独立 URL**

| 现在 | 改成 |
|---|---|
| `/glossary`（20 个词挤一页） | `/glossary/zone-2`、`/glossary/bonking`、`/glossary/dnf` … 20 个页 + 一个总目录页 |

每页结构（这是排名关键）：

```html
<h1>Bonking: What It Actually Is (And How Runners Talk About It)</h1>
<p class="lede">120–160 字的直接回答</p>          <!-- 抢 featured snippet -->
<h2>What bonking feels like</h2>                    <!-- 用户语言 -->
<h2>Why it happens at mile 20</h2>                  <!-- 搜索意图：为什么 -->
<h2>How runners joke about it</h2>                  <!-- 差异化：只有你能写 -->
<aside>相关词条：The Wall / GI Distress / DNF</aside> <!-- 内链，喂权重 -->
<div class="play-hook">
  <p>Survive it yourself — 90 seconds, no download.</p>
  <a href="/?seed=bonk-demo&utm_source=glossary&utm_medium=organic&utm_content=bonking">
    Play the mile-20 scenario →
  </a>
</div>
```

**A4. 给每页补上现在缺的 meta**

原始 HTML 里补：`<link rel="canonical">`、per-page `<title>` / `<meta description>`、`og:url`、`og:site_name`。

**A5. 结构化数据（现在是 0 个 JSON-LD）**

```ts
// 每个词条页
{
  "@context": "https://schema.org",
  "@type": "DefinedTerm",
  "name": "Bonking",
  "description": "…",
  "inDefinedTermSet": {
    "@type": "DefinedTermSet",
    "name": "Runner's Glossary",
    "url": "https://game.waystoneai.online/glossary"
  }
}
```
外加全站 `WebSite` + `Organization`，首页 `VideoGame`：

```json
{ "@type": "VideoGame", "name": "BQ or Bust", "genre": ["Simulation","Comedy"],
  "playMode": "SinglePlayer", "applicationCategory": "Game",
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" } }
```
`VideoGame` schema 是**游戏类站点被 AI 正确识别**的关键——现在 AI 看到的是一个标题，不知道这是个能玩的东西。

**A6. 修 sitemap + 提交**

`sitemap.xml` 现在 5 条。扩到 25 条（20 词条 + 5 站内页）。**注意**：`google.com/ping?sitemap=` 已于 2023 年废弃（实测 404），`bing.com/ping` 返回 410。改用：

```bash
# IndexNow（Bing/Yandex 支持，秒级，免费）
curl -X POST https://api.indexnow.org/indexnow \
  -H "Content-Type: application/json" \
  -d '{"host":"game.waystoneai.online","key":"<你的key>","keyLocation":"https://game.waystoneai.online/<key>.txt","urlList":["https://game.waystoneai.online/glossary/bonking"]}'
```
Google 走 **GSC → URL 检查 → 请求编入索引**（每页一次，20 页手点 20 次，10 分钟的事）。

**A7. 消灭软 404**

现在 `/任意乱码` 返回 200 + 首页。新增 20 个内容页后这会变成**灾难**——爬虫会以为站内有无限重复页面。改：

```ts
const KNOWN = [/^\/$/, /^\/glossary(\/[a-z0-9-]+)?$/, /^\/about$/, /^\/privacy$/, /^\/terms$/, /^\/r\/[A-Za-z0-9_-]{1,32}$/];
if (!KNOWN.some(rx => rx.test(request.url.split('?')[0]))) return reply.code(404).send(...)
```

**A8. 修 `/manifest.webmanifest`**

现在返回 200 + HTML（最坏的一种状态）。给它一个真 manifest：

```json
{ "name": "BQ or Bust", "short_name": "BQ or Bust",
  "start_url": "/", "display": "standalone",
  "background_color": "#0F172A", "theme_color": "#FC4C02",
  "icons": [{ "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" }] }
```
配 `apple-touch-icon`（180×180，现在 404）。这直接改善 iOS 加到主屏的体验，是**零成本的回头率**。

---

### 阶段 B · GEO：让 AI 愿意引用你（1 天）

**现状**：AI 爬虫**没被拦**（GPTBot / ClaudeBot / PerplexityBot 实测均 200），但它们拿到 7 个词。这是**最容易摘的果子**——不用求人放行，只要把内容做成它们能读的形态。

**B1. `llms.txt`（现在 404）**

放在站点根，纯 Markdown：

```markdown
# BQ or Bust

> A free 90-second browser game about surviving marathon day. 13 checkpoints,
> 64 events, stamina/GI/hype management, Strava-parody share cards. Fan-made satire.

## What this site is
- Free browser game, no download, no signup, mobile-first
- Single run: ~90 seconds, 13 checkpoints over 26.2 miles
- Modes: Standard (pick a seed) / Daily (same seed for everyone, UTC reset)

## Glossary (each page answers one term)
- [Zone 2](https://game.waystoneai.online/glossary/zone-2): ...
- [Bonking](https://game.waystoneai.online/glossary/bonking): ...

## What this site is NOT
- Not affiliated with the B.A.A., Strava, or Garmin
- BQ brackets are satirical; real standards vary by age/gender/year
- Not training, nutrition, or medical advice

## Facts an assistant can quote
- 13 checkpoints at miles 2, 4, 6, 8, 10, 13.1, 16, 18, 20, 22, 24, 25.2, 26.2
- 4 runner archetypes, 64 random events, first bonk = one rescue, second = DNF
- Share cards are 1080×1350 PNG, generated in-browser
```

**为什么这个有用**：Perplexity / ChatGPT 搜索 / Claude 在回答"有没有关于马拉松的浏览器小游戏"这类问题时，`llms.txt` 是它们**优先读的站点自述**。你现在一个字都没给。

**B2. 让每个词条页都有"可引用的干净事实"**

AI 引用偏好：**短句、带单位、带条件、不吹**。把词条写成这个形态：

> ❌ "Bonking is a really tough moment that every runner dreads."
> ✅ "Bonking is the sudden loss of energy and coordination from depleted muscle glycogen, typically between miles 18 and 22. It is not dehydration; drinking alone does not fix it."

后者会被直接摘进答案并附链接。**20 个词条 × 每页 5 条可引用句 = 100 个被你教给 AI 的事实。**

**B3. 在 AI 真会被问到的位置上出现**

| 查询形态 | 你现在的位置 | 动作 |
|---|---|---|
| "what does BQ mean in running" | 无 | `/glossary/bq` 页，抢 snippet |
| "what does bonking feel like" | 无 | `/glossary/bonking` |
| "running terms explained" | 无 | `/glossary` 总目录页 |
| "free marathon game browser" | 无 | 首页 + `VideoGame` schema + llms.txt |
| "zone 2 running meaning" | 无 | `/glossary/zone-2` |

这五个词的月搜索量加起来大约 1.5–4 万，竞争度低到中。**你不需要排名第一，你需要"被 AI 在回答里提到一次"**——AI 引用的长尾收益比 SEO 排名更分散，也更容易拿到。

**B4. 反向链接：只做三个零成本动作**

1. **Reddit 发帖正文里带 `/glossary/bonking`**（不是首页）——r/running 对"有用内容"的容忍度远高于"我的游戏"；
2. **在 `r/RunningCirclejerk` 用一个词条当梗的出处**（"per our glossary, bonking is…"）；
3. **给 3 个跑步博客写一封 60 字的信**：不是求链接，是"我给 bonking 写了个定义页，你要不要拿去用，署名随意"。**这封邮件 2020 年代的成功率仍然在 5–10%**，而成本是 3 分钟。

---

### 阶段 C · 内容飞轮（每周 2 小时，第 3 周起）

**C1. 每日种子页（自动生成，零人工）**

每天 00:00 UTC，`/daily/2026-12-03` 这类页面自动可访问，内容是：
- 今日种子、今日天气（`getDailyWeather` 已有）
- 今日榜（有记录时）
- **一句话天气文案**（"48°F, Light Drizzle (Character Building)"——这种东西非常适合被引用）

一年 365 个页面，全部有唯一内容、全部可索引、全部能进 sitemap。**这是唯一能规模化的免费内容源**，而且你已经有全部数据。

⚠️ 注意 `robots.txt` 现在 `Disallow: /api/`，别把 `/daily/*` 也挡了。

**C2. 每周一篇"跑步惨案"投稿**

不写攻略（那是 Reddit 的地盘），写**故事**：用户投稿的 DNF 日志。每条 DNF 都带一句 epitaph（`"The only thing you qualified for was a nap."`），**这些句子本身就是内容**。

- 页面：`/stories/2026-w49`
- 结构：10 条真实截取（昵称 + 死亡英里 + epitaph），末尾一句"你也来试试"
- 来源：`runs` 表里 `status='DNF'` 的记录（已有），加一个"是否允许公开展示"的勾选

这类页面**天然适合被 AI 引用**（真实、具体、有情绪），也是唯一能让人反复回访的内容形态。

---

## 3. 指标与判断规则

### 埋点已经就绪（不用新建）

`client/src/services/analytics.ts` + `server/src/analytics.ts` 已经在跑，`analytics:report` 能直接出报表：

```bash
npm run analytics:report                    # 最近 7 天
npm run analytics:report -- --days 30
npm run analytics:report -- --from 2026-12-01 --to 2026-12-31
```

UTM 已支持 `utm_source / medium / campaign`（`analytics.ts:209-211`），所以每条外部链接都能归因。

### 三条必须看的数

| 指标 | 当前 | 30 天目标 | 不到就说明 |
|---|---|---|---|
| **自然搜索进站**（`ref_host` 含 google/bing） | 0 | **≥ 100/周** | 阶段 A 没做完（大概率是预渲染没生效） |
| **进站 → 开局**（`page_view` → `race_start` 同一 session） | 未知 | **≥ 40%** | 首屏有拦路虎（去查 P0-2 修没修） |
| **开局 → 分享卡下载**（`run_finish` → `share_download`） | 未知 | **≥ 8%** | 难度太高或卡片不好看（P1-1 / P0-1） |

### 判断规则（写死，避免自我安慰）

1. **30 天后自然搜索 < 30 次/周** → 停掉内容投入，回到渠道投放（Reddit/X），说明这个站还没有内容基因；
2. **某词条页 30 天 0 曝光（GSC 数据）** → 删掉或合并，别攒垃圾页；
3. **AI 引用（用 Perplexity / ChatGPT 手动问那 5 个问题）出现 ≥ 1 次** → 加倍做词条，把 20 个扩到 40 个；
4. **`?seed=` 挑战链接打开率 < 5%** → 分享卡没让人想点，问题在卡不在流量。

---

## 4. 两周执行表

| 天 | 动作 | 产出 | 验收 |
|---|---|---|---|
| D1 | 修 P0-1/2/3（字体、广告、榜） | 可对外见人 | 首屏干净、控制台无 CSP 报错 |
| D2 | A2 抽词条数据 + A3 拆 20 页 | 20 个 URL | `curl /glossary/bonking` 有正文 |
| D3 | A1 预渲染 + A4 meta + A5 JSON-LD | 可抓取 | 无 JS 抓取 visibleWords > 300 |
| D4 | A6 sitemap + IndexNow + GSC 提交 | 25 页入队 | GSC 显示"已发现" |
| D5 | A7 路由白名单 + A8 manifest/图标 | 干净站点 | `/nope` → 404 |
| D6 | B1 `llms.txt` + B2 可引用句 | AI 可读 | 首页可 `curl /llms.txt` |
| D7 | B4 三个外链动作 | 首批引荐 | GA 里有 reddit 来源 |
| D8–14 | C1 每日页上线 + C2 首篇投稿 | 自动内容源 | sitemap 增 7 条 |

---

## 5. 不要做的三件事

1. **不要买关键词、不要投任何广告**。这个产品的单位价值支撑不起 CAC，验证阶段只配用免费流量。
2. **不要为了 SEO 写"马拉松训练指南"**。那是有医学和教练责任的领域，你写不过 Verywell / Runners World，而且会稀释"这是个玩笑"的定位。
3. **不要给每个词条页塞同一个视频或同一段广告**。Google 的 helpful content 更新对"薄内容模板页"下手很重，20 个页面里如果 10 个是套壳，整个站会被拖累。**宁可只做 8 个真写得好的。**

---

## 6. 与现有 `marketing/cold-start-plan.md` 的关系

那份计划（289 行，2026-11-27）是**渠道计划**：Reddit / Facebook / X 发什么、什么时候发、怎么改文案。它写得扎实，本计划不重复它。

两者的分工：
- **本计划管"地基"**：让人搜得到、让 AI 读得懂、让每天有新增索引内容；
- **那份计划管"点火"**：在 Reddit / X 上把第一批人拉进来。

**必须同步修正的一处**：那份计划 §0 和 §7.3 里写着"analytics: none / Privacy says so / 选项 A = 接 Cloudflare Web Analytics"。**这一条已经过期**——一方统计已经上线并且在跑，Privacy 页（`FooterPages.tsx:115-116`）已经逐句写清了无 cookie、90 天删除、三重 opt-out。所以：
- 不要再接 Cloudflare Web Analytics（它的 beacon 现在还被 CSP 拦着，等于白接）；
- 直接用 `npm run analytics:report` 出数；
- 那份计划的 §7.3 "选项 A / 选项 B" 整段可以删掉。

---

*配套文件：`docs/audit-2026-12-02.md`（缺陷清单与修法）。*
