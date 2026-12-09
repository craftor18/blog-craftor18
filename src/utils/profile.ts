import type { ImageMetadata } from 'astro';
import raw from '../data/profile.json';
import { withBase } from './base';

/**
 * 站点头像与个人资料（后台「⚙️ 站点设置 → 👤 头像与个人资料」可改，保存后提交到 src/data/profile.json）。
 *
 * 头像统一放在 src/assets/avatar/：构建时由 astro:assets 按实际显示尺寸压成 AVIF/WebP，
 * 所以后台上传再大的图片，访客下载的也只是几 KB 的小图。
 * 也兼容 public/images/uploads/ 里的图片（原样输出）和 https:// 外链。
 */
const local = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/avatar/*.{jpg,jpeg,png,webp,avif,gif,svg,JPG,JPEG,PNG,WEBP,AVIF,GIF,SVG}',
  { eager: true },
);
const fallback = local['/src/assets/avatar/default.jpg']!.default;

type Data = { name?: string; bio?: string; avatar?: string };
const data = raw as Data;

/** 后台存的值可能是 /src/assets/avatar/x.webp、src/assets/avatar/x.webp、URL 编码过的中文名、/images/uploads/x.png 或外链 */
function resolve(v: string | undefined): ImageMetadata | string {
  const s = (v ?? '').trim();
  if (!s) return fallback;
  if (/^https?:\/\//i.test(s)) return s;
  let p = s.replace(/^\.?\/*/, '/');
  try { p = decodeURI(p); } catch { /* 保持原样 */ }
  const hit = local[p] ?? local[s];
  if (hit) return hit.default;
  if (p.startsWith('/src/')) {
    console.warn(`[profile] 找不到头像文件 ${s}，已改用默认头像`);
    return fallback;
  }
  return withBase(p); // public/ 下的图片
}

export const PROFILE = {
  name: data.name?.trim() || 'ZY',
  bio: data.bio?.trim() || '',
  avatar: resolve(data.avatar),
};
