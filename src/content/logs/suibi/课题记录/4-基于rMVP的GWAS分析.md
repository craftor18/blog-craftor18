---
title: "4 基于rMVP的GWAS分析"
description: "初次导入并且过滤数据：plink2 --vcf auratus\\eff.ID.vcf.gz --chr-set 50 --geno 0.1 --mind 0.1 --maf 0…"
pubDate: 2023-12-04
category: "课题记录"
tags: ["OneNote 随笔", "课题记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
##导入vcf.gz数据

初次导入并且过滤数据：plink2 --vcf auratus\_eff.ID.vcf.gz --chr-set 50 --geno 0.1 --mind 0.1 --maf 0.01 --hwe 1e-4 --make-bed --export ped --allow-extra-chr --out auratus

更新家系信息：plink2 --bfile auratus --update-ids update\_fam.txt --out temp1 --make-bed --export ped --chr-set 50 --chr 1-50

更新性别信息：plink2 --bfile temp1 --update-sex update.sex --out auratus --make-bed --export ped --chr-set 50 --chr 1-50

## 准备表型文件：

cp ~/zengy/reseq\_Carassius\_auratus\_red\_var/GWAS/plink\_and\_work\_files/pheno.txt ./

![](/images/suibi/课题记录-未命名图片-9.png)

cut -f2,3,4,5,6,7,8,9 pheno.txt > t

mv t pheno.txt

##启动GWAS：

nohup Rscript GWAS.R > GWAS.log &

##GWAS.R：

```
library("rMVP")
MVP.Data(fileBed="auratus",
filePhe="pheno.txt",
fileKin=TRUE,
filePC=TRUE,
#priority="speed",
#maxLine=10000,
out="mvp.plink"
)
```

```
genotype <-attach.big.matrix("mvp.plink.geno.desc")
phenotype <-read.table("mvp.plink.phe",head=TRUE)
map <-read.table("mvp.plink.geno.map",head=TRUE)
```

```
Kinship <-attach.big.matrix("mvp.plink.kin.desc")
Covariates_PC <-bigmemory::as.matrix(attach.big.matrix("mvp.plink.pc.desc"))
```

```
for(i in 2:ncol(phenotype)){
imMVP <-MVP(
phe=phenotype[,c(1,i)],
geno=genotype,
map=map,
#K=Kinship,
#CV.GLM=Covariates,
#CV.MLM=Covariates,
#CV.FarmCPU=Covariates,
nPC.GLM=5,
nPC.MLM=3,
nPC.FarmCPU=3,
priority="speed",
ncpus=4,
vc.method="BRENT",
maxLoop=10,
method.bin="static",
#permutation.threshold=TRUE,
#permutation.rep=100,
threshold=0.05,
method=c("GLM","MLM","FarmCPU"),
file.output=c("pmap","pmap.signal","plot","log")
)
gc()
}
```

显著SNP位点注释：手动注释。。。

## vcf文件phase后从新GWAS记录

```
zengy@LiusServer:/data/zengy/reseq_C.auratus/work/phased_GWAS$ ll -rth
total 11G
drwxrwxr-x 5 zengy zengy 4.0K Jun  6 12:51 ../
-rw-rw-r-- 1 zengy zengy 579M Jun  6 18:27 all.impute.vcf.gz
-rw-rw-r-- 1 zengy zengy 3.0K Jun  6 19:10 rMVP_pheno_input.txt
-rw-rw-r-- 1 zengy zengy 1.3K Jun  6 19:23 auratus.fam
-rw-rw-r-- 1 zengy zengy 735M Jun  6 19:23 auratus.bim
-rw-rw-r-- 1 zengy zengy 508M Jun  6 19:23 auratus.bed
-rw-rw-r-- 1 zengy zengy 634M Jun  6 19:23 auratus.map
-rw-rw-r-- 1 zengy zengy 8.0G Jun  6 19:24 auratus.ped
-rw-rw-r-- 1 zengy zengy 1.5K Jun  6 19:24 auratus.log
-rw-rw-r-- 1 zengy zengy  876 Jun  6 19:29 GWAS.R
drwxrwxr-x 2 zengy zengy 4.0K Jun  6 19:30 ./
-rw-rw-r-- 1 zengy zengy   42 Jun  6 19:30 MVP.Data.20240606_193016.log
-rw-rw-r-- 1 zengy zengy  143 Jun  6 19:30 GWAS.R.log
zengy@LiusServer:/data/zengy/reseq_C.auratus/work/phased_GWAS$
zengy@LiusServer:/data/zengy/reseq_C.auratus/work/phased_GWAS$ head rMVP_pheno_input.txt
Taxa    BW      WL      BL      HL      BD      BT
bx2     372.8   276.4   232.1   64.8    92.7    54.4
bx40    345.3   268.9   229.4   56.7    97.2    48.5
bx25    332.9   256.7   224.8   56.7    93.2    52.8
bx10    330.2   256.7   216.4   54.7    94.8    63.5
bx53    281.2   240.5   213     52.3    91.4    41.2
bx89    130.5   204.2   163.6   42.7    70.4    41.6
bx74    137.9   204.1   161.2   37.8    69.2    35.4
bx71    125.8   199.6   160.1   45.2    65.2    35.1
bx85    179.6   186.2   160.1   36.2    79.6    39.4
```
