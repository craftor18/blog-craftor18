export const SITE = {
  title: 'ZYの生信笔记',
  titleEn: 'ZY · Bioinfo Notes',
  /** 首页横幅副标题（打字机效果轮播） */
  subtitle: '生物信息学 · 学习笔记 · 工作日志',
  /** 建站日期（侧栏「运行天数」从这天算起） */
  since: '2026-12-01',
  description: '一个二次元风格的生物信息学学习笔记与工作日志小站 —— 记录序列、代码与每天的一点点进步。',
  author: 'ZY',
  githubUser: 'craftor18',
  lang: 'zh-CN',
  locale: 'zh_CN',
  github: 'https://github.com/craftor18',
  email: '',
  pageSize: 8,
};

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

export const NAV = [
  { href: '/', label: '首页', en: 'Home' },
  { href: '/notes/', label: '学习笔记', en: 'Notes' },
  { href: '/logs/', label: '工作日志', en: 'Logs' },
  { href: '/categories/', label: '分类', en: 'Categories' },
  { href: '/tags/', label: '标签', en: 'Tags' },
  { href: '/archive/', label: '归档', en: 'Archive' },
  { href: '/about/', label: '关于', en: 'About' },
];
