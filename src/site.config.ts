// 站点配置：默认值写在这里，后台「⚙️ 站点设置」保存的 src/data/site.json 会覆盖它们。
// 后台没填（空字符串 / 缺字段）时自动回退到默认值，避免保存一次就让页面空掉。
import raw from './data/site.json';

type NavCfg = { label?: string; show?: boolean; more?: boolean };
type SiteData = {
  title?: string; titleEn?: string; subtitle?: string; description?: string; since?: string;
  github?: string; email?: string; pageSize?: number;
  hero?: { kicker?: string; phrases?: string[]; primaryLabel?: string; secondaryLabel?: string };
  announcement?: { enabled?: boolean; level?: string; text?: string; link?: string; linkLabel?: string };
  nav?: Record<string, NavCfg>;
  quests?: { icon?: string; title?: string; desc?: string; link?: string }[];
  theme?: { defaultScene?: string; linkStart?: boolean; swordFx?: boolean; particles?: boolean };
  footer?: { tagline?: string; powered?: string; showLicense?: boolean };
  about?: { intro?: string; skills?: string[] };
  visitorMap?: { intro?: string; homeLabel?: string; homeLat?: number | string; homeLon?: number | string; mapmyvisitorsId?: string };
  scenes?: Record<string, { label?: string; avatar?: string; banner?: string }>;
  mascotImage?: string;
  guild?: { intro?: string; guestbookUrl?: string; friends?: { name?: string; url?: string; desc?: string; icon?: string }[] };
};
const data = raw as SiteData;
const str = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.trim() : d);
const num = (v: unknown, d: number) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? n : d; };
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => x != null && x !== '') : []);

export const SITE = {
  title: str(data.title, 'ZYの生信笔记'),
  titleEn: str(data.titleEn, 'ZY · Bioinfo Notes'),
  /** 首页横幅副标题 */
  subtitle: str(data.subtitle, '生物信息学 · 学习笔记 · 工作日志'),
  /** 建站日期（侧栏「运行天数」从这天算起） */
  since: /^\d{4}-\d{2}-\d{2}$/.test(String(data.since ?? '')) ? String(data.since) : '2026-12-01',
  description: str(data.description, '一个生物信息学学习笔记与工作日志小站 —— 记录序列、代码与每天的一点点进步。'),
  author: 'ZY',
  githubUser: 'craftor18',
  lang: 'zh-CN',
  locale: 'zh_CN',
  github: str(data.github, 'https://github.com/craftor18'),
  email: str(data.email, ''),
  pageSize: Math.max(2, Math.min(50, Math.round(num(data.pageSize, 8)))),
};

const heroPhrases = list(data.hero?.phrases).map(String);
export const HERO = {
  kicker: str(data.hero?.kicker, 'LINK START · Bioinfo × Daily Log'),
  phrases: heroPhrases.length ? heroPhrases : ['Link Start！今天从一条 read 开始攻略 ✨'],
  primaryLabel: str(data.hero?.primaryLabel, '🧬 进入学习笔记'),
  secondaryLabel: str(data.hero?.secondaryLabel, '📓 查看工作日志'),
};

export const ANNOUNCEMENT = {
  enabled: bool(data.announcement?.enabled, false) && !!str(data.announcement?.text, ''),
  level: ['info', 'quest', 'warning'].includes(String(data.announcement?.level)) ? String(data.announcement?.level) : 'info',
  text: str(data.announcement?.text, ''),
  link: str(data.announcement?.link, ''),
  linkLabel: str(data.announcement?.linkLabel, '查看'),
};

export const SCENES = [
  { key: 'aincrad', name: '晴空', short: '晴空', color: '#f59e0b', color2: '#38bdf8' },
  { key: 'kirito', name: '夜蓝', short: '夜蓝', color: '#3b82f6', color2: '#0f172a' },
  { key: 'asuna', name: '暖红', short: '暖红', color: '#e11d48', color2: '#f8fafc' },
  { key: 'alo', name: '林间', short: '林间', color: '#8b5cf6', color2: '#34d399' },
  { key: 'ggo', name: '旷野', short: '旷野', color: '#d97706', color2: '#65a30d' },
  { key: 'underworld', name: '暮金', short: '暮金', color: '#ca8a04', color2: '#1d4ed8' },
] as const;
export type SceneKey = (typeof SCENES)[number]['key'];

