---
title: 工作日志 · 搭起了自己的生信博客
description: 用 Astro 搭建静态博客，配置主题、搜索和后台，开始系统记录学习与工作。
pubDate: 2026-12-01T21:30:00+08:00
category: 日常记录
tags: [博客, Astro, 周计划]
mood: "😆"
hours: 3
sample: true
---

> 🧪 **示例日志**

## 今日完成

- [x] 选定 Astro 作为静态站点框架
- [x] 设计二次元主题（樱花 + 星屑 + 看板娘）
- [x] 接入 Pagefind 全文搜索

## 遇到的问题

WSL 里的 `HOME` 变量被 Windows 路径污染，导致 `npm` 缓存写到了奇怪的位置。解决办法：

```bash
export HOME=/root
```

## 明日计划

1. 写第一篇 FASTQ 学习笔记
2. 配置 Vercel 部署
