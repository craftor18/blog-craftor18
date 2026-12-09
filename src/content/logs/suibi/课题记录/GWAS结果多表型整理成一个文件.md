---
title: "GWAS结果多表型整理成一个文件"
description: "提取每个表型的P值"
pubDate: 2023-12-01
category: "课题记录"
tags: ["OneNote 随笔", "课题记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
提取每个表型的P值

for file in `ls \*.GLM.csv`;do awk -F',' '{print \$8}' \$file > \${file/.GLM.csv/}\_trait.txt;done

合并所有表型P值，每一列是一个表型的P值

paste BL\_trait.txt BWD\_trait.txt BW\_trait.txt HL\_trait.txt TH\_trait.txt WL\_trait.txt > all\_trait.txt

提取headers

awk -F',' '{print \$1"\t"\$2"\t"\$3"\t"\$4"\t"\$5}' BW.GLM.csv > headers

合并headers和P值，得到GWAS合并结果

paste headers all\_trait.txt|sed 's/.GLM//g'|sed 's/"//g' > auratus\_GWAS\_P\_data.txt

marker name, chromosome, physical position, and P-value of a trait,

来自 <https://github.com/xiaolei-lab/rMVP?tab=readme-ov-file#principal-components>
