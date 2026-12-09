---
title: "常用linux命令和序列操作"
description: "1.id简化"
pubDate: 2022-11-29
category: "实操记录"
tags: ["OneNote 随笔", "实操记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
1.id简化

```
awk '{if($0~/>/){sub(/\..*/, "", $0); print$0}else{print$0}}' file.fasta
```

awk -F " " '{if(\$0~/>/){\$0=\$1; print\$0}else{print\$0}}' GCF\_024679095.1\_ASM2467909v1\_genomic.fna > GCF\_024679095.1\_ASM2467909v1\_genomic\_simp.fna &

2.id变更

```
seqkit replace --ignore-case --kv-file final_rename.txt -p '^(\S+)'  --replacement "{kv}" Crab_Male_PromethION_simplify.fa  -o Crab_Male_PromethION_chr.fa
```

3.批量分割fastq.gz或fastq数据：(split\_fastq\_datas\_batch)

```
#!/bin/bash
#!/bin/bash

## set the work dir
work_dir=`pwd`
ref_genome=$1
list_sample_dir=(H30 H32 H33 H36 H37 H38 H40 H43 H44 H45 H46 H47 H48 H50 H51)
forsample_dir in${list_sample_dir[@]};
do
cd${sample_dir}
forfile in`ls*R1*.fastq.gz`;
do
a=${file}
done
forfile in`ls*R2*.fastq.gz`;
do
b=${file}
done

echo"mkdir ${work_dir}/${sample_dir}/split_datas &&""seqkit split2 -1 "${work_dir}/${sample_dir}/${a}" -2 "${work_dir}/${sample_dir}/${b}" -p 20 -O ${work_dir}/${sample_dir}/split_datas > ${work_dir}/${sample_dir}/split_datas.log 2>&1"
cd..
done>>split_datas_batch.sh
```

4.批量生成bwa命令（sam\_generate\_batch\_all.sh）。

```
#!/bin/bash

## set the work dir
work_dir=`pwd`
ref_genome=$1
list_sample_dir=(H30 H32 H33 H36 H37 H38 H40 H43 H44 H45 H46 H47 H48 H50 H51)
for sample_dir in${list_sample_dir[@]};## use loops to generate all samples' scripts
do
cd${sample_dir}
mkdirsam_files_merged
for file in`lssplit_datas/*_R1*.fastq.gz`
do
a=("${a[@]}"${file##*/})
done
for file in`lssplit_datas/*_R2*.fastq.gz`
do
b=("${b[@]}"${file##*/})
done
len_a=${#a[@]}
len_b=${#b[@]}
if[${len_a}-eq${len_b}];then
for((i=0;i<${len_a};i++));
do
j="`expr${i}+ 1`";
echo"nohup bwa mem -t 4 -M -R \"@RG\tID:${a[i]%_R1*}\tPU:${a[i]%_R1*}\tSM:${a[i]%_R1*}\tPL:ILLUMINA\tLB:${a[i]%_R1*}\" ${ref_genome} ${work_dir}/${sample_dir}/split_datas/${a[i]} ${work_dir}/${sample_dir}/split_datas/${b[i]} -o "${work_dir}/${sample_dir}/sam_files_merged/${a[i]%_R1*}_${j}.sam" >"${work_dir}/${sample_dir}/${a[i]%_R1*}_${j}.sam.log ' ';
done>>../sam_reseq_sperm_all.sh
fi
unseta;unsetb;
cd../
done
awk'{if(num==20){num=0;print $0"\nwait"} else{num++;print $0"\t&"}}'sam_reseq_sperm_all.sh >t
mvt  sam_reseq_sperm_all.sh
```

要筛选和统计比对到不同参考序列名称的reads数量，您可以使用以下命令：（错误~！！！！！！！）

```
samtools view example.sam | awk '$3=="chr1" {print $0}' | wc -l
## 如果要匹配的不是精确的字符串而是包含，或者多重包含，则是以下命令
samtools view example.sam | awk '$3~/chr1|chr2/ {print $0}' | wc -l
```

从sam文件中抽取不同参考基因组名称所对应的fastq序列id，随机抽一条，取最开始的即可

```
 samtools view R22317982-jjsw-b004-SR1-5_combined.sam  | awk '$3~/GWH/ {print $0}' | head -1 |cut -f1 > sika.id
 samtools view R22317982-jjsw-b004-SR1-5_combined.sam | awk '$3~/OU|CAJ/ {print $0}' |head -1 |cut -f1 > red.id
  samtools view R22317982-jjsw-b004-SR1-5_combined.sam | awk '$3=="*" {print $0}' |head -1 |cut -f1 > share.id
```

依据id从fastq序列中提取出对应id的fastq序列

```
  zcat ../R22317982-jjsw-b004-SR1-3_combined_R1.fastq.gz | grep -A3 'A00583:1034:HN7LHDSX3:2:1101:8811:1031' > sika.fastq &
  zcat ../R22317982-jjsw-b004-SR1-3_combined_R1.fastq.gz | grep -A3 'A00583:1034:HN7LHDSX3:2:1101:2853:1016' > red.fastq &
 zcat ../R22317982-jjsw-b004-SR1-3_combined_R1.fastq.gz | grep -A3 A00583:1034:HN7LHDSX3:2:1101:14127:1157' > share.fastq &

/home/yinglu/mule/reseq_sperm/red_deer/jjsw-b004/SR1-1/sam_files_merged.bak/blast/software/seqtk-1.3/seqtk subseq ../../R22317982-jjsw-b004-SR1-2_combined_R1.fastq.gz share.id > share_R1.fastq &

##序列批量重新命名
awk '{if(NR%4==1) {print "prefix_"(++i)} else print $0}' input.fastq > output.fastq

   sika=`cat sika.id`
   red=`cat red.id`
   share=`cat share.id`
 zcat ../R22317982-jjsw-b004-SR1-4_combined_R1.fastq.gz | grep -A3 $sika > sika.fastq &
```

如何查看linux某个目录的大小

```
du命令表示磁盘使用情况。您可以在终端中输入du -sh /dir来显示某个目录的大小，其中/dir是目录的路径。-s选项表示只显示总大小，-h选项表示以人类可读的格式显示（例如1K 234M 2G）。
```

fastq序列转fasta序列并且重命名

for循环：

```
for file in `ls *.fasta`;do echo "sed -i '1s/.*/>${file/.fasta/}/' $file";done > work.sh
bash work.sh
```

```
seqtk seq -A input_file.fastq > output_file.fasta
```

给sam文件转bam并且从bam文件中提取比对到不同参考序列标签的reads数，然后绘图

```
nohup gatk SortSam -I "$file" -O "$x"_sorted.bam --TMP_DIR "$x".tmp -SO coordinate >"$x"_sorted.bam.log 2>"$x"_sorted.bam.log.2
或者
samtools view -@8 -b R22317982-jjsw-b004-SR1-1_combined.sam > R22317982-jjsw-b004-SR1-1_combined.bam
```

cat chr |while read id;do grep \$id R22317982-jjsw-b004-SR1-2\_combined\_1k.coverage;done>R22317982-jjsw-b004-SR1-2\_combined\_1k.coverage\_chr

for file in \*.coverage;do awk '{if((\$3-\$2)!=1000){start=\$2;end=start+1000;diff=(\$3-\$2)/1000;dep=\$NF/diff;for(i=1;i<diff;i++){print \$1"\t"start"\t"end"\t"dep;start=end;end+=1000}print \$1"\t"\$3-1000"\t"\$3"\t"dep}else{print}}' \$file >\${file}\_z; sed -i '1i\Chr\tStart\tEnd\tDepth' \${file}\_z;done

可以使用awk命令将第一列为某个字符串的行的第二列进行字符串修改。假设需要将第一列为"foo"的行的第二列的"old\_string"替换为"new\_string"，则可以使用如下命令：

awk '\$1=="foo"{sub("old\_string", "new\_string", \$2)} 1' input\_file >output\_file

blast参数：

blastn -query input.fa -db ./index -evalue 1e-50 -outfmt 7 -num\_threads 6 -out out\_file

根据网页搜索结果，双端序列如果比对到了多个参考基因组序列，那么它们的FLAG值会同时满足以下两个条件12：

第二位为1，表示该序列是成对的（paired）

第十位为1，表示该序列有多个比对结果（multiple mapping）

**例如，一个****FLAG****值为****2145****的双端序列就表示它比对到了多个参考基因组序列****1**。

统计引物的长度

awk 'BEGIN{FS=OFS="\t"} NR==FNR{ map[\$1]=\$0; next } { for(i=1;i<=NF;i++) { for(j in map) { if(j ~ \$i) \$i=gensub(/[[:space:]]+\$/, "", "g", map[j]) } } print }' list\_pcr primer >output.txt

排序：

awk '{if(\$1>=50){print \$0}}' t | awk '{print \$2"\t"\$3}' | sort -k1,1V > chr\_pairs.txt

QUAL越大出错概率越小

获取所有文件的绝对路径：

ls datas/jjsw-b00{3,5}/\*/\*\_R1.fastq.gz | sed "s:^:`pwd`/:" >t

##如果一条read匹配到两个物种的共有序列上，它的比对记录通常会显示在多个参考序列的相同位置上。这种情况下，您需要检查比对记录中的“SA”（次要比对位置）列，这个列记录了次优的比对位置信息。如果一条read匹配到多个位置，那么这些位置都会在“SA”列中显示出来，您可以根据这些位置信息来判断这个read是否匹配到了两个物种的共有序列上。SA列以“XA：”开头

##bam文件合并

```
Samtools merge
```

1.统计共有序列的条数，做成excel表，同时也做只比对到一个物种的百分比占比。

2.提取三方序列，做blast比对。

```
## 统计比对到两方物种各自的reads数目以及共有reads数目
nohup awk 'BEGIN{count=0}{split($18, arr, ":"); if((arr[3] ~ /GWH/ && \$3 ~ /OU/) | (arr[3] ~ /OU/ && \$3 ~ /GWH/)) count++}END{print count}' R22317982-jjsw-b004-SR1-2_combined.sam > merged_mapped.lines &
## 统计比对到第一个物种的reads数目

##统计比对到第二个物种的reads数目
for file in `ls H*/sam_files_merged/*.sam`;do echo "nohup awk 'BEGIN{count=0}{split(\$18, arr, \":\"); if((arr[3] ~ /EAS/ && \$3 ~ /EAS/) || (arr[3] == \"\" && \$3 ~ /EAS/)) count++}END{print count}' ${file} > ${file%/*}/donkey_mapped.lines &";echo "nohup awk 'BEGIN{count=0}{split(\$18, arr,\":\"); if((arr[3] ~ /Eca/ && \$3 ~ /Eca/) || (arr[3] == \"\" && \$3 ~ /Eca/)) count++}END{print count}' ${file} > ${file%/*}/horse_mapped.lines &";echo "nohup awk 'BEGIN{count=0}{split(\$18, arr, \":\"); if((arr[3] ~ /Eca/ && \$3 ~ /EAS/) || (arr[3] ~ /EAS/ && \$3 ~ /Eca/)) count++}END{print count}' ${file} > ${file%/*}/merged_mapped.lines &";done>sum_donkey_horse_merged_mapped_reads.sh
##绘制三方各自比对上的饼图。
使用excel表将数据填充到表格里之后选择饼图即可绘制5个饼图出来
```

**sra****转化为****fastq**

当我们拿到了sra数据并不能直接使用，需要将其转为fastq文件。数据都拿到了，转化格式当然是很简单的事了，就是跑一行命令的事情。使用SRA Toolskit中的fastq-dump软件即可。值得注意地是如果数据是pair-end的格式最好加参数--split-3，这样对于一方有而另一方没有的reads就会单独放在一个文件里。

#sra -> fastq  
fastq-dump SRR1482463.sra --split-3 --gzip --defline-qual '+' -A filename -O outdir

**批量下载****SRA****数据（****EBI****）**

for file in `ls file\*.txt`;do (sed -n '2p' \$file | awk '{print \$3}' | awk -F ";" '{print \$1"\n"\$2}'); done > fq.txt

## step1-aspera.sh

cat fq.txt |while read id

do

ascp -QT -l 300m -P 33001 \

-i ~/miniconda3/etc/asperaweb\_id\_dsa.openssh \

era-fasp@\$id ./;

done

##

nohup bash step1-aspera.sh > step1-aspera.log &

两个物种参考基因组得到的vcf文件取差集

马参考基因组，样本序列（马的序列和驴的序列）比对，可以得到两个vcf，马马比得到的vcf如果这个位点有SNP，驴马比的vcf也有的话这个位点就不要，只要驴比马中有而马马比中没有的SNP，可以保存为驴的特有SNP文件，有sites文件或者vcf文件，工具可以用bcftools提取。

测序深度等相关

给bam文件进行排序

nohup samtools index R22317982-jjsw-b004-SR1-3\_combined\_sorted.bam >R22317982-jjsw-b004-SR1-3\_combined\_sorted.bam.index.log &

进行coverage的计算

```
nohup /home/software/deepTools-3.5.0/bin/bamCoverage -bs 1000 -b R22317982-jjsw-b004-SR1-2_combined_sorted.bam -of bedgraph -o R22317982-jjsw-b004-SR1-2_combined_1k.coverage &
```

##1 计算平均位点深度

for file in `ls \*.bam`;do echo "samtools depth -b ref.fa.bed \${file} > \${file/.bam/}\_bedbase\_depth.txt &";done > compute\_cov.sh

终止想要终止的对应的批量的进程

ps aux | grep "name" | awk '{print \$2}' | sed ':a;N;s/\n/ /g;ta'

上面会输出一行pid，然后kill -9 这些pid，就可以了

删除文件名中的数字和其左边的.

find . -type f -exec sh -c 'mv "\$0" "\$(echo "\$0" | sed "s/\.\([^.]\+\)\.\([0-9]\+\)\.\(.\*\)/.\1.\3/")"' {} \;

查看CPU信息（型号）

# cat /proc/cpuinfo | grep name | cut -f2 -d: | uniq -c

# cat /proc/cpuinfo | grep physical | uniq -c

总核数 = 物理CPU个数 X 每颗物理CPU的核数

总逻辑CPU数 = 总核数 X 线程数

查看CPU型号

cat /proc/cpuinfo | grep name | sort | uniq

查看物理CPU个数

cat /proc/cpuinfo| grep "physical id"| sort| uniq| wc -l

查看每个物理CPU中core的个数(即核数)

cat /proc/cpuinfo| grep "core id"| uniq|wc -l

查看逻辑CPU的个数

cat /proc/cpuinfo| grep "processor"|uniq| wc -l

如果只想知道总逻辑CPU数

lscpu

去除序列中的N

awk '/^>/ {print;next;} { gsub(/N+|n+/, ""); print }' input.fasta > output.fasta

给文件添加首行表头

sed -i '1i column1,column2,column3'

## 同步bam和bai文件时间戳

for bam in \*.bam; do

if [ -f "\$bam.bai" ]; then

touch -r "\$bam" "\$bam.bai"

fi

done

# awk修改序列名称

awk 'NR==FNR{a[\$1]=\$2;next}

NF==2{\$2=a[\$2]; print ">" \$2;next}

1' FS='\t' rename.txt FS='>' paddy\_fish.fa > genome.new.fa
