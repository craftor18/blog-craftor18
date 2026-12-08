---
title: GATK 胚系变异检测流程笔记（SNP / InDel）
description: 按 GATK Best Practices 梳理从 BAM 到 VCF 的关键步骤：MarkDuplicates、BQSR、HaplotypeCaller 与硬过滤。
pubDate: 2026-11-30
category: 变异检测
tags: [GATK, SNP, 流程, 重测序]
sample: true
---

> 🧪 **示例文章**

## 流程概览

```text
fastq → bwa mem → sort → MarkDuplicates → BQSR → HaplotypeCaller(GVCF) → GenotypeGVCFs → VariantFiltration
```

## 关键命令

```bash
gatk MarkDuplicates -I s1.sorted.bam -O s1.dedup.bam -M s1.dup.metrics
gatk BaseRecalibrator -I s1.dedup.bam -R ref.fa --known-sites dbsnp.vcf.gz -O s1.recal.table
gatk ApplyBQSR -I s1.dedup.bam -R ref.fa --bqsr-recal-file s1.recal.table -O s1.bqsr.bam
gatk HaplotypeCaller -R ref.fa -I s1.bqsr.bam -O s1.g.vcf.gz -ERC GVCF
```

## 硬过滤阈值（SNP）

| 指标 | 阈值 | 含义 |
| --- | --- | --- |
| QD | < 2.0 | 按深度归一化的质量 |
| FS | > 60.0 | Fisher 链偏好 |
| MQ | < 40.0 | 比对质量均方根 |
| SOR | > 3.0 | 链偏好（对称比值） |

非模式物种没有 known sites 时，可以先做一轮硬过滤，把高可信位点当作 known sites 再做 BQSR（bootstrapping）。
