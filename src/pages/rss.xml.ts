import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE, SECTIONS } from '../site.config';
import { getPosts, postUrl } from '../utils/posts';
import { withBase } from '../utils/base';

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: SITE.title,
    description: SITE.description,
    // 子路径部署时频道链接也要带 base（条目链接已由 postUrl 带前缀）
    site: new URL(withBase('/'), context.site!),
    items: posts.slice(0, 50).map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.pubDate,
      link: postUrl(p),
      categories: [SECTIONS[p.section].name, p.data.category, ...p.data.tags],
    })),
    customData: `<language>zh-cn</language>`,
    trailingSlash: true,
  });
}
