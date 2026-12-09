---
title: "leetcode"
description: "1.掷骰子等于目标和的方法数"
pubDate: 2023-10-24
category: "编程查漏补缺"
tags: ["OneNote 随笔", "编程查漏补缺"]
draft: false
sample: false
source: "OneNote 随笔"
---
![](/images/suibi/编程查漏补缺-未命名图片-27.png)

1.掷骰子等于目标和的方法数

递归枚举算法python代码：

![](/images/suibi/编程查漏补缺-未命名图片-24.png)

2、求一个整数的惩罚数

![](/images/suibi/编程查漏补缺-未命名图片-25.png)

代码：

```
class Solution:
    def punishmentNumber(self, n: int) -> int:
        def dfs(s: str, pos: int, tot: int, target: int) -> bool:
            if pos == len(s):
                return tot == target
            sum = 0
            for i in range(pos, len(s)):
                sum = sum * 10 + int(s[i])
                if sum + tot > target:
                    break
                if dfs(s, i + 1, sum + tot, target):
                    return True
            return False
        res = 0
        for i in range(1, n + 1):
            if dfs(str(i * i), 0, 0, i):
                res += i * i
        return res
```

![](/images/suibi/编程查漏补缺-未命名图片-26.png)
