---
title: "GEMMA筛选生长性状相关基因"
description: "步骤："
pubDate: 2023-11-30
category: "课题记录"
tags: ["OneNote 随笔", "课题记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
![](/images/suibi/课题记录-未命名图片-13.png)

步骤：

1、将vcf.gz文件使用plink2转换为pfile格式：

plink2 --vcf auratus\_eff.ID.LG.vcf.gz --allow-extra-chr --out auratus --make-pgen

2、更新家系信息：

plink2 --pfile auratus --update-ids update.fam --out auratus\_updated --make-pgen --allow-extra-chr

3、一步到位的质控（也可分开质控）：

plink2 --pfile auratus\_updated --geno 0.1 --mind 0.1 --maf 0.01 --hwe 1e-4 --make-pgen --out auratus\_final --allow-extra-chr

4、GEMMA软件6个性状分别使用GLM模型计算关联P值，使用CMplot包绘制曼哈顿图和qqPlot图。

脚本见服务器

5、计算LD：

![](/images/suibi/课题记录-未命名图片-12.png)

全体样本LD衰减：

nohup PopLDdecay -InVCF auratus\_eff.ID.LG.vcf.gz -OutStat LDdecay > LDdecay.log &  
四个分群体绘制各自的LD衰减但是显示在一张图上：

for file in `ls \*.list`;do echo "PopLDdecay -InVCF auratus\_eff.ID.LG.vcf.gz -OutStat \${file/\_sample.list/}\_LDecay -SubPop \$file &";done > PopDecay.sh

nohup bash PopDecay.sh > PopDecay.sh.log &

Plot\_MultiPop.pl -inList Pop.list -output sub\_Fig  
6、显著SNP位点注释：
