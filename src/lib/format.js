const dayFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "Thursday, 26 November", as shown above the dashboard greeting. */
export function formatToday(date = new Date()) {
  return dayFormatter.format(date);
}

export function formatDate(value) {
  if (!value) return '';
  return dateFormatter.format(new Date(value));
}

/** "today", "yesterday", "3 days ago", falling back to a date after a month. */
export function formatRelativeDay(value, now = new Date()) {
  if (!value) return '';

  const date = new Date(value);
  const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(date) - startOf(now)) / 86_400_000);

  if (days < -30) return `on ${formatDate(value)}`;
  return relative.format(days, 'day');
}

export function greetingFor(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(fullName = '') {
  return fullName.trim().split(/\s+/)[0] || 'there';
}

export function initials(fullName = '') {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase();
}

export function formatPercent(value) {
  return value == null ? '—' : Math.round(value * 10) / 10 + '%';
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/** "10 Dec, 9:00 am" */
export function formatDateTime(value) {
  if (!value) return '';
  return dateTimeFormatter.format(new Date(value));
}

/** ISO timestamp -> value for <input type="datetime-local"> in the user's time zone. */
export function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** <input type="datetime-local"> value -> ISO timestamp. */
export function fromLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

export function formatDuration(minutes) {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Short, readable device label from a user agent string. */
export function describeDevice(userAgent = '') {
  if (!userAgent) return 'Unknown device';

  const browser =
    (/Edg\//.test(userAgent) && 'Edge') ||
    (/OPR\//.test(userAgent) && 'Opera') ||
    (/Chrome\//.test(userAgent) && 'Chrome') ||
    (/Firefox\//.test(userAgent) && 'Firefox') ||
    (/Safari\//.test(userAgent) && 'Safari') ||
    'Browser';

  const os =
    (/Windows/.test(userAgent) && 'Windows') ||
    (/Android/.test(userAgent) && 'Android') ||
    (/(iPhone|iPad)/.test(userAgent) && 'iOS') ||
    (/Mac OS X/.test(userAgent) && 'macOS') ||
    (/Linux/.test(userAgent) && 'Linux') ||
    '';

  return os ? `${browser} on ${os}` : browser;
}
