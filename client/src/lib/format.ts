const TZ = 'Africa/Cairo';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: TZ,
});
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const numFmt = new Intl.NumberFormat('en-GB');
const shortDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const fmtDate = (iso?: string | null) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const fmtDateTime = (iso?: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtNum = (n?: number | null) => (n == null ? '—' : numFmt.format(n));
export const fmtPct = (r?: number | null) => (r == null ? '—' : `${Math.round(r * 100)}%`);
/** For chart axes: 'YYYY-MM-DD' → '3 Dec'. */
export const fmtDay = (ymd: string) => shortDay.format(new Date(`${ymd}T00:00:00Z`));

export function timeAgo(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return fmtDate(iso);
}

/** YYYY-MM-DD for today minus n days, in Cairo time. */
export function daysAgo(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
}

export const EVENT_LABEL: Record<string, string> = {
  RIDDLE_OPENED: 'opened a riddle',
  HINT_USED: 'used a hint',
  ANSWER_WRONG: 'answered wrong',
  ANSWER_CLOSE: 'was close',
  STEP_SOLVED: 'solved a step',
  QUEST_COMPLETED: 'finished a trail',
};

export const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  CURATOR: 'Curator',
  VISITOR: 'Visitor',
};

/** Cloudinary URLs get a width transform; local paths pass through. */
export function img(url: string | null | undefined, w: number): string | undefined {
  if (!url) return undefined;
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${w}/`);
  }
  return url;
}
