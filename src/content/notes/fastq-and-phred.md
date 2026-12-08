---
title: FASTQ 格式与 Phred 质量值：读懂每一条 read
description: 从四行结构到 Phred+33 编码，一次搞清楚测序数据最基础的格式，以及如何快速做质控。
pubDate: 2026-11-18
category: 测序数据基础
tags: [FASTQ, 质量控制, 入门]
sample: true
---

> 🧪 **示例文章**：本文用于演示博客的排版、代码高亮与数学公式功能。

## FASTQ 的四行结构

每条 read 在 FASTQ 文件里固定占 **4 行**：

```text
@SRR000001.1 HWI-ST1234:8:1101:1234:5678 length=36
GATTTGGGGTTCAAAGCAGTATCGATCAAATAGTAA
+
!''*((((***+))%%%++)(%%%%).1***-+*''
```

| 行号 | 内容 | 说明 |
| --- | --- | --- |
| 1 | `@` 开头的标识符 | read 名称与仪器信息 |
| 2 | 碱基序列 | A / T / G / C / N |
| 3 | `+` | 分隔行，可重复标识符 |
| 4 | 质量字符串 | 与序列等长，每个字符对应一个碱基 |

## Phred 质量值

质量值 $Q$ 与碱基被测错的概率 $P$ 的关系：

$$
Q = -10 \log_{10} P \quad\Longleftrightarrow\quad P = 10^{-Q/10}
$$

所以 $Q=30$ 表示错误率 $10^{-3}$，也就是 **99.9%** 的准确率。

### Phred+33 编码

现代 Illumina 数据使用 Phred+33：质量字符的 ASCII 码减去 33 就是 $Q$。

```python
def phred33(qual: str) -> list[int]:
    """把质量字符串转换为 Phred 质量值列表"""
    return [ord(c) - 33 for c in qual]

print(phred33("II?+5"))  # [40, 40, 30, 10, 20]
```

## 快速质控

```bash
# 质量报告
fastqc -t 8 sample_R1.fq.gz sample_R2.fq.gz -o qc/
# 过滤 + 去接头（fastp 一步到位）
fastp -i sample_R1.fq.gz -I sample_R2.fq.gz \
      -o clean_R1.fq.gz -O clean_R2.fq.gz \
      -q 20 -l 50 --detect_adapter_for_pe -w 8 -h qc/fastp.html
```

- [x] 看 per-base quality 是否在 3' 端明显下降
- [x] 检查接头污染与重复率
- [ ] 多样本用 MultiQC 汇总

## 小结

FASTQ 是一切下游分析的起点，**先看质量再动手**，能省掉后面大量返工。[^1]

[^1]: 参考：Cock P. J. A. *et al.* The Sanger FASTQ file format. *Nucleic Acids Research*, 2010.
