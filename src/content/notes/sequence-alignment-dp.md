---
title: 序列比对入门：从 Needleman–Wunsch 到 Smith–Waterman
description: 用动态规划理解全局比对与局部比对，附 30 行 Python 实现和打分矩阵推导。
pubDate: 2026-11-24
updatedDate: 2026-12-02
category: 算法
tags: [序列比对, 动态规划, Python]
sample: true
---

> 🧪 **示例文章**：演示数学公式、代码块与目录导航。

## 问题定义

给定两条序列 $x = x_1 \dots x_m$ 与 $y = y_1 \dots y_n$，在允许插入/缺失（gap）的情况下，找到得分最高的对齐方式。

## 全局比对（Needleman–Wunsch）

设 $F(i,j)$ 为 $x_{1..i}$ 与 $y_{1..j}$ 的最优得分，线性 gap 罚分为 $d$：

$$
F(i,j) = \max
\begin{cases}
F(i-1,j-1) + s(x_i, y_j) \\
F(i-1,j) - d \\
F(i,j-1) - d
\end{cases}
$$

边界条件：$F(i,0) = -i\,d$，$F(0,j) = -j\,d$。

## 局部比对（Smith–Waterman）

只需在递推里加一个 $0$，并取整个矩阵的最大值作为终点：

$$
H(i,j) = \max\{0,\; H(i-1,j-1)+s(x_i,y_j),\; H(i-1,j)-d,\; H(i,j-1)-d\}
$$

### Python 实现

```python
def smith_waterman(a: str, b: str, match=2, mismatch=-1, gap=2):
    m, n = len(a), len(b)
    H = [[0] * (n + 1) for _ in range(m + 1)]
    best, pos = 0, (0, 0)
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            s = match if a[i - 1] == b[j - 1] else mismatch
            H[i][j] = max(0, H[i-1][j-1] + s, H[i-1][j] - gap, H[i][j-1] - gap)
            if H[i][j] > best:
                best, pos = H[i][j], (i, j)
    return best, pos

print(smith_waterman("ACACACTA", "AGCACACA"))  # (12, (7, 8))
```

## 复杂度与工程实践

时间与空间复杂度都是 $O(mn)$。真实工具（BLAST、BWA、minimap2）会用**种子-延伸**、**FM-index**、**SIMD 并行**等技巧把它加速成千上万倍。

| 工具 | 适用场景 | 核心思想 |
| --- | --- | --- |
| BLAST | 数据库同源搜索 | seed-and-extend |
| BWA-MEM | 短 read 比对到基因组 | BWT / FM-index |
| minimap2 | 长 read / 组装 | minimizer + chaining |
