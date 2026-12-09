---
title: "寻找SNP软件不同案例使用记录"
description: "(这里默认已经对基因组文件进行过建索引和建字典的过程。。。)"
pubDate: 2022-11-05
category: "实操记录"
tags: ["OneNote 随笔", "实操记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
(这里默认已经对基因组文件进行过建索引和建字典的过程。。。)

Step1 对双端数据R1、R2数据进行分割，如果不大可不分割，一般分割为20份足够

脚本：

```
$ mkdir split_datas && seqkit split2 -1 R1.fastq.gz -2 R2.fastq.gz -p 20 -O out_dir > split_datas.log 2>&1 &
```

Step2 使用bwa软件进行比对，批量生成脚本，示例如下：

批量生成比对脚本：

cat list\_fastq | while read id1 id2;do id3=\${id1##\*/};echo "nohup /home/software/bwa-mem2-2.2.1\_x64-linux/bwa-mem2 mem -t 4 -M -R \"@RG\\tID:\${id3/\_R1.fastq.gz/}\\tPU:\${id3/\_R1.fastq.gz/}\\tSM:\${id3/\_R1.fastq.gz/}\\tPL:ILLUMINA\\tLB:\${id3/\_R1.fastq.gz/}\" /home/yinglu/mule/reseq\_sperm/ref\_genomes/sika\_red\_merged.fa \${id1} \${id2} -o 01\_sam\_files/\${id3/\_R1.fastq.gz/}.sam > 01\_sam\_files/\${id3/\_R1.fastq.gz/}.log 2>&1";done>01\_bwa.sh

sam\_generate.sh

```
#!/bin/bash
for file in `ls split_datas/*_R1*.fastq.gz`
do
        a=("${a[@]}" ${file##*/})
