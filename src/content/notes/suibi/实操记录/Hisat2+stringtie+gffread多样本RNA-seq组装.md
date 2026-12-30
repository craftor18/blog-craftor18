---
title: "Hisat2+stringtie+gffread多样本RNA-seq组装"
description: "目录：liudong@172.18.3.203:/home/liudong/zengy/Coilia\\nasus\\D\\sample\\cds\\construct"
pubDate: 2023-10-26
category: "实操记录"
tags: ["OneNote 随笔", "实操记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
目录：liudong@172.18.3.203:/home/liudong/zengy/Coilia\_nasus\_D\_sample\_cds\_construct

Step1:原始数据过滤，软件：fastp

bash脚本：

```
#!/bin/bash
source~/miniconda3/etc/profile.d/conda.sh
condaactivate genome
forfile in`ls*_1.raw.fastq.gz`;do
fastp-I $file  -o ${file/_1.raw.fastq.gz/}_clean_1.fastq.gz -I ${file/_1.raw.fastq.gz/}_2.raw.fastq.gz -O ${file/_1.raw.fastq.gz/}_clean_2.fastq.gz -w 8
done
```

![](/images/suibi/实操记录-未命名图片-3.png)

过滤后的数据（原数据已删除）

Step2：hisat2比对，软件：hisat2,

bash脚本：

```
#!/bin/bash
source~/miniconda3/etc/profile.d/conda.sh
condaactivate genome
data_dir=/home/liudong/zengy/Coilia_nasus_D_sample_cds_construct/01_input_datas/
ref_dir=/home/liudong/zengy/Coilia_nasus/Co0094818B.genome.fasta
forfile in`ls $data_dir/*clean*.gz`;do
sample_name_t=${file/_clean_1.fastq.gz/}
sample_name=${sample_name_t##*/}
echo"hisat2 -p 8 --dta --no-mixed -x "${ref_dir}" -1 "${sample_name_t}"_clean_1.fastq.gz -2 "${sample_name_t}"_clean_2.fastq.gz --no-unal -S ./"${sample_name}".sam 2>./"${sample_name}".summary.txt"
done>run.sh
nohupbash run.sh >run.sh.log &
```

wait

```
rmrun.sh run.sh.log
```

![](/images/suibi/实操记录-未命名图片-4.png)

图为生成的sam文件，可以转成bam文件，通过samtools。

sam转bam：

```
for file in `ls*.sam`;do(samtool sview -bS ${file} -o ${file/.sam/}.bam &);done
```

bam文件排序：

for file in `ls \*.bam`;do echo "samtools sort -@ 4 -o "../03\_stringtie/\${file}" "\${file}"";done>sort\_bam.sh

Step3 StringTie组装:

nohup bash stringtie.sh >stringtie.sh.log &

Step4 transcoder cds预测：

Step5 功能注释：数据库比对

无参转录组拼接：

我们可以先将拼接序列用BLAST比对nr以及swissprot蛋白数据库，然后提取其比对上的同源序列的位置来识别CDS，最后再通过TransDecoder的第一步和第三步来预测那些未比对上的序列的CDS

来自 [https://blog.csdn.net/m0_49960764/article/details/117357870（存档）](https://web.archive.org/web/20241209200656/https://blog.csdn.net/m0_49960764/article/details/117357870)

Transdecoder输出：

输出文件说明

创建了一个工作目录(例如transcripts.transdecoder\_dir /)来运行和存储管道的中间部分，其中包含：

1. longest\_orfs.pep: 满足最小长度标准的所有ORF，无论编码潜力如何。

2. longest\_orfs.gff3: 目标转录本中所有ORF的位置

3. longest\_orfs.cds: 所有检测到的ORF的核苷酸编码序列

4. longest\_orfs.cds.top\_500\_longest: top 500最长的ORF，用于训练编码序列的马尔可夫模型

5. hexamer.scores: 每个k-mer的对数似然分数（编码/随机）

6. longest\_orfs.cds.scores: 6个阅读框中每个ORF的对数似然和分数

7. longest\_orfs.cds.scores.selected: 根据评分标准选择的ORF的加入（如顶部所述）

01. transcripts.fasta.transdecoder.pep: 最终候选ORF的肽序列；删除较长ORF中的所有较短候选项

02. transcripts.fasta.transdecoder.cds: 最终候选ORF编码区的核苷酸序列

03. transcripts.fasta.transdecoder.gff3: 最终选定ORF的目标转录本中的位置

04. transcripts.fasta.transdecoder.bed: 描述ORF位置的bed格式文件，最适合使用GenomeView或IGV查看

————————————————

版权声明：本文为CSDN博主「生信技术」的原创文章，遵循CC 4.0 BY-SA版权协议，转载请附上原文出处链接及本声明。

原文链接：[https://blog.csdn.net/m0_49960764/article/details/117357870（存档）](https://web.archive.org/web/20241209200656/https://blog.csdn.net/m0_49960764/article/details/117357870)

![](/images/suibi/实操记录-未命名图片-5.png)
