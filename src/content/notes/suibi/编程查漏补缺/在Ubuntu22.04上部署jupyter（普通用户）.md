---
title: "在Ubuntu22.04上部署jupyter（普通用户）"
description: "使用云服务器的时候往往是多人用一台服务器，而每个人的权限不一定都拥有root权限，因此防火墙的问题就不好解决。如果想要通过本地使用服务器的jupyter notebook就会有…"
pubDate: 2025-01-04
category: "编程查漏补缺"
tags: ["OneNote 随笔", "编程查漏补缺"]
draft: false
sample: false
source: "OneNote 随笔"
---
使用云服务器的时候往往是多人用一台服务器，而每个人的权限不一定都拥有root权限，因此防火墙的问题就不好解决。如果想要通过本地使用服务器的jupyter notebook就会有些困难，本文整理网上教程同时自己也实践了一下。

第一步，使用miniforge安装jupyter内核，创建名为jupyter的虚拟环境：

```
mamba create -n jupyterlab -c conda-forge -c bioconda -c anaconda -y jupyter
```

第二步，激活环境后，在python3解释器中键入如下代码，生成密码：

```
(jupyterlab) zengy@LiusServer:~$ python3
Python 3.13.1 | packaged by conda-forge | (main, Dec  5 2024, 21:23:54) [GCC 13.3.0] on linux
Type "help", "copyright", "credits" or "license" for more information.
>>> from jupyter_server.auth import passwd;
>>> passwd()
Enter password:
Verify password:
'【已隐藏的密码哈希】'
>>> quit()
```

第三步，通过root账户开放jupyter默认端口8888，本人使用的ubuntu22.04 linux系统版本，安装的ufw命令用于管理防火墙，然后默认不用888端口，不安全，改成8022端口。

```
root@LiusServer:~# sudo ufw allow 8022
```

第四步，配置用户家目录下的配置文件如下：（~/.jupyter/jupyter\_lab\_config.py）

```
c.ServerApp.allow_remote_access = True
c.ServerApp.ip = '10.220.4.10'
# 启动时不自动打开浏览器 
c.ServerApp.open_browser = False
c.LabServerApp.open_browser = False
c.ExtensionApp.open_browser = False
c.LabApp.open_browser = False
c.ServerApp.password_required = True
# 添加刚刚生成的密钥
c.ServerApp.password = '【已隐藏的密码哈希】'
# 根据个人需要修改端口号
c.ServerApp.port = 8022    # 这里建议别用常用端口
```

第5步，启动！

```
jupyter notebook
```

**设置开机****自启动**

我们这里使用screen命令配合root账户使用service服务将jupyter-lab设置为开机自启。

首先，在/home/zengy目录下创建一个脚本，用于激活 Conda 虚拟环境并启动 Jupyter Lab。

```
nano /home/zengy/start_jupyter.sh
```

在其中添加如下内容：

```
#!/bin/bash
# 加载 Conda 环境
source /home/zengy/miniforge3/etc/profile.d/conda.sh
mamba activate omicverse
# 启动 Jupyter Lab
/home/zengy/miniforge3/envs/omicverse/bin/jupyter-lab --config=/home/zengy/.jupyter/jupyter_lab_config.py --no-browser
```

随后切换到root账户，添加 jupyter.service 到 /etc/systemd/system/ 目录

```
sudo nano /etc/systemd/system/jupyter_screen.service
```

在其中添加如下内容：

```
[Unit]
Description=Start Jupyter Lab in Screen
After=network.target
[Service]
Type=forking
User=zengy
Group=zengy
WorkingDirectory=/home/zengy
# 使用 screen 启动 Jupyter Lab
ExecStart=/usr/bin/screen -dmS jupyter /home/zengy/start_jupyter.sh
ExecStop=/usr/bin/screen -S jupyter -X quit
Restart=always
RestartSec=10
[Install]
WantedBy=multi-user.target
```

随后，应用配置并启用服务

```
sudo systemctl daemon-reload
sudo systemctl start jupyter_screen.service
sudo systemctl status jupyter_screen.service
# 开机自动启动
sudo systemctl enable jupyter_screen.service
```

然后就可以浏览器打开 `http://10.220.4.10:8022/`（内网地址，仅示例）

输入在配置文件passwd()中设置好的密码，就可以进入jupyterlab工作台了！
