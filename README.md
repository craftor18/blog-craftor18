# 🌸 ZYの生信笔记

二次元风格的 **生物信息学学习笔记 + 工作日志** 静态博客。

- 框架：[Astro 7](https://astro.build)（全静态输出，默认零 JS，页面级按需加载脚本）
- 搜索：[Pagefind](https://pagefind.app)（构建时生成中文全文索引，无需服务器）
- 后台：[Sveltia CMS](https://sveltiacms.app)（Git-based，无服务器，`/admin/`）+ 可选 Notion 同步
- 托管：Vercel · 域名：`craftor18.top`

## ✨ 功能一览

| 类别 | 功能 |
| --- | --- |
| 栏目 | 🧬 学习笔记 `/notes/`、📓 工作日志 `/logs/`（独立分页、热力图） |
| 组织 | 分类 `/categories/`、标签云 `/tags/`、归档 `/archive/`（按栏目筛选）、置顶、草稿 |
| 写作 | Markdown / MDX、Shiki 双主题代码高亮 + 复制按钮、KaTeX 数学公式、GFM 表格 / 任务列表 / 脚注、`<Callout>` 提示框组件 |
| 阅读 | 自动目录（滚动高亮）、阅读进度条、字数与阅读时间、上一篇 / 下一篇、相关文章、回到顶部 |
| 搜索 | `/search/` 全文搜索（中英文、命令名），按栏目筛选，快捷键 `/` |
| 订阅 | RSS `/rss.xml`、`sitemap-index.xml`、`robots.txt`、Open Graph |
| 风格 | 樱花飘落（可关闭、尊重“减少动态效果”）、看板娘（随机小贴士）、玻璃拟态卡片、深浅色切换（跟随系统 + 记忆）、原生视图过渡 |
| 体验 | 响应式（手机 / 平板 / 桌面 / 大屏），无横向滚动；键盘可达、跳到正文；PWA manifest |
| 可选 | giscus 评论（配置环境变量后自动启用） |

## 🚀 常用命令

> 需要 Node.js ≥ 22.12（推荐 24 LTS，见 `.nvmrc`）。

```bash
npm install          # 安装依赖
npm run dev          # 开发模式 http://localhost:4321 （搜索在开发模式下不可用）
npm run build        # 类型检查 + 生产构建 + 生成搜索索引 → dist/
npm run preview      # 本地预览生产构建 http://localhost:4321
npm run notion:sync  # （可选）从 Notion 同步文章
npm run test:e2e     # 多视口截图 + 控制台错误 + 溢出 + 无障碍检查（需先 preview）
```

## ✍️ 写文章

在 `src/content/notes/`（学习笔记）或 `src/content/logs/`（工作日志）新建 `.md` / `.mdx`：

```md
---
title: 文章标题
description: 一句话摘要
pubDate: 2026-12-08
category: 转录组
tags: [RNA-seq, DESeq2]
pinned: false     # 置顶
draft: false      # 草稿不会发布
mood: "😆"        # 日志可选
hours: 6          # 日志可选：工时
---
正文……
```

> 现有文章都带有 `sample: true`，页面上会显示「示例」标记。正式写作前可以删除这些示例文件。

## 🛠️ 后台管理（/admin/）

后台是 Sveltia CMS，**所有内容仍以 Markdown 文件形式保存在 Git 仓库里**，没有数据库、没有服务器。

**本地使用（无需任何账号）**
1. `npm run dev`
2. 用 Chrome / Edge 打开 <http://localhost:4321/admin/>
3. 点「Work with Local Repository / 使用本地仓库」，选择项目根目录
   （项目在 WSL 里时，在选择框地址栏输入 `\\wsl.localhost\Ubuntu-SSR\root\blog-craftor18`）
4. 编辑保存后文件直接写入 `src/content/`，再用 git 提交

**线上使用：https://craftor18.top/admin/ →「Sign In with GitHub」**

GitHub 登录由本仓库的 Vercel 函数 `api/auth.js`、`api/callback.js` 完成（`config.yml` 里 `base_url: https://craftor18.top`、`auth_endpoint: api/auth`），不经过 Netlify。第一次使用前需要做一次配置：

1. 在 GitHub 创建 OAuth App：<https://github.com/settings/applications/new>
   - Application name：`ZYの生信笔记 后台`（随意）
   - Homepage URL：`https://craftor18.top`
   - Authorization callback URL：`https://craftor18.top/api/callback`
   - 不勾选 Enable Device Flow → Register application → 记下 Client ID，再点 Generate a new client secret 复制 Client Secret
2. 在 Vercel 项目 blog-craftor18 → Settings → Environment Variables 新建（Production 环境）：
   `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`（**只放在 Vercel，不要写进仓库**）
3. 重新部署一次（push 任意提交，或在 Vercel 里 Redeploy），然后打开后台点「Sign In with GitHub」授权即可
4. 在后台编辑并保存 = 直接提交到 GitHub `main` → 自动重新部署（见下文「自动部署」）

可选环境变量：`OAUTH_SCOPE`（默认 `public_repo,read:user`，仓库改为私有时改成 `repo,read:user`）、`OAUTH_ALLOWED_ORIGINS`（允许接收登录结果的后台地址，默认 craftor18.top / www / craftor18.github.io / localhost:4321）。
备用：「Sign In Using Access Token」，用 fine-grained token（只勾选本仓库，Contents: Read and write）登录，token 只保存在你自己浏览器里。

### 🩺 博客健康状态（/admin/health/）

后台快捷坞里有「🩺 健康状态」，打开 <https://craftor18.top/admin/health/>（GitHub Pages 镜像为 `/blog-craftor18/admin/health/`）。
页面读取仓库里的静态数据 `src/data/health-status.json`，展示正式站 / 镜像站关键路径、HTTP→HTTPS 跳转、证书与域名到期倒计时、关键 GitHub Actions 最近一次运行，以及最近若干次巡检历史。所有时间均为北京时间（UTC+8）。

数据由固定脚本采集，**不调用 AI、不消耗 token**：

```bash
npm run health:collect   # 写入 src/data/health-status.json，保留最近 48 次
```

GitHub Actions 工作流 `.github/workflows/health-status.yml` 每天北京时间 08:30 自动运行，也可在 Actions 页手动触发。采集结果有变化时由 `github-actions[bot]` 提交到 `main`。由于默认 `GITHUB_TOKEN` 推送不会触发后续 `push` 工作流，提交成功后会再以 `workflow_dispatch` 拉起 Pages / Vercel 部署。域名 RDAP / WHOIS 若超时或被限流，会保留上次有效到期时间并标明「沿用上次有效值」，不会让整次采集失败。

**上传 Markdown 文件直接变成文章**

后台左侧「素材 / Assets」→ 选择「📥 上传 Markdown → 学习笔记」或「📥 上传 Markdown → 工作日志」→ Upload（或直接把 .md 拖进去）。
文件会提交到 `src/content/notes/imported/` 或 `src/content/logs/imported/`，自动构建后出现在网站上，网址为 `/notes/imported/文件名/`。

- 有 frontmatter：照常读取 `title`、`pubDate`、`tags`、`category`、`draft` 等；也兼容 Hexo/Hugo 的 `date`、`categories`，以及逗号分隔的 `tags: a, b`
- 没有 frontmatter：标题取正文第一个 `# 标题`（并从正文去掉，避免重复），没有就用文件名；发布时间取文件名里的 `YYYY-MM-DD`，没有就用该文件第一次提交到 Git 的时间；分类为「未分类」
- 不想发布：在 frontmatter 写 `draft: true`
- 上传后的文章直接出现在「🧬 学习笔记」「📓 工作日志」列表的 `imported` 文件夹里，和 OneNote 导入的 `suibi/…` 文章、后台新建的文章是同一个列表（左侧按文件夹展开），都能继续编辑；保存时保留原路径、文件名、分类和来源，网址不变

### 👤 更换头像 / 昵称（需登录后台）

1. 打开 `/admin/` 并登录（线上用「Sign In with GitHub」）
2. 左侧点 **⚙️ 站点设置 → 👤 头像与个人资料**
3. 在「头像」处点 **替换**（还没有头像时是「选择图片」）→ 右上角 **上传** 选图片 → 选中刚上传的图片 → **插入**
4. 需要的话改「昵称」「一句话简介」，然后点右上角 **保存**

保存会提交 `src/data/profile.json` 和 `src/assets/avatar/` 里的新图片到 GitHub，几分钟后站点自动重建。
头像显示在首页侧栏、文章作者栏、文章末尾版权卡片和「关于」页。JPG/PNG 会先在浏览器里压成 WebP 再上传；
构建时 Astro 再按显示尺寸裁成正方形并输出 AVIF/WebP，访客只下载几 KB。没有仓库写权限的人无法登录后台，也就改不了头像。

### 🎨 后台主题

后台外观由 `public/admin/theme/admin-theme.css` 控制：只覆盖 Sveltia UI 的 `--sui-*` CSS 变量和少量结构样式，
不改 CMS 的 JS，所以登录、编辑、上传逻辑不受影响。登录页插画是 `public/admin/theme/login-art.webp`（56 KB），侧栏看板娘是 `mascot.webp`。

## 🔁 自动部署

- GitHub Pages：`.github/workflows/deploy-pages.yml`，push 到 `main` 自动发布
- 后台保存 = 向 `main` 提交一次 → 不是实时：GitHub Pages 约 1～2 分钟（构建约 1 分钟 + CDN 缓存）更新；Vercel 取决于下面哪种方式（连接 Git 后同样约 1～2 分钟）
- Vercel（craftor18.top），二选一：
  - **推荐**：Vercel 项目 Settings → Git → Connect Git Repository，选择 `craftor18/blog-craftor18`（首次需要在 GitHub 安装 Vercel App 并授权该仓库）。之后每次 push 到 `main` 自动部署正式站
  - 或者：在 GitHub 仓库 Settings → Secrets and variables → Actions 新建 `VERCEL_TOKEN`（<https://vercel.com/account/tokens> 创建），由 `.github/workflows/deploy-vercel.yml` 部署。未设置时该工作流自动跳过；两种方式不要同时用

## 🔗 Notion 同步（可选）

1. 在 Notion 创建 Internal Integration，拿到 secret；把文章数据库「连接」给该集成
2. 数据库属性：`Name`(标题) `Section`(学习笔记/工作日志) `Category` `Tags` `Date` `Description` `Slug`(可选) `Status`(Published 才同步)
3. 复制 `.env.example` 为 `.env`，填写 `NOTION_TOKEN`、`NOTION_DATABASE_ID`
4. `npm run notion:sync` → 生成 `src/content/*/notion-*.md`，检查后提交

> 未设置环境变量时脚本会直接跳过。Notion 托管图片链接约 1 小时过期，长期使用请改成外链图床或下载到 `public/images/`。

## ☁️ 部署到 Vercel + 绑定 craftor18.top（待执行）

1. 推送到 GitHub 仓库
2. Vercel → Add New Project → 导入仓库（`vercel.json` 已配置构建命令、输出目录、缓存与安全响应头）
3. Settings → Domains 添加 `craftor18.top` 与 `www.craftor18.top`
4. 阿里云 DNS：按 Vercel 提示添加记录（通常 `@` → A 记录，`www` → CNAME），以 Vercel 页面显示的值为准
5. 站点地址在 `astro.config.mjs` 中默认 `https://craftor18.top`，可用环境变量 `SITE_URL` 覆盖

## 🌐 GitHub Pages（项目站）与子路径部署

同一份代码支持两种部署，由环境变量 `BASE_PATH` 决定：

| 部署 | `BASE_PATH` | `SITE_URL` | 访问地址 |
| --- | --- | --- | --- |
| Vercel / craftor18.top（默认） | 不设置（即 `/`） | 默认 `https://craftor18.top` | 根目录 |
| GitHub Pages 项目站 | `/blog-craftor18/` | `https://craftor18.github.io` | <https://craftor18.github.io/blog-craftor18/> |

- GitHub Actions 工作流 `.github/workflows/deploy-pages.yml`：push 到 `main` 后用 Node 24 构建（已设置上述两个变量）并发布 `dist`。使用前需在仓库 Settings → Pages 中把 Source 设为 **GitHub Actions**，且仓库为公开（免费账号）。
- 站内链接统一用 `src/utils/base.ts` 的 `withBase()` 生成；Markdown/MDX 正文里以 `/` 开头的链接和图片会由 `astro.config.mjs` 里的 rehype 插件自动补前缀；`public/` 下的 `manifest.webmanifest`、`admin/index.html` 使用相对路径；`scripts/copy-cms.mjs` 会按 `BASE_PATH` 改写后台的语言包/字体路径。
- 本地模拟：`BASE_PATH=/blog-craftor18/ SITE_URL=https://craftor18.github.io npm run build:fast`，再把 `dist` 放在名为 `blog-craftor18/` 的目录下用静态服务器打开。
- 注意：GitHub Pages 的 `/admin/` 也能用「Sign In with GitHub」，登录弹窗同样走 `https://craftor18.top/api/auth`。

## 📁 目录结构

```
src/
  content/notes|logs/   文章（Markdown / MDX）
  content.config.ts     内容集合与字段定义
  site.config.ts        站点标题、导航、栏目配置
  layouts/ components/  布局与组件
  pages/                路由（首页、栏目、分类、标签、归档、搜索、关于、404、RSS）
  styles/global.css     主题与全局样式
public/admin/           后台（config.yml）
api/                    Vercel 函数：后台 GitHub 登录（OAuth）
scripts/                copy-cms / notion-sync / collect-health / verify
```
