export type HealthLevel = 'ok' | 'warn' | 'error';

export type HealthEndpoint = {
  id: string;
  label: string;
  url: string;
  status: number;
  ttfbMs: number | null;
  totalMs: number | null;
  hops: number;
  ok: boolean;
  error: string;
};

export type HealthRedirect = {
  url: string;
  status: number;
  location: string;
  ttfbMs: number | null;
  totalMs: number | null;
  ok: boolean;
  error: string;
};

export type HealthTls = {
  ok: boolean;
  host: string;
  issuer: string;
  subject: string;
  validFrom: string;
  validTo: string;
  validFromCst: string;
  validToCst: string;
  daysRemaining: number | null;
  level: HealthLevel;
  authorized: boolean;
  stale: boolean;
  error: string;
  totalMs: number | null;
};

export type HealthDomain = {
  ok: boolean;
  domain: string;
  expiresAt: string;
  expiresAtCst: string;
  daysRemaining: number | null;
  level: HealthLevel;
  source: string;
  lookupStatus: 'fresh' | 'stale' | 'unavailable' | string;
  error: string;
};

export type HealthWorkflow = {
  id: string;
  file: string;
  label: string;
  found: boolean;
  status: string;
  conclusion: string;
  updatedAt: string;
  updatedAtCst: string;
  url: string;
  ok: boolean;
  level: HealthLevel;
  error: string;
};

export type HealthSnapshot = {
  collectedAt: string;
  collectedAtCst: string;
  timezone: string;
  overall: HealthLevel;
  summary: string;
  production: { origin: string; endpoints: HealthEndpoint[]; level: HealthLevel };
  httpToHttps: HealthRedirect;
  wwwRedirect: HealthRedirect;
  mirror: { origin: string; endpoints: HealthEndpoint[]; level: HealthLevel };
  tls: HealthTls;
  domain: HealthDomain;
  workflows: HealthWorkflow[];
};

export type HealthHistoryItem = {
  collectedAt: string;
  collectedAtCst: string;
  overall: HealthLevel;
  summary: string;
  productionHomeStatus: number;
  productionHomeTotalMs: number | null;
  mirrorHomeStatus: number;
  tlsDaysRemaining: number | null;
  domainDaysRemaining: number | null;
};

export type HealthFile = {
  schemaVersion: number;
  timezone: string;
  historyLimit: number;
  note?: string;
  latest: HealthSnapshot | null;
  history: HealthHistoryItem[];
};

export const LEVEL_LABEL: Record<HealthLevel, string> = {
  ok: '正常',
  warn: '预警',
  error: '异常',
};

export function formatCst(iso: string | undefined | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

export function ms(v: number | null | undefined): string {
  return v == null ? '—' : `${v} ms`;
}

export function daysText(v: number | null | undefined): string {
  if (v == null) return '未知';
  if (v < 0) return `已过期 ${Math.abs(v)} 天`;
  return `${v} 天`;
}

const RUN_STATUS: Record<string, string> = {
  queued: '排队中',
  in_progress: '进行中',
  completed: '已完成',
  waiting: '等待中',
  requested: '已请求',
  pending: '等待中',
};

const RUN_CONCLUSION: Record<string, string> = {
  success: '成功',
  failure: '失败',
  cancelled: '已取消',
  skipped: '已跳过',
  timed_out: '超时',
  action_required: '需要处理',
  neutral: '中性',
  stale: '已过期',
  startup_failure: '启动失败',
};

export function workflowStatusText(status: string, found: boolean): string {
  if (!found) return '无记录';
  return RUN_STATUS[status] || status || '—';
}

export function workflowConclusionText(conclusion: string, found: boolean, status: string): string {
  if (!found) return '无记录';
  if (!conclusion && status && status !== 'completed') return '进行中';
  return RUN_CONCLUSION[conclusion] || conclusion || '—';
}