done
for file in `ls split_datas/*_R2*.fastq.gz`
do
        b=("${b[@]}" ${file##*/})
done
len_a=${#a[@]}
len_b=${#b[@]}
if [ ${len_a} -eq ${len_b} ]; then
        for ((i=0;i<${len_a};i++))
                do
                        j="`expr ${i} + 1`";
                        echo "nohup bwa mem -t 4 -M -R \"@RG\tID:${a[i]%_R1*}\tPU:${a[i]%_R1*}\tSM:${a[i]%_R1*}\tPL:ILLUMINA\tLB:${a[i]%_R1*}\" /home/yinglu/mule/reseq_sperm/sika_deer_ref_genomes/sikaDeer_redDeer_merged_genome.fa split_datas/${a[i]} split_datas/${b[i]} -o " sam_files_merged/${a[i]%_R1*}_${j}.sam" >"${a[i]%_R1*}_${j}.sam.log ' 2>&1 &';
        done > sam_reseq_sperm_red_deer.sh
fi
```

```
$ bash sam_generate.sh2025-03-28
$ mkdir sam_files && nohup bash sam_reseq_sperm.sh > bwa_sample.log 2>&1 &
```

Step3 对bwa比对软件生成的sam文件进行排序，变成bam文件，gatk软件可以做到这一点

但是在排序之前还需要先验证一下sam文件，脚本如下：

```
$ mkdir sam_log && mv *.sam.log sam_log && cd sam_log
$ for file in *.sam.log;do echo $file; tail $file -n 1;done >sam.check
```

```
$ cd ../sam_files
$ for file in `ls *.sam`; do x=${file/.sam/}; echo "nohup gatk  ValidateSamFile --INPUT "$file"  >"$x".validate.log "; done >validate.sh
$ awk '{if(num==30){num=0;print} else{num++;print $0"\t&"}}' validate.sh >t
$ mv t validate.sh
$ sh validate.sh
$ mkdir validate_log
$ mv *.validate.log validate_log/
$ cd validate_log/
$ for file in `ls *.validate.log`; do echo "$file";egrep error $file; done >validate_check
```

## 从这里开始才是进行比对结果sam文件排序

```
$ for file in `ls *.sam`; do x=${file/.sam/}; echo "nohup gatk SortSam -I "$file" -O "$x"_sorted.bam --TMP_DIR "$x".tmp -SO coordinate >"$x"_sorted.bam.log 2>"$x"_sorted.bam.log.2 "; done >sort_sam.sh
$ awk '{c=$0"\n"c}END{print c}' sort_sam.sh >t
$ awk '{if(num==40){num=0;print} else{num++;print $0"\t&"}}' t > sort_sam.sh 
$ awk 'NR>1{print line}{line=$0}' sort_sam.sh > t
$ mv t sort_sam.sh
$ nohup sh sort_sam.sh > sort_sam.sh.log  2>&1 & 
$ mkdir sort_bam_log
$ mv *_sorted.bam.log sort_bam_log/
$ mv *_sorted.bam.log.2 sort_bam_log/
$ cd sort_bam_log
$ for file in `ls *.bam.log`; do echo $file;more $file; done >sort_check
$ for file in `ls *.bam.log.2`; do echo "$file";egrep Runtime.totalMemory $file; done >sort_check.2
```

Step4 标记重复序列去除，MarkDuplicates

```
$ for file in  *_sorted.bam; do echo "nohup gatk MarkDuplicates -I "$file" -O "$file".deduplicated -M "$file".deduplicated.metrics  2>"$file".deduplicated.log "; done >markDuplicates.sh
$ awk '{if(num==60){num=0;print} else{num++;print $0"\t&"}}' markDuplicates.sh >t
$ mv t markDuplicates.sh
$ nohup sh markDuplicates.sh >markDuplicates.sh.log 2>&1 &
```

```
$ mkdir markDuplicates_logs
$ mv *.deduplicated.log markDuplicates_logs
$ cd markDuplicates_logs
$ for file in `ls *.deduplicated.log`; do echo "$file";egrep Runtime.totalMemory $file; done >markDuplicates_check
```

gatk CreateSequenceDictionary --REFERENCE

Step5 进行变异检测，使用gatk的Haplotypecaller程序进行，参数需要注意是单倍体还是二倍体

但是在此之前，我们需要对去除过重复的bam文件进行建立索引

```
$ for file in `ls *_sorted.bam.deduplicated`; do echo "nohup samtools index "$file" > "$file".index.log " ; done >index.sh
$ awk '{if(num==20){num=0;print} else{num++;print $0"\t&"}}' index.sh >t
$ mv t index.sh
$ echo "wait" >> index.sh
$ echo "echo 'index.sh done'" >> index.sh
$ nohup sh index.sh >index.sh.log 2>&1 &
```

这些工作做完后，就可以开始调用gatk的程序来call SNP了，要注意参考基因组别选错了，要对应好基因组文件

```
$ for file in `ls *_sorted.bam.deduplicated`; do x=${file/_sorted.bam.deduplicated/}; echo "nohup gatk HaplotypeCaller --pcr-indel-model CONSERVATIVE --sample-ploidy 1 -ERC GVCF -R  target_genome.fa -I "$file" -O "$x".gvcf >"$x".gvcf.log 2>"$x".gvcf.log.2"; done >gvcf.sh
## 整理脚本运行与结果日志整理
$ awk '{if(num==40){num=0;print} else{num++;print $0"\t&"}}' gvcf.sh >t
$ mv t gvcf.sh
$ nohup sh gvcf.sh >gvcf.sh.log 2>>gvcf.sh.log 2>&1 &
$ mkdir gvcf_log
$ mv *.gvcf.idx gvcf_log/
$ mv *.gvcf.log  gvcf_log/
$ mv *.gvcf.log.2 gvcf_log/
$ cd gvcf_log/
$ for file in `ls ./*.gvcf.log.2`; do echo $file; tail -2 $file; done >gvcf_check
```

Step6 得到gvcf文件之后的处理，即postgvcf，主要过程是合并gvcf转vcf然后过滤并筛选需要的SNP或者INDEL，筛选完之后就是挑选出纯合的SNP位点，应该是1/1 、0/0、 这种，还有AF，AN等等一些条件筛选。

## 首先对拆分比对call SNP得到的gvcf文件进行合并，使用gatk的CombineGVCFs软件

```
#!/bin/bash
Ref_genome="../../../EASv4_EquCabv3_merged.fa"
echo 'gatk CombineGVCFs \' > combine.sh
echo '-R' ${Ref_genome} '\' >> combine.sh
for i in `ls *.gvcf`;
do
        echo '--variant '${i}' \' >> combine.sh;
done
echo '-O all_sample.gvcf' >> combine.sh;
```

```
$ bash combine_generate.sh
$ nohup bash combine.sh > combine_gvcf.log 2>&1 &
```

#合并完gvcf文件之后利用gatk的GenotypeGVCFs软件进行vcf文件的生成

```
$ gatk GenotypeGVCFs -R ../../../ -V test.g.vcf -O test.vcf
```

#接下来就是一系列对vcf文件进行过滤操作，得到最终的原始 vcf文件

```
$ perl /home/yinglu/pl/liyalin/vcf/filter_snp_arouond_indel_in_n_bps.pl MAT_combine_self_raw.vcf 5 > MAT_self_combine_get_snp.raw.vcf &
$ perl /home/yinglu/pl/liyalin/SnpFilterByDistance.pl MAT_self_combine_get_snp.raw.vcf 6 >MAT_self_combine_raw.vcf &
$  nohup gatk SelectVariants -select-type SNP -V ${file} -O "${x}"_SNPraw.vcf
$ nohup gatk VariantFiltration --filter-expression 'QD < 2.0 || MQ < 40.0 || FS > 60.0 || SOR > 3.0 || MQRankSum < -12.5 || ReadPosRankSum < -8.0' --filter-name Filter -V "${file}" -O "${file/raw.vcf/}".filteredMarked.vcf > "${file/raw.vcf/}".filteredMarked.vcf.log 2>&1 &
$ nohup gatk SelectVariants --exclude-filtered true -V "${file}" -O "${file/.filteredMarked.vcf/}".filtered.vcf > "${file/.filteredMarked.vcf/}".filtered.vcf.log 2>&1 &
$ nohup vcftools --max-missing 1 --maf 0.05 --recode --recode-INFO-all --vcf "${file}" --out "${file/.filtered.vcf/}".vcf >"${file/.filtered.vcf/}".recode.vcf.log 2>&1 &
```

#最后是纯合SNP位点的提取

使用一个自编的python脚本： alle\_1.py

```
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
## 过滤经过硬过滤和软过滤之后的vcf文件，过滤出所有位点为纯合SNP的行，输入文件为vcf文件，输出vcf文件用于后续画图
importargparse
importcsv 
importgzip
fromshutil importSameFileError
# add scripts function description
parser =argparse.ArgumentParser(description="Select the homozygous snp from the input filtered vcf file")
# add parser line to the scripts
parser.add_argument("-v","--vcf",action="store",required=True,help="Input VCF file. Should be a multisample vcf, though it should theoretically work with a single sample.")
parser.add_argument("-o","--out",action="store",required=True,help="Output filename")
parser.add_argument("-g","--gzip",action="store_true",required=False,help="Set if the VCF is gzipped.")
# add args position
args =parser.parse_args()
# read the vcf and the output file
vcf_in =args.vcf
out_name =args.out
# if the file is the gz file 
ifargs.gzip:
opener =gzip.open
else:
opener =open
# open the file and filtering file
withopener(vcf_in,'r')astsvin:
tsvin =csv.reader(tsvin,delimiter='\t')
# add output file headers，like #CHROM #pos and all Sample names
forrow intsvin:
## skip the comment line
ifany('##'instrings forstrings inrow):
continue
# add the headers line
ifany('#CHROM'instrings forstrings inrow):
withopen(out_name,"w")asf2:
forcol inrow:
line =""
line +=col
f2.write(str(line)+"\t")
f2.write("\n")
continue
# locate the info col
info =row[7]
# locate the sample name col
sample_names =row[9:]
# split the info col
list_info =info.split(";")
# init a dic attribute and a list
dic_info ={}
homo_list =[]
# trans the list into dic for info col 
forcol inlist_info:
if("="incol):
dic_info[col.split("=")[0]]=col.split("=")[1]
# add genotypes into list homo_list
forsample insample_names:
homo_list.append(sample.split(":")[0])
if((homo_list[0]=="1/1"orhomo_list[0]=="1|1")and(homo_list.count(homo_list[0])==len(homo_list))):
# split the info col to find the AF attribute
if('AF'indic_info.keys()):
# test if the AF equal 1
if(str(dic_info['AF'])=="1"):
# write the needed row into out_name file
# and print the number of 1|1
print(homo_list[0])
withopen(out_name,"a")asf2:
forcol inrow:
line =""
line +=col
f2.write(str(line)+"\t")
f2.write("\n")
```

使用方法：

```
$ python allele_1.py -v MAT_oppo_combine_SNP.vcf  -o MAT_oppo_combine_SNP_homo.vcf > MAT_oppo_combine_allele_1.log 2>&1 &
```

统计比对到参考基因组的不同物种的比率，因为参考基因组是马和驴的混合参考，所以需要从sam文件中提取EAS和Eca的含量以及\*的含量，分别代表比对到驴和马以及两个都有的标志，可以通过r或者excel来画图。

## sam文件的一些统计操作

#1 统计比对率和总reads数（单独的参考基因组）

```
for file in `ls *.sam`;do echo "samtools view -@8 -b "${file}" > "${file/.sam/}".bam &";done > sam_to_bam.sh        #将sam文件转换为bam二进制文件 
nohup bash sam_to_bam.sh > sam_to_bam.sh.log 2>&1 &

for file in `ls *.bam`;do echo "samtools flagstat "${file}" > "${file/.bam/}".tax &"; done > bam_stat.sh          #将从bam文件中提取比对信息，生成tax统计结果文件
bash bam_stat.sh > bam_stat.sh.log 2>&1 &

for file in `ls *.tax`;do echo "awk '{if(NR==1) print }' "${file}" | awk '{print \$1}' >> all_reads_num.txt"; done >stat_reads.sh     #从tax文件中提取fastq序列数据中总的reads数
for file in `ls *.tax`;do echo "awk '{if(NR==5) print }' "${file}" | awk '{print \$1}' >> all_map_num.txt"; done >stat_map.sh        #从tax文件中提取比对到参考基因组上的reads数
bash stat_reads.sh
bash stat_map.sh
 
awk 'BEGIN{sum=0}{sum+=$1}END{print sum}' test1.log
```

合并：

nohup cat \*.sam|grep 'GWH' | awk '{print \$3}' > meihua.list 2>&1 & #其余不同比对情况类似(错误)

批量做法：

```
For sample_dir in `ls -d */`;
do 
cd $sample_dir/sam_files_merged;
nohup cat *.sam | sed '/@/d' | awk -F"\t" '{print $3}' | grep --color=auto 'GWH' > meihua.list 2>&1 &
nohup cat *.sam | sed '/@/d' | awk -F"\t" '{print $3}' | grep --color=auto 'OU343' > malu1.list 2>&1 &
nohup cat *.sam | sed '/@/d' | awk -F"\t" '{print $3}' | grep --color=auto 'CAJVBL' > malu2.list 2>&1 &
nohup cat *.sam | sed '/@/d' | awk -F"\t" '{print $3}' | grep --color=auto '*' > together.list 2>&1 &
cd ../../;
done
```

## 合并sam文件：

header=

files=`ls \*.sam| awk ' {printf ("%s",\$0" ")} END {printf (" \n")}'`

output=out.sam

(grep ^@ \$header; for f in \$files; do grep -v ^@ \$f; done) > \$output

##经过gatk标准流程得到gvcf一系列文件之后

## 将MAT和PAT中所有符合合并条件的gvcf文件合并

## 合并条件：1）来源相同，即MAT和PAT只能和来自相同文件夹的合并，2）参考基因组相同，即马往驴身上贴的只能和马往驴身上贴的文件合并，其余同理，马驴，驴马，马马，驴驴这四种合并方式

**GATK****之骡子不同来源序列分别比对检测变异流程（重测序数据）**

# step1 建立单独的gvcf\_file文件夹，将所有该样本的MAT和PAT的gvcf文件以及idx文件移动进去

```
mkdir gvcf_file
mv *.gvcf gvcf_file/ 
cd gvcf_file/
```

# step2 将同一类型可以合并的文件的文件名分别取出

```
ls MAT*self.gvcf > MAT_self_combine_gvcf_name.txt
ls MAT*oppo.gvcf > MAT_oppo_combine_gvcf_name.txt
ls PAT*self.gvcf > PAT_self_combine_gvcf_name.txt
ls PAT*oppo.gvcf > PAT_oppo_combine_gvcf_name.txt
 
sed -i -e 's/^/-V /g' MAT_self_combine_gvcf_name.txt
sed -i -e 's/^/-V /g' MAT_oppo_combine_gvcf_name.txt
sed -i -e 's/^/-V /g' PAT_self_combine_gvcf_name.txt
sed -i -e 's/^/-V /g' PAT_oppo_combine_gvcf_name.txt
 
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' MAT_self_combine_gvcf_name.txt > MAT_self_combine_gvcf_name.list
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' MAT_oppo_combine_gvcf_name.txt > MAT_oppo_combine_gvcf_name.list
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' PAT_self_combine_gvcf_name.txt > PAT_self_combine_gvcf_name.list
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' PAT_oppo_combine_gvcf_name.txt > PAT_oppo_combine_gvcf_name.list
```

# step3 生成合并gvcf文件的脚本，按染色体拆分合并方便多线程（标红为需要MAT和PAT不同的参考修改）

```
MAT_self_combine_gvcf=`cat MAT_self_combine_gvcf_name.list`
MAT_oppo_combine_gvcf=`cat MAT_oppo_combine_gvcf_name.list`
PAT_self_combine_gvcf=`cat PAT_self_combine_gvcf_name.list`
PAT_oppo_combine_gvcf=`cat PAT_oppo_combine_gvcf_name.list`
 
mkdir MAT PAT
X1=`seq 31`
Y1=("${X1[@]}"" X")
X2=`seq -w 31`
Y2=("${X2[@]}"" X")
for i in ${Y2[@]}; do echo "nohup gatk CombineGVCFs -R /home/yinglu/mule/binned_reads/genome_files/donkey_ref_genome.fa "${MAT_self_combine_gvcf}" -L EAS_Chr"${i}" -O MAT/MAT_self_combine_chr"${i}".merged.gvcf >MAT_self_combine_"${i}".gvcf.log"; done > MAT_self_combine_gvcf_bychr.sh
for i in ${Y1[@]}; do echo "nohup gatk CombineGVCFs -R /home/yinglu/mule/binned_reads/genome_files/horse_ref_genome.fa "${MAT_oppo_combine_gvcf}" -L Eca-chr_"${i}" -O MAT/MAT_oppo_combine_chr"${i}".merged.gvcf >MAT_oppo_combine_"${i}".gvcf.log"; done > MAT_oppo_combine_gvcf_bychr.sh
for i in ${Y1[@]}; do echo "nohup gatk CombineGVCFs -R /home/yinglu/mule/binned_reads/genome_files/horse_ref_genome.fa "${PAT_self_combine_gvcf}" -L Eca-chr_"${i}" -O PAT/PAT_self_combine_chr"${i}".merged.gvcf >PAT_self_combine_"${i}".gvcf.log"; done > PAT_self_combine_gvcf_bychr.sh
for i in ${Y2[@]}; do echo "nohup gatk CombineGVCFs -R /home/yinglu/mule/binned_reads/genome_files/donkey_ref_genome.fa "${PAT_oppo_combine_gvcf}" -L EAS_Chr"${i}" -O PAT/PAT_oppo_combine_chr"${i}".merged.gvcf >PAT_oppo_combine_"${i}".gvcf.log"; done > PAT_oppo_combine_gvcf_bychr.sh
```

# step4 合并脚本 删除中间脚本 运行合并gvcf文件脚本

```
cat *bychr.sh > gvcf_combine_by_chr.sh 
rm *_bychr.sh
awk '{if(num==20){num=0;print} else{num++;print $0"\t&"}}' gvcf_combine_by_chr.sh >t
mv t  gvcf_combine_by_chr.sh
 
nohup sh gvcf_combine_by_chr.sh > gvcf_combine_by_chr.sh.log 2>&1 &
```

# step5 检测变异，生成vcf文件，即生成基因型文件（这一步变成vcf了）

```
cd MAT 
X1=`seq 31`
Y1=("${X1[@]}"" X")
X2=`seq -w 31`
Y2=("${X2[@]}"" X")
for i in ${Y2[@]}; do echo "nohup gatk GenotypeGVCFs -R /home/yinglu/mule/binned_reads/genome_files/donkey_ref_genome.fa -V MAT_self_combine_chr"${i}".merged.gvcf -O MAT_self_combine_chr"${i}".genotype.vcf >MAT_self_combine_chr"${i}".genotype.vcf.log &"; done >MAT_self_combine_chr_genotype.sh
for i in ${Y1[@]}; do echo "gatk GenotypeGVCFs -R /home/yinglu/mule/binned_reads/genome_files/horse_ref_genome.fa -V MAT_oppo_combine_chr"${i}".merged.gvcf -O MAT_oppo_combine_chr"${i}".genotype.vcf >MAT_oppo_combine_chr"${i}".genotype.vcf.log &"; done >MAT_oppo_combine_chr_genotype.sh
# 合并脚本
cat *_genotype.sh > gvcf_combine_genotype_all.sh
rm *_genotype.sh
#运行脚本
nohup sh gvcf_combine_genotype_all.sh > gvcf_combine_genotype_all.sh.log 2>&1 &
# 合并变异型
ls *self*genotype.vcf > all_genotype_self.txt
ls *oppo*genotype.vcf > all_genotype_oppo.txt
sed -i -e 's/^/-I /g' all_genotype_self.txt
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' all_genotype_self.txt > all_genotype_self.list
sed -i -e 's/^/-I /g' all_genotype_oppo.txt
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' all_genotype_oppo.txt > all_genotype_oppo.list
all_genotype_self=`cat all_genotype_self.list`
all_genotype_oppo=`cat all_genotype_oppo.list`
# 合并vcf文件生成原始vcf文件，单个样本的母本或父本self或oppo，跟自己比，跟对向比的分别生成。
gatk MergeVcfs ${all_genotype_self} -O MAT_combine_self.raw.vcf > MAT_combine_self.raw.vcf.log 2>&1 &
gatk MergeVcfs ${all_genotype_oppo} -O MAT_combine_oppo.raw.vcf > MAT_combine_oppo.raw.vcf.log 2>&1 &
 
 
##PAT
cd ../PAT
X1=`seq 31`
Y1=("${X1[@]}"" X")
X2=`seq -w 31`
Y2=("${X2[@]}"" X")
for i in ${Y1[@]}; do echo "gatk GenotypeGVCFs -R /home/yinglu/mule/binned_reads/genome_files/horse_ref_genome.fa -V PAT_self_combine_chr"${i}".merged.gvcf -O PAT_self_combine_chr"${i}".genotype.vcf >PAT_self_combine_chr"${i}".genotype.vcf.log &"; done >PAT_self_combine_chr_genotype.sh
for i in ${Y2[@]}; do echo "gatk GenotypeGVCFs -R /home/yinglu/mule/binned_reads/genome_files/donkey_ref_genome.fa -V PAT_oppo_combine_chr"${i}".merged.gvcf -O PAT_oppo_combine_chr"${i}".genotype.vcf >PAT_oppo_combine_chr"${i}".genotype.vcf.log &"; done >PAT_oppo_combine_chr_genotype.sh
cat *_genotype.sh > gvcf_combine_genotype_all.sh
rm *_genotype.sh
 
nohup sh gvcf_combine_genotype_all.sh > gvcf_combine_genotype_all.sh.log 2>&1 &
 
ls *self*genotype.vcf > all_genotype_self.txt
ls *oppo*genotype.vcf > all_genotype_oppo.txt
sed -i -e 's/^/-I /g' all_genotype_self.txt
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' all_genotype_self.txt > all_genotype_self.list
sed -i -e 's/^/-I /g' all_genotype_oppo.txt
awk ' {printf ("%s",$0" ")} END {printf (" \n")}' all_genotype_oppo.txt > all_genotype_oppo.list
all_genotype_self=`cat all_genotype_self.list`
all_genotype_oppo=`cat all_genotype_oppo.list`
 
gatk MergeVcfs ${all_genotype_self} -O PAT_combine_self.raw.vcf > PAT_combine_self.raw.vcf.log 2>&1 &
gatk MergeVcfs ${all_genotype_oppo} -O PAT_combine_oppo.raw.vcf > PAT_combine_oppo.raw.vcf.log 2>&1 &
```

# step6 对最终合并的vcf文件进行过滤，每个样本应该有四个合并的，分别是PAT\_self、PAT\_oppo、MAT\_self、MAT\_oppo。

```
## 先进行师姐的过滤
#过滤掉indel附近的snp(5+1个碱基以内)
perl /home/yinglu/pl/liyalin/vcf/filter_snp_arouond_indel_in_n_bps.pl MAT_combine_self.raw.vcf 5 > MAT_self_combine_get_snp.raw.vcf &
perl /home/yinglu/pl/liyalin/vcf/filter_snp_arouond_indel_in_n_bps.pl MAT_combine_oppo.raw.vcf 5 > MAT_oppo_combine_get_snp.raw.vcf &
perl /home/yinglu/pl/liyalin/vcf/filter_snp_arouond_indel_in_n_bps.pl PAT_combine_self.raw.vcf 5 > PAT_self_combine_get_snp.raw.vcf &
perl /home/yinglu/pl/liyalin/vcf/filter_snp_arouond_indel_in_n_bps.pl PAT_combine_oppo.raw.vcf 5 > PAT_oppo_combine_get_snp.raw.vcf &
 
#去掉相隔距离在6个bp之内的snp
perl /home/yinglu/pl/liyalin/SnpFilterByDistance.pl MAT_self_combine_get_snp.raw.vcf 6 >MAT_self_combine_raw.vcf &
perl /home/yinglu/pl/liyalin/SnpFilterByDistance.pl MAT_oppo_combine_get_snp.raw.vcf 6 >MAT_oppo_combine_raw.vcf &
perl /home/yinglu/pl/liyalin/SnpFilterByDistance.pl PAT_self_combine_get_snp.raw.vcf 6 >PAT_self_combine_raw.vcf &
perl /home/yinglu/pl/liyalin/SnpFilterByDistance.pl PAT_oppo_combine_get_snp.raw.vcf 6 >PAT_oppo_combine_raw.vcf &
rm *_get_snp.raw.vcf
 
## 硬过滤
# 提取出SNP
for file in `ls *_combine_raw.vcf`; do x=${file/_raw.vcf/}; echo "nohup gatk SelectVariants -select-type SNP -V ${file} -O "${x}"_SNPraw.vcf >"${x}"_SNPraw.vcf.log 2>&1 &"; done >selectSNP.sh
sh selectSNP.sh
 
rm *_combine_raw.vcf 
# 设置过滤标记，gatk标记硬过滤
for file in `ls *_SNPraw.vcf`; do echo "nohup gatk VariantFiltration --filter-expression 'QD < 2.0 || MQ < 40.0 || FS > 60.0 || SOR > 3.0 || MQRankSum < -12.5 || ReadPosRankSum < -8.0' --filter-name Filter -V "${file}" -O "${file/raw.vcf/}".filteredMarked.vcf > "${file/raw.vcf/}".filteredMarked.vcf.log 2>&1 &"; done > hard_filter.sh
sh hard_filter.sh
# 挑选出符合条件的SNP
for file in `ls *.filteredMarked.vcf`; do echo "nohup gatk SelectVariants --exclude-filtered true -V "${file}" -O "${file/.filteredMarked.vcf/}".filtered.vcf > "${file/.filteredMarked.vcf/}".filtered.vcf.log 2>&1 &"; done > select_filteredSNP.sh
sh select_filteredSNP.sh
# 对每个群体进行软过滤
 
for file in `ls *.filtered.vcf`; do echo "nohup vcftools --max-missing 1 --maf 0.05 --recode --recode-INFO-all --vcf "${file}" --out "${file/.filtered.vcf/}".vcf >"${file/.filtered.vcf/}".recode.vcf.log 2>&1 &"; done >soft_filtered.sh
sh soft_filtered.sh
# 筛选符合纯合SNP条件的行
python allele_1.py -v MAT_oppo_combine_SNP.vcf  -o MAT_oppo_combine_SNP_homo.vcf > MAT_oppo_combine_allele_1.log 2>&1 &
python allele_1.py -v MAT_self_combine_SNP.vcf  -o MAT_self_combine_SNP_homo.vcf > MAT_self_combine_allele_1.log 2>&1 &
python allele_1.py -v PAT_oppo_combine_SNP.vcf  -o PAT_oppo_combine_SNP_homo.vcf > PAT_oppo_combine_allele_1.log 2>&1 &
python allele_1.py -v PAT_self_combine_SNP.vcf  -o PAT_self_combine_SNP_homo.vcf > PAT_self_combine_allele_1.log 2>&1 &
```

# 扩展：将vcf文件转换成map文件，方便用cmplot的r包画染色体SNP密度图

```
plink --vcf MAT_oppo_combine_SNP.vcf.recode.vcf --recode --allow-extra-chr  --double-id  --out map/MAT_oppo_combine_SNP.vcf.recode
plink --file MAT_oppo_combine_SNP.vcf.recode --geno 0.02 --recode --allow-extra-chr --double-id --out MAT_oppo_combine_SNP.vcf.recode_temp
plink --file MAT_oppo_combine_SNP.vcf.recode_temp --maf 0.01 --hwe 1e-5 --mind 0.02 --recode --double-id --allow-extra-chr  --out MAT_oppo_combine_SNP.vcf.recode_final
plink --file MAT_oppo_combine_SNP.vcf.recode --freq --missing --hardy --allow-extra-chr --double-id --out MAT_oppo_combine_SNP.vcf.recode_re_final 
plink --file  MAT_oppo_combine_SNP.vcf.recode_final --double-id --allow-extra-chr  --indep-pairwise 50 10 0.2 
plink --file MAT_oppo_combine_SNP.vcf.recode_final --recode  --extract plink.prune.in --allow-extra-chr --double-id   --out MAT_oppo_combine_SNP.vcf.recode_re1
```

```
plink --vcf MAT_self_combine_SNP.vcf.recode.vcf --recode --allow-extra-chr  --double-id  --out map/MAT_self_combine_SNP.vcf.recode
plink --file MAT_self_combine_SNP.vcf.recode --geno 0.02 --recode --allow-extra-chr --double-id --out MAT_self_combine_SNP.vcf.recode_temp
plink --file MAT_self_combine_SNP.vcf.recode_temp --maf 0.01 --hwe 1e-5 --mind 0.02 --recode --double-id --allow-extra-chr  --out MAT_self_combine_SNP.vcf.recode_final
plink --file MAT_self_combine_SNP.vcf.recode --freq --missing --hardy --allow-extra-chr --double-id --out MAT_self_combine_SNP.vcf.recode_re_final 
plink --file  MAT_self_combine_SNP.vcf.recode_final --double-id --allow-extra-chr  --indep-pairwise 50 10 0.2 
plink --file MAT_self_combine_SNP.vcf.recode_final --recode  --extract plink.prune.in --allow-extra-chr --double-id   --out MAT_self_combine_SNP.vcf.recode_re1
```

```
plink --vcf PAT_oppo_combine_SNP.vcf.recode.vcf --recode --allow-extra-chr  --double-id  --out map/PAT_oppo_combine_SNP.vcf.recode
plink --file PAT_oppo_combine_SNP.vcf.recode --geno 0.02 --recode --allow-extra-chr --double-id --out PAT_oppo_combine_SNP.vcf.recode_temp
plink --file PAT_oppo_combine_SNP.vcf.recode_temp --maf 0.01 --hwe 1e-5 --mind 0.02 --recode --double-id --allow-extra-chr  --out PAT_oppo_combine_SNP.vcf.recode_final
plink --file PAT_oppo_combine_SNP.vcf.recode --freq --missing --hardy --allow-extra-chr --double-id --out PAT_oppo_combine_SNP.vcf.recode_re_final 
plink --file  PAT_oppo_combine_SNP.vcf.recode_final  --double-id --allow-extra-chr --indep-pairwise 50 10 0.2 
plink --file PAT_oppo_combine_SNP.vcf.recode_final --recode  --extract plink.prune.in --allow-extra-chr --double-id   --out PAT_oppo_combine_SNP.vcf.recode_re1
```

```
plink --vcf PAT_self_combine_SNP.vcf.recode.vcf --recode --allow-extra-chr  --double-id  --out map/PAT_self_combine_SNP.vcf.recode
plink --file PAT_self_combine_SNP.vcf.recode --geno 0.02 --recode --allow-extra-chr --double-id --out PAT_self_combine_SNP.vcf.recode_temp
plink --file PAT_self_combine_SNP.vcf.recode_temp --maf 0.01 --hwe 1e-5 --mind 0.02 --recode --double-id --allow-extra-chr  --out PAT_self_combine_SNP.vcf.recode_final
plink --file PAT_self_combine_SNP.vcf.recode --freq --missing --hardy --allow-extra-chr --double-id --out PAT_self_combine_SNP.vcf.recode_re_final 
plink --file  PAT_self_combine_SNP.vcf.recode_final --double-id --allow-extra-chr  --indep-pairwise 50 10 0.2 
plink --file PAT_self_combine_SNP.vcf.recode_final --recode  --extract plink.prune.in --allow-extra-chr --double-id   --out PAT_self_combine_SNP.vcf.recode_re1
```

NCBI下载的一头驴和一头马的比对参考基因组

##获取数据

wget -c -t 0 -O ./SRR22242808.sra <https://sra-pub-run-odp.s3.amazonaws.com/sra/SRR22242808/SRR22242808>

wget -c -t 0 -O ./ERR10286473.sra <https://sra-pub-run-odp.s3.amazonaws.com/sra/ERR10286473/ERR10286473>

# 拆分sra数据，将其转变为fastq格式，双端测序

nohup fastq-dump ERR10286473.sra --split-3 --gzip --defline-qual '+' -A H001 -O ./ > H001.log & #马

nohup fastq-dump SRR22242808.sra --split-3 --gzip --defline-qual '+' -A D001 -O ./ > D001.log & #驴

# bwa比对

和螃蟹158个样类似，

#sam转bam

## bam去重

## 生成gvcf

##生成vcf

过滤、筛选、注释。。。。。

##又从网上分别下载了15头驴和15头马 的wgs数据，这次采用snakemake方式跑流程

##snakemakefile如下：

```
importos
importyaml
```

```
# Load configuration from config.yaml
config_file =snakemake.configfile
```

```
withopen(config_file)asf:
config =yaml.safe_load(f)
```

```
samples_dir =config["samples_dir"]
output_dir =config["output_dir"]
reference_file =config["reference_genome"]
# Get the list of sample names from the input fastq.gz files
samples =[]
forfile inos.listdir(samples_dir):
iffile.endswith("_1.fastq.gz"):
sample =file.replace("_1.fastq.gz","")
samples.append(sample)
```

```
rule bwa_map:
input:
fastq1=f"{samples_dir}/{{sample}}_1.fastq.gz",
fastq2=f"{samples_dir}/{{sample}}_2.fastq.gz",
ref=f"{reference_file}"
output:
sam=f"{output_dir}/mapped_reads/{{sample}}.sam"
shell:
"""
        /home/software/bwa-mem2-2.2.1_x64-linux/bwa-mem2 mem -R '@RG\\tID:{wildcards.sample}\\tLB:{wildcards.sample}\\tPL:illumina\\tSM:{wildcards.sample}' {input.ref} {input.fastq1} {input.fastq2} -o {output.sam}
        """
```

```
rule sort_sam:
input:
sam=f"{output_dir}/mapped_reads/{{sample}}.sam"
output:
sorted_bam=f"{output_dir}/sorted_reads/{{sample}}.bam"
shell:
"""
        gatk SortSam -I {input.sam} -O {output.sorted_bam} -SO coordinate
        """
```

```
rule mark_duplicates:
input:
bam=f"{output_dir}/sorted_reads/{{sample}}.bam"
output:
marked_bam=f"{output_dir}/marked_duplicates/{{sample}}.bam",
metrics=f"{output_dir}/marked_duplicates/{{sample}}.metrics"
shell:
"""
        gatk MarkDuplicates -I {input.bam} -O {output.marked_bam} -M {output.metrics}
        """
```

```
rule index_bam:
input:
bam=f"{output_dir}/marked_duplicates/{{sample}}.bam"
output:
bai=f"{output_dir}/marked_duplicates/{{sample}}.bam.bai"
shell:
"""
        samtools index {input.bam} {output.bai}
        """
```

```
rule haplotype_caller:
input:
bam=f"{output_dir}/marked_duplicates/{{sample}}.bam",
ref=f"{reference_file}"
output:
gvcf=f"{output_dir}/gvcf/{{sample}}.g.vcf"
shell:
"""
        gatk HaplotypeCaller -I {input.bam} -O {output.gvcf} -R {input.ref} -ERC GVCF --pcr-indel-model CONSERVATIVE
        """
```

```
# Rest of the rules remain the same...
rule combine_gvcfs:
input:
gvcfs=expand(f"{output_dir}/gvcf/{{sample}}.g.vcf",sample=samples),
ref=f"{reference_file}"
output:
combined_gvcf=f"{output_dir}/combined.g.vcf"
shell:
"""
        gatk CombineGVCFs -R {input.ref} {" -V ".join(input.gvcfs)} -O {output.combined_gvcf}
        """
```

```
rule genotype_gvcfs:
input:
combined_gvcf=f"{output_dir}/combined.g.vcf",
ref=f"{reference_file}"
output:
vcf=f"{output_dir}/vcf/{{sample}}.vcf"
shell:
"""
        gatk GenotypeGVCFs -R {input.ref} -V {input.combined_gvcf} -O {output.vcf}
        """
```

```
rule clean_up:
input:
expand(f"{output_dir}/vcf/{{sample}}.vcf",sample=samples),
f"{output_dir}/combined.g.vcf",
f"{output_dir}/marked_duplicates/*.bam",
f"{output_dir}/marked_duplicates/*.bam.bai",
f"{output_dir}/sorted_reads/*.bam",
f"{output_dir}/sorted_reads/*.bam.bai",
f"{output_dir}/mapped_reads/*.bam",
f"{output_dir}/mapped_reads/*.sam"
shell:
"""
        rm -rf {output_dir}/marked_duplicates/*.bam
        rm -rf {output_dir}/marked_duplicates/*.bam.bai
        rm -rf {output_dir}/sorted_reads/*.bam
        rm -rf {output_dir}/sorted_reads/*.bam.bai
        rm -rf {output_dir}/mapped_reads/*.bam
        rm -rf {output_dir}/mapped_reads/*.sam
        """
```

```
rule all:
input:
expand(f"{output_dir}/vcf/{{sample}}.vcf",sample=samples)
```

命令：(wd: /data/yinglu/15\_WGS\_HD\_reseq)

nohup snakemake --snakefile call\_snp\_horse.snakefile --configfile config\_horse.yaml --cores 5 --jobs 5 all > call\_snp\_horse.log &

nohup snakemake --snakefile call\_snp\_donkey.snakefile --configfile config\_donkey.yaml --cores 5 --jobs 5 all > call\_snp\_donkey.log &

nohup snakemake --snakefile call\_snp.snakefile --configfile config.yaml --cores 5 --jobs 5 all > call\_snp.log

158个螃蟹二代测序callSNP过程记录

##给参考基因组建索引

nohup /home/software/bwa-mem2-2.2.1\_x64-linux/bwa-mem2 index crab\_genome.LG.fasta > crab\_genome\_bwa\_index.log &

##生成比对命令存储

Importos

importargparse

#定义命令行参数

parser=argparse.ArgumentParser(description='GenerateBWAcommandsforpaired-endsequencingdata')

parser.add\_argument('--folder',dest='folder\_path',type=str,required=True,

help='Pathtothefoldercontainingsequencingdatafiles')

parser.add\_argument('--ref',dest='ref\_genome\_path',type=str,required=True,

help='Paththereferencegenomefile')

parser.add\_argument('--sam',dest='out\_sam\_file\_path',type=str,required=True,

help='Paththebwaoutsamfile')

args=parser.parse\_args()

ifnotos.path.exists(args.out\_sam\_file\_path):

#如果不存在，则使用os.makedirs()方法创建目录

os.makedirs(args.out\_sam\_file\_path)

print(f'目录{args.out\_sam\_file\_path}已创建')

else:

print(f'目录{args.out\_sam\_file\_path}已存在')

#读取文件夹中的所有文件

files=os.listdir(args.folder\_path)

#生成样品列表

sample\_list=[]

forfileinfiles:

#检查文件名是否符合格式要求

if'clean\_1.fq.gz'infile:

#获取样品名

sample\_name=file[:4]

ifsample\_namenotinsample\_list:

sample\_list.append(sample\_name)

#生成BWA命令

withopen("01\_bwa.sh",'w')asf:

forsampleinsample\_list:

fwd\_file=f'{args.folder\_path}/{sample}\_clean\_1.fq.gz'

rev\_file=f'{args.folder\_path}/{sample}\_clean\_2.fq.gz'

output\_file=f'{args.out\_sam\_file\_path}/{sample}.sam'

bwa\_cmd=f'/home/software/bwa-mem2-2.2.1\_x64-linux/bwa-mem2mem-t4-M-R"@RG\\tID:{sample}\\tPU:{sample}\\tSM:{sample}\\tPL:ILLUMINA\\tLB:{sample}"{args.ref\_genome\_path}{fwd\_file}{rev\_file}-o{output\_file}>{output\_file}.log'

f.write(bwa\_cmd+"\n")

print("bwa比对脚本生成完毕")

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' 01\_bwa.sh >t

mv t 01\_bwa.sh

#运行bwa比对

nohup bash 01\_bwa.sh > 01\_bwa.sh.log &

## sam 排序to bam(在sam存放路径下)

for file in `ls \*.sam`; do x=\${file/.sam/}; echo "nohup gatk SortSam --java-options \"-Xmx8g\" -I "\$file" -O "\$x"\_sorted.bam --TMP\_DIR "\$x".tmp -SO coordinate >"\$x"\_sorted.bam.log 2>"\$x"\_sorted.bam.log.2 "; done >sort\_sam.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' sort\_sam.sh > t

mv t sort\_sam.sh

nohup bash sort\_sam.sh > sort\_sam.sh.log &

# 验证bam文件

for file in `ls \*.bam`; do x=\${file/.sam/}; echo "nohup gatk ValidateSamFile -I "\$file" >"\$x".validate.log "; done >bam\_validate.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' bam\_validate.sh > t

mv t bam\_validate.sh

nohup bash bam\_validate.sh > bam\_validate.log &

#检查validate.log

#是否等于158

tail \*.validate.log |grep error |wc -l

#去除重复序列（markduplicate）

for file in \*\_sorted.bam; do echo "nohup gatk MarkDuplicates --java-options \"-Xmx8g\" -I "\$file" -O "\$file".deduplicated -M "\$file".deduplicated.metrics 2>"\$file".deduplicated.log "; done >markDuplicates.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' markDuplicates.sh >t

mv t markDuplicates.sh

#整理结果文件

![](/images/suibi/实操记录-未命名图片.png)

##不管用什么方法，整理成上面文件夹格式方便查看

##下一步，建立输入的deduplicated bam的文件夹，后续用来call SNP

mkdir input\_deduplicated\_bam\_files

mv raw\_out\_files/\*.deduplicated raw\_out\_files/\*.metrics input\_deduplicated\_bam\_files/

# 建立索引，创建参考基因组字典文件。。。

nohup gatk CreateSequenceDictionary --REFERENCE crab\_genome.LG.fasta > crab\_genome\_gatk\_dic\_index.log &

# 给所有去出过重复序列的deuplicated.bam建立索引，使用samtools index

for file in `ls \*\_sorted.bam.deduplicated`; do echo "nohup samtools index "\$file" > "\$file".index.log " ; done >index.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' index.sh >t

mv t index.sh

nohup bash index.sh > index.sh.log &

## call SNP 开始，分样本call完得到gvcf之后应该是对gvcf进行合并以避免区域的一些缺失或者重复，然后再依据gvcf得到最终的vcf并且进行过滤最终得到两个群体，一个是雌性一个是雄性群体的两个vcf文件，然后进行后续分析。。。

## 第一步，生成每个单样本的gvcf文件（gvcf.sh）

for file in `ls \*\_sorted.bam.deduplicated`; do x=\${file/\_sorted.bam.deduplicated/};mkdir -p ../final\_gvcf/\$x.tmp;echo "nohup gatk HaplotypeCaller --java-options \"-Xmx64g\" --tmp-dir ../final\_gvcf/\${x}.tmp -stand-call-conf 30 --pcr-indel-model CONSERVATIVE -ERC GVCF -R /data/yinglu/crab\_202305/ref\_genome/crab\_genome.LG.fasta -I "\$file" -O ../final\_gvcf/"\$x".gvcf >../final\_gvcf/"\$x".gvcf.log 2>../final\_gvcf/"\$x".gvcf.log.2"; done >gvcf.sh

awk '{if(num==30){num=0;print} else{num++;print \$0"\t&"}}' gvcf.sh > t

mv t gvcf.sh

nohup bash gvcf.sh > gvcf.sh.log &

##对不同群体分别合并gvcf文件得到vcf文件

在final\_gvcf下：

ls -1 \*.gvcf |awk '{print i\$0}' i=`pwd`'/' > ../gvcf\_list

在上一级目录：

vim combine\_gvcfs\_bash\_generate.sh

```

Ref\_genome="/data/yinglu/crab\_202305/ref\_genome/crab\_genome.LG.fasta"

echo 'gatk CombineGVCFs \' > combine.sh

echo '-R' ${Ref\_genome} '\' >> combine.sh

cat gvcf\_list | while read i;

do

echo '--variant '${i}' \' >> combine.sh;

done

echo '-O vcf/all\_sample.g.vcf.gz' >> combine.sh;

```

nohup bash combine.sh  > combine.sh.log &

deepvariant软件

1、call SNP需要的文件和命令：

```
#!/bin/bash
BIN_VERSION=1.5.0
INPUT_DIR=${PWD}/input
OUTPUT_DIR=${PWD}/output
mkdir -p ${OUTPUT_DIR}
for file in `ls input/*.bam`;do echo "docker run -v ${INPUT_DIR}:/input -v ${OUTPUT_DIR}:/output google/deepvariant:${BIN_VERSION} /opt/deepvariant/bin/run_deepvariant --model_type=WGS --ref=/input/donkey_horse_merged.fasta --reads=/${file} --output_vcf=/output/${file##*/}.vcf --output_gvcf=/output/${file##*/}.g.vcf.gz --intermediate_results_dir /output/${file##*/}_intermediate_results_dir --num_shards=12";done>work.sh
```

2、通过gatk从vcf文件中得到SNP位点的vcf文件：

#列出所有需要提取SNP的vcf文件

ls -d \$PWD/dv\_output/\*.vcf >list\_dv\_vcf

#生成提取SNP的脚本，利用的软件是gatk的SelectVariants

cat list\_dv\_vcf | while read vcf;do echo "gatk SelectVariants -R /home/yinglu/mule/reseq\_sperm/ref\_genomes/donkey\_horse\_merged.fa -V \$vcf -O \${vcf/.vcf/}.SNP.vcf --select-type SNP";done > dv\_select\_SNP.sh

3、bam文件检查：

for file in `ls \*.bam`;do echo "samtools flagstat -@ 30 \$file > \${file}.stat & ";done > bam\_stat.sh

4、﻿QD这个值描述的实际上就是单位深度的变异质量值，也可以理解为是对变异质量值的一个归一化，QD越高一般来说变异的可信度也越高 ，一般QD>2

可以看到，gvcf文件也分两种，一种是-erc gvcf ，另一种是 -erc bp\_resolution,这两种gvcf文件的区别在于前一种gvcf文件记录非突变位点的时候，以块的形式来记录，而后一种gvcf文件则是对非突变和突变位点一视同仁，前一种方式是为了有效的压缩文件的行数和大小，对后续的分析没有影响，因此这里推荐使用前一种gvcf文件。

那么为什么要使用gvcf文件而不是vcf文件呢？这里主要的原因在于多个样本的vcf文件进行合并的时候，需要区分./.和0/0的情况，./.是未检出的基因型，而0/0是未突变的基因型，如果仅使用普通的vcf文件进行合并，那么就无法区分这两种情况，进而对合并结果产生偏差。实际上，我们也可以直接将gvcf文件和vcf文件使用bcftools merge进行merge，但是这样拿到的结果会有偏差，因为vcf文件没有未突变的位点的情况。

RNA-seq callSNP批量化记录

工作路径：/home/yinglu/mule/reseq\_sperm/rna\_seq\_mule

## 1 编写生成STAR比对的python脚本：

STAR\_generate.py：

```
importos
importargparse
# 定义命令行参数
parser =argparse.ArgumentParser(description='Generate STAR commands for paired-end sequencing data')
parser.add_argument('--folder',dest='folder_path',type=str,required=True,
help='Path to the folder containing sequencing data files')
parser.add_argument('--ref',dest='ref_genome_path',type=str,required=True,
help='Path the reference genome file')
parser.add_argument('--sam',dest='out_sam_file_path',type=str,required=True,
help='Path the star out sam file')
args =parser.parse_args()
ifnotos.path.exists(args.out_sam_file_path):
# 如果不存在，则使用os.makedirs()方法创建目录
os.makedirs(args.out_sam_file_path)
print(f'目录 {args.out_sam_file_path} 已创建')
else:
print(f'目录 {args.out_sam_file_path} 已存在')
# 读取文件夹中的所有文件
files =os.listdir(args.folder_path)
# 生成样品列表
sample_list =[]
forfile infiles:
# 检查文件名是否符合格式要求
if'1.clean.fq.gz'infile:
# 获取样品名
sample_name =file[:2]
ifsample_name notinsample_list:
sample_list.append(sample_name)
# 生成BWA命令
withopen("01_STAR.sh",'w')asf:
forsample insample_list:
fwd_file =f'{args.folder_path}/{sample}_1.clean.fq.gz'
rev_file =f'{args.folder_path}/{sample}_2.clean.fq.gz'
output_file =f'{args.out_sam_file_path}/{sample}.sam'
star_cmd =f'nohup STAR --runThreadN 4 --genomeDir {args.ref_genome_path} --twopassMode Basic --outSAMattributes  NH HI AS nM NM MD jM jI MC --outSAMattrRGline ID:{sample} PU:{sample} SM:{sample} PL:ILLUMINA LB:{sample} --outSAMmultNmax -1 --outSAMmapqUnique 60 --sjdbOverhang 149 --readFilesCommand zcat --readFilesIn {fwd_file} {rev_file} --outFileNamePrefix {args.out_sam_file_path}/{sample}_ > {args.out_sam_file_path}/{sample}_star.log'
f.write(star_cmd+"\n")
print("star比对脚本生成完毕")
```

```
###
```

```
## 2 使用python脚本生成STAR比对脚本，批量提交
```

终端下：

python STAR\_generate.py --folder /home/yinglu/mule/reseq\_sperm/rna\_seq\_mule/raw\_datas/X101SC23020285-Z01/X101SC23020285-Z01-F001/00.CleanData/ --ref /home/yinglu/mule/reseq\_sperm/ref\_genomes/horse\_star\_index/ --sam ref\_is\_horse\_out\_sam\_files

mv 01\_STAR.sh 01\_ref\_is\_horse\_STAR.sh

python STAR\_generate.py --folder /home/yinglu/mule/reseq\_sperm/rna\_seq\_mule/raw\_datas/X101SC23020285-Z01/X101SC23020285-Z01-F001/00.CleanData/ --ref /home/yinglu/mule/reseq\_sperm/ref\_genomes/donkey\_star\_index/ --sam ref\_is\_donkey\_out\_sam\_files

mv 01\_STAR.sh 01\_ref\_is\_donkey\_STAR.sh

##后面进行一些添加&符号的工作，保证后台运行，awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}} 文件名 > t

mv t 文件名

nohup bash 01\_ref\_is\_donkey\_STAR.sh >01\_ref\_is\_donkey\_STAR.sh.log &

nohup bash 01\_ref\_is\_horse\_STAR.sh>01\_ref\_is\_horse\_STAR.sh.log &

## 3 将生成的sam文件转换为bam

首先整理出所有sam文件和需要的sam文件如下结构图所示（通过不断mv和rename生成，删除中间文件）

![](/images/suibi/实操记录-未命名图片-0.png)

## 4 将bam文件通过gatk程序去除重复序列和callSNP

# 验证bam文件

for file in `ls \*.bam`; do x=\${file/.sam/}; echo "nohup gatk ValidateSamFile -I "\$file" >"\$x".validate.log "; done >bam\_validate.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' bam\_validate.sh > t

mv t bam\_validate.sh

nohup bash bam\_validate.sh > bam\_validate.log &

分donkey和horse两种ref的脚本

```
$ for file in `ls *_sorted.bam.deduplicated`; do echo "nohup samtools index "$file" > "$file".index.log " ; done >index.sh
```

## 参考基因组为马：

for file in `ls \*horse\_sorted.bam.deduplicated`; do x=\${file/\_sorted.bam.deduplicated/};mkdir -p ../final\_gvcf/\$x.tmp;echo "nohup gatk HaplotypeCaller --java-options \"-Xmx64g\" --tmp-dir ../final\_gvcf/\${x}.tmp -stand-call-conf 30 --pcr-indel-model CONSERVATIVE -ERC GVCF -R /home/yinglu/mule/reseq\_sperm/ref\_genomes/horse\_genome.fa -I "\$file" -O ../final\_gvcf/"\$x".gvcf >../final\_gvcf/"\$x".gvcf.log 2>../final\_gvcf/"\$x".gvcf.log.2"; done >gvcf\_horse.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' gvcf\_horse.sh > t

mv t gvcf\_horse.sh

##参考基因组为驴：

for file in `ls \*donkey\_sorted.bam.deduplicated`; do x=\${file/\_sorted.bam.deduplicated/};mkdir -p ../final\_gvcf/\$x.tmp;echo "nohup gatk HaplotypeCaller --java-options \"-Xmx64g\" --tmp-dir ../final\_gvcf/\${x}.tmp -stand-call-conf 30 --pcr-indel-model CONSERVATIVE -ERC GVCF -R /home/yinglu/mule/reseq\_sperm/ref\_genomes/donkey\_genome.fa -I "\$file" -O ../final\_gvcf/"\$x".gvcf >../final\_gvcf/"\$x".gvcf.log 2>../final\_gvcf/"\$x".gvcf.log.2"; done >gvcf\_donkey.sh

awk '{if(num==40){num=0;print} else{num++;print \$0"\t&"}}' gvcf\_donkey.sh > t

mv t gvcf\_donkey.sh

bash上面两个gvcfsh，得到gvcf文件之后

## 转vcf文件

只分别将ABCD四组的合并了，即A\_donkey.vcf A\_horse.vcf这种。。
