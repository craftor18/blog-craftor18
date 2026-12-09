# 🌸 星屑生信手帐 · Stardust BioLog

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

**部署后使用**
1. 先把 `public/admin/config.yml` 中的 `backend.repo` 改成真实的 `用户名/仓库名`
2. 打开 `https://craftor18.top/admin/` → 「Sign In with Token」
3. 在 GitHub 生成 fine-grained token（只勾选本仓库，权限 Contents: Read and write），粘贴登录
4. 保存即提交到 GitHub → Vercel 自动重新部署
   （token 只保存在你自己浏览器的 localStorage 中，不进入代码仓库）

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
- 注意：GitHub Pages 的 `/admin/` 页面可以打开，但 Sveltia 后台的 GitHub 登录与保存只依赖浏览器里的 token，不受部署位置影响。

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
scripts/                copy-cms / notion-sync / verify
```
