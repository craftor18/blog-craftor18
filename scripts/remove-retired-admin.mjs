// 旧的本地目录可能还留有已下线后台的生成文件；确保构建产物不会再发布后台。
import { rmSync } from 'node:fs';
rmSync(new URL('../dist/admin/', import.meta.url), { recursive: true, force: true });
