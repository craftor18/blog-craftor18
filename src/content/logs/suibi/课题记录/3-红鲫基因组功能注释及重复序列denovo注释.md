---
title: "3 红鲫基因组功能注释及重复序列denovo注释"
description: "1）重复序列denovo注释："
pubDate: 2023-10-23
category: "课题记录"
tags: ["OneNote 随笔", "课题记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
1）重复序列denovo注释：

软件：RepeatModeler、RepeatMasker

数据位置：liuodng@172.18.3.203:/home/liudong/zengy/reseq\_Carassius\_auratus\_red\_var/Repeat\_Annotation

步骤脚本：

BuildDatabase建库：nohup BuildDatabase -name C.auratus C.auratus.fa > BuildDatabase.log &

RepeatModeler预测建模： nohup RepeatModeler -database C.auratus -pa 4 -LTRStruct >& run.out &

RpeatMasker屏蔽重复序列：nohup RepeatMasker C.auratus.fa -lib C.auratus-families.fa -e rmblast -nolow -no\_is -norna -xsmall -s -gff -pa 10 > repeatmasker.log &

结果：

C.auratus.fa.out.gff：

![](/images/suibi/课题记录-未命名图片-6.png)

C.auratus.fa.out：

![](/images/suibi/课题记录-未命名图片-7.png)

C.auratus.fa.tbl：

![](/images/suibi/课题记录-未命名图片-8.png)

2）功能注释：eggnog
