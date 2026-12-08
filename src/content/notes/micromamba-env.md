---
title: 用 micromamba 管理生信软件环境（置顶）
description: 告别 conda 解析依赖的漫长等待：micromamba 安装、配置镜像、按项目隔离环境的最佳实践。
pubDate: 2026-11-10
category: 工具链
tags: [conda, micromamba, 环境管理, Linux]
pinned: true
sample: true
---

> 🧪 **示例文章**：置顶文章示例。

## 为什么用 micromamba

- 单个静态二进制，**无需 base 环境**；
- 依赖解析使用 libsolv，速度比经典 conda 快一个数量级；
- 命令与 conda 基本兼容。

## 安装与初始化

```bash
"${SHELL}" <(curl -L micro.mamba.pm/install.sh)
micromamba config append channels conda-forge
micromamba config append channels bioconda
micromamba config set channel_priority strict
```

## 按项目建环境

```yaml
# env/rnaseq.yml
name: rnaseq
channels: [conda-forge, bioconda]
dependencies:
  - fastp=0.23
  - star=2.7.11b
  - subread=2.0.6
  - samtools=1.20
  - r-base=4.3
  - bioconductor-deseq2
```

```bash
micromamba create -f env/rnaseq.yml -y
micromamba activate rnaseq
micromamba env export --from-history > env/rnaseq.lock.yml  # 记录可复现环境
```

## 常用命令速查

| 目的 | 命令 |
| --- | --- |
| 列出环境 | `micromamba env list` |
| 搜索软件 | `micromamba search -c bioconda bwa` |
| 删除环境 | `micromamba env remove -n rnaseq` |
| 清理缓存 | `micromamba clean -a -y` |
