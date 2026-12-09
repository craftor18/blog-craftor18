---
title: "SNPeff安装与使用"
description: "SnpEff 是一种变体注释和效果预测工具。 它注释和预测遗传变异（例如氨基酸变化）的影响。"
pubDate: 2025-01-03
category: "软件安装"
tags: ["OneNote 随笔", "软件安装"]
draft: false
sample: false
source: "OneNote 随笔"
---
SnpEff 是一种变体注释和效果预测工具。 它注释和预测遗传变异（例如氨基酸变化）的影响。

安装SNPeff的步骤非常简单，首先，下载（ <https://snpeff.blob.core.windows.net/versions/snpEff_latest_core.zip>）

上传至服务器目录中（zengy@LiusServer:/home/shared\_workspace/software）：

zengy@LiusServer:/home/shared\_workspace/software\$ ll -rth

total 64M

drwxrws--T+ 5 root bio\_team 4.0K Jan 3 15:02 ../

drwxrws---+ 2 zengy bio\_team 4.0K Jan 3 15:14 ./

-rw-rw----+ 1 zengy bio\_team 64M Jan 3 15:14 snpEff\_latest\_core.zip

键入以下命令：

![](/images/suibi/软件安装-未命名图片.png)

此时安装完成：

![](/images/suibi/软件安装-未命名图片-0.png)

snpeff有2000多个物种的数据库，但是由于我研究的红鲫目前还没有数据库，因此自己构建数据库。

SnpEff needs a database to perform genomic annotations. There are pre-built databases for thousands of genomes, so chances are that your organism of choice already has a SnpEff database available. In the (unlikely?) event that you need to build one yourself, here we describe how to it.

您可以通过运行以下命令来了解支持哪些基因组

java -jar snpEff.jar databases

```
(rnaseq) zengy@LiusServer:/home/shared_workspace/software/snpEff$ java -jar snpEff.jar databases
Error: LinkageError occurred while loading main class org.snpeff.SnpEff
        java.lang.UnsupportedClassVersionError: org/snpeff/SnpEff has been compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java Runtime only recognizes class file versions up to 61.0
```

发现我们服务器的java版本过于高了，因此创建一个java版本的虚拟环境名称叫snpeff

(snpeff) zengy@LiusServer:/home/shared\_workspace/software/snpEff\$ mamba create -n snpeff -c bioconda -c conda-forge -y openjdk=21.0.4

**构建数据库步骤：**

编辑配置文件以创建新的基因组

vi snpEff.config

想配置文件添加：

RCC.genome : RCC

退出vim编辑器

随后，将基因组软链接过来,并且最终准备如下树形结构的文件目录：

```
 2106  ln -s /home/zengy/project/reseq_C.auratus/work/genome/funannotate/C.auratus.LG.fa ./RCC.fa
 2116  ln -s //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/Carassius_auratus_red_var.gff3 ./genes.gff
 2127  ln -s //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/Carassius_auratus_red_var.proteins.fa ./protein.fa
 2128  ln -s //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/
 
(snpeff) zengy@LiusServer:/home/shared_workspace/software/snpEff/data$ tree .
.
├── genomes
│   └── RCC.fa -> /home/zengy/project/reseq_C.auratus/work/genome/funannotate/C.auratus.LG.fa
└── RCC
 ├── cds.fa -> //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/Carassius_auratus_red_var.cds-transcripts.fa
 ├── genes.gff -> //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/Carassius_auratus_red_var.gff3
 ├── protein.fa -> //home/zengy/project/reseq_C.auratus/work/genome/funannotate/output/update_results/Carassius_auratus_red_var.proteins.fa
 ├── sequence.LG01.bin
 ├── sequence.LG02.bin
 ├── sequence.LG03.bin
 ├── sequence.LG04.bin
 ├── sequence.LG05.bin
 ├── sequence.LG06.bin
 ├── sequence.LG07.bin
 ├── sequence.LG08.bin
 ├── sequence.LG09.bin
 ├── sequence.LG10.bin
 ├── sequence.LG11.bin
 ├── sequence.LG12.bin
 ├── sequence.LG13.bin
 ├── sequence.LG14.bin
 ├── sequence.LG15.bin
 ├── sequence.LG16.bin
 ├── sequence.LG17.bin
 ├── sequence.LG18.bin
 ├── sequence.LG19.bin
 ├── sequence.LG20.bin
 ├── sequence.LG21.bin
 ├── sequence.LG22.bin
 ├── sequence.LG23.bin
 ├── sequence.LG24.bin
 ├── sequence.LG25.bin
 ├── sequence.LG26.bin
 ├── sequence.LG27.bin
 ├── sequence.LG28.bin
 ├── sequence.LG29.bin
 ├── sequence.LG30.bin
 ├── sequence.LG31.bin
 ├── sequence.LG32.bin
 ├── sequence.LG33.bin
 ├── sequence.LG34.bin
 ├── sequence.LG35.bin
 ├── sequence.LG36.bin
 ├── sequence.LG37.bin
 ├── sequence.LG38.bin
 ├── sequence.LG39.bin
 ├── sequence.LG40.bin
 ├── sequence.LG41.bin
 ├── sequence.LG42.bin
 ├── sequence.LG43.bin
 ├── sequence.LG44.bin
 ├── sequence.LG45.bin
 ├── sequence.LG46.bin
 ├── sequence.LG47.bin
 ├── sequence.LG48.bin
 ├── sequence.LG49.bin
 ├── sequence.LG50.bin
    └── snpEffectPredictor.bin
 
3 directories, 55 files
```

最后，运行snpeff：

(snpeff) zengy@LiusServer:~/project/reseq\_C.auratus/work/Baiyu\_WCC\_30X\_GATK/03.Baiyu\_Specific\_SNP/final\$ java -jar /home/shared\_workspace/software/snpEff/snpEff.jar -v RCC final.specific.vcf.gz > final.specific.anno.vcf.gz

![](/images/suibi/软件安装-未命名图片-1.png)

![](/images/suibi/软件安装-未命名图片-2.png)
