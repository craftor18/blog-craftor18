---
title: "记一次处理mamba的ld库bug"
description: "当报错："
pubDate: 2024-06-24
category: "实操记录"
tags: ["OneNote 随笔", "实操记录"]
draft: false
sample: false
source: "OneNote 随笔"
---
当报错：

zengy@LiusServer:~/miniforge3/lib\$ mamba info -e

Traceback (most recent call last):

File "/home/zengy/miniforge3/bin/mamba", line 7, in <module>

from mamba.mamba import main

File "/home/zengy/miniforge3/lib/python3.10/site-packages/mamba/mamba.py", line 44, in <module>

import libmambapy as api

File "/home/zengy/miniforge3/lib/python3.10/site-packages/libmambapy/\_\_init\_\_.py", line 7, in <module>

raise e

File "/home/zengy/miniforge3/lib/python3.10/site-packages/libmambapy/\_\_init\_\_.py", line 4, in <module>

from libmambapy.bindings import \* # noqa: F401,F403

ImportError: /home/zengy/miniforge3/lib/python3.10/site-packages/libmambapy/../../../libstdc++.so.6: version `GLIBCXX\_3.4.30' not found (required by /home/zengy/miniforge3/lib/python3.10/site-packages/libmambapy/../../../libmamba.so.2)

重新将系统用户的lib链接到mamba的lib下：

ln -s /usr/lib/x86\_64-linux-gnu/libstdc++.so.6 /home/zengy/miniforge3/lib/libstdc++.so.6

注：此方法需要linux系统本身的ld库版本没有缺失