/** 后台上传的图片路径 → 站内地址（/images/uploads/… 或外链）；空则返回 '' */
const imgPath = (v: unknown) => {
  const s0 = typeof v === 'string' ? v.trim() : '';
  if (!s0) return '';
  if (/^https?:\/\//i.test(s0)) return s0;
  return s0.replace(/^\/?public\//, '/').replace(/^(?!\/)/, '/');
};
/** 每个场景的显示名、头像、横幅图（都在后台「站点内容与外观 → 场景图片」里上传；没传就用默认） */
export const SCENE_ART = SCENES.map((sc) => {
  const c = data.scenes?.[sc.key] ?? {};
  return { ...sc, name: str(c.label, sc.name), avatar: imgPath(c.avatar), banner: imgPath(c.banner) };
});
export const MASCOT_IMAGE = imgPath(data.mascotImage);
const sceneKeys = SCENES.map((s) => s.key) as string[];

export const THEME = {
  defaultScene: (sceneKeys.includes(String(data.theme?.defaultScene)) ? data.theme!.defaultScene : 'aincrad') as SceneKey,
  linkStart: bool(data.theme?.linkStart, true),
  swordFx: bool(data.theme?.swordFx, true),
  particles: bool(data.theme?.particles, true),
};

export const FOOTER = {
  tagline: str(data.footer?.tagline, '记录生信学习与工作的每一天'),
  powered: str(data.footer?.powered, 'Built with Astro · Hosted on Vercel'),
  showLicense: bool(data.footer?.showLicense, true),
};

export const ABOUT = {
  intro: str(data.about?.intro, ''),
  skills: list(data.about?.skills).map(String),
};

export const VISITOR_MAP = {
  intro: str(data.visitorMap?.intro, '这张地图不会记录或上传你的位置。'),
  homeLabel: str(data.visitorMap?.homeLabel, '博主所在时区（北京时间）'),
  homeLat: num(data.visitorMap?.homeLat, 31.23),
  homeLon: num(data.visitorMap?.homeLon, 121.47),
  /** 可选：MapMyVisitors 免费统计的地图 ID（公开 ID，不是密钥）；留空则不加载任何第三方统计 */
  mapmyvisitorsId: str(data.visitorMap?.mapmyvisitorsId, '').replace(/[^A-Za-z0-9_-]/g, ''),
};

export const GUILD = {
  intro: str(data.guild?.intro, ''),
  guestbookUrl: str(data.guild?.guestbookUrl, 'https://github.com/craftor18/blog-craftor18/issues/new'),
  friends: list(data.guild?.friends)
    .map((f) => f as { name?: string; url?: string; desc?: string; icon?: string })
    .filter((f) => f.name && f.url && /^https?:\/\//i.test(f.url))
    .map((f) => ({ name: String(f.name), url: String(f.url), desc: String(f.desc ?? ''), icon: String(f.icon || '🔗') })),
};

export const QUESTS = list(data.quests)
  .map((q) => q as { icon?: string; title?: string; desc?: string; link?: string })
  .filter((q) => q.title && q.link)
  .map((q) => ({ icon: String(q.icon || '📜'), title: String(q.title), desc: String(q.desc ?? ''), link: String(q.link) }));

export const SECTIONS = {
  notes: {
    key: 'notes',
    name: '学习笔记',
    en: 'Study Notes',
    emoji: '🧬',
    desc: '生物信息学知识点、算法、工具与流程的系统化笔记。',
  },
  logs: {
    key: 'logs',
    name: '工作日志',
    en: 'Work Logs',
    emoji: '📓',
    desc: '每天/每周的工作记录：跑了什么、踩了什么坑、明天做什么。',
  },
} as const;

export type SectionKey = keyof typeof SECTIONS;

// 导航：网址固定（保证原有页面都能进入），文案 / 显示 / 是否收进「更多」可在后台改。
const NAV_DEFAULTS = [
  { key: 'home', href: '/', label: '首页', en: 'Home', more: false },
  { key: 'notes', href: '/notes/', label: '学习笔记', en: 'Notes', more: false },
  { key: 'logs', href: '/logs/', label: '工作日志', en: 'Logs', more: false },
  { key: 'daily', href: '/daily/', label: '每日快报', en: 'Daily', more: false },
  { key: 'visitors', href: '/visitors/', label: '访客地图', en: 'Map', more: false },
  { key: 'archive', href: '/archive/', label: '归档', en: 'Archive', more: false },
  { key: 'categories', href: '/categories/', label: '分类', en: 'Categories', more: true },
  { key: 'tags', href: '/tags/', label: '标签', en: 'Tags', more: true },
  { key: 'guild', href: '/guild/', label: '公会 · 友链留言', en: 'Guild', more: true },
  { key: 'random', href: '/random/', label: '随机传送', en: 'Random', more: true },
  { key: 'about', href: '/about/', label: '关于', en: 'About', more: false },
];

export const NAV_ALL = NAV_DEFAULTS.map((n) => {
  const c = data.nav?.[n.key] ?? {};
  return { ...n, label: str(c.label, n.label), show: bool(c.show, true), more: bool(c.more, n.more) };
});
/** 显示在导航栏里的条目（首页永远显示） */
export const NAV = NAV_ALL.filter((n) => n.show || n.key === 'home');
