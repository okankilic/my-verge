const pad = (n: number) => String(n).padStart(2, '0');

// A local date as YYYY-MM-DD
export const toLocalDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// A local date and time to the minute, as datetime-local inputs take it
export const toLocalDateTime = (d: Date) => `${toLocalDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// The ISO time of `ymd` (YYYY-MM-DD, local) at the same local time of day as `iso`
export const withLocalDay = (iso: string, ymd: string) => {
  const base = new Date(iso);
  const [y, m, d] = ymd.split('-').map(Number);
  const time = Number.isNaN(base.getTime()) ? new Date() : base;
  return new Date(y, m - 1, d, time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds()).toISOString();
};
