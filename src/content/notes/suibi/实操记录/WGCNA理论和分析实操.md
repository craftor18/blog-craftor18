---
title: "WGCNA理论和分析实操"
description: "1、mad值：一个数据集中每个数据点到其中位数的绝对差的中位数的数值，在基因中体现为每个基因应当具有一个mad值，可依据此筛选mad值大的基因用于WGCNA分析。"
pubDate: 2023-10-23
category: "实操记录"
tags: ["OneNote 随笔", "实操记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
![](/images/suibi/实操记录-未命名图片-2.png)

1、mad值：一个数据集中每个数据点到其中位数的绝对差的中位数的数值，在基因中体现为每个基因应当具有一个mad值，可依据此筛选mad值大的基因用于WGCNA分析。

keep\_data <- data[order(apply(data,1,mad), decreasing = T)[1:5000],]

2、选择sts最佳值

3、网络构建与保存

4、遍历module计算节点保存导入cytoscape

**加权基因共表达网络分析 (WGCNA, Weighted correlation network analysis)是用来描述不同样品之间基因关联模式的系统生物学方法，可以用来鉴定高度****协同变化****的基因集, 并根据基因集的内连性和基因集与表型之间的关联鉴定候补生物标记基因或治疗靶点。**

**该分析方法旨在寻找协同表达的基因模块(module)，并探索基因网络与关注的表型之间的关联关系，以及网络中的核心基因。**

**适用于复杂的数据模式，推荐5组(或者15个样品)以上的数据。一般可应用的研究方向有：不同器官或组织类型发育调控、同一组织不同发育调控、非生物胁迫不同时间点应答、病原菌侵染后不同时间点应答**

![](/images/suibi/实操记录-未命名图片-1.png)
