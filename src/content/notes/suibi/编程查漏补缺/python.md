---
title: "python"
description: "\\\\init\\\\.py 文件是 Python 包系统中的重要组成部分，它们有两个主要作用："
pubDate: 2023-10-03
category: "编程查漏补缺"
tags: ["OneNote 随笔", "编程查漏补缺"]
draft: false
sample: false
source: "OneNote 随笔"
---
![](/images/suibi/编程查漏补缺-未命名图片-6.png)
![](/images/suibi/编程查漏补缺-未命名图片-1.png)
![](/images/suibi/编程查漏补缺-未命名图片.png)
![](/images/suibi/编程查漏补缺-未命名图片-0.png)
![](/images/suibi/编程查漏补缺-未命名图片-2.png)
![](/images/suibi/编程查漏补缺-未命名图片-3.png)
![](/images/suibi/编程查漏补缺-未命名图片-5.png)
![](/images/suibi/编程查漏补缺-未命名图片-4.png)
![](/images/suibi/编程查漏补缺-未命名图片-7.png)

\_\_init\_\_.py 文件是 Python 包系统中的重要组成部分，它们有两个主要作用：

1. 标识目录为 Python 包：

当 Python 解释器遇到包含 \_\_init\_\_.py 文件的目录时，会将该目录视为一个 Python 包，这允许你使用 import 语句导入该目录中的模块。

1. 初始化包：

当包被导入时，\_\_init\_\_.py 中的代码会自动执行，可用于设置包级变量、导入需要的子模块等。虽然这些文件只有简单的注释，但它们并不是真正"空的"。在 Python 3.3+ 版本中，即使没有 \_\_init\_\_.py 文件，目录也可以被视为包（称为"隐式命名空间包"），但在我们的项目中保留这些文件有以下好处：

* 兼容旧版 Python
* 明确表明目录是有意作为包使用的
* 可以在需要时添加初始化代码
* 提高 IDE 的代码补全和导航功能

如果未来需要在包初始化时执行一些代码（比如自动导入所有模块、设置日志等），可以直接在这些文件中添加相应代码，而不需要修改导入该包的其他代码。
