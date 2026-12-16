// One authorised Instagram account per call. All day keys are Meta reporting days.
const msPerDay = 86400000;
const dateKey = (ms) => new Date(ms).toISOString().slice(0, 10);
function dayMs(day) {
  const ms = Date.parse(day + 'T00:00:00Z');
  if (
    typeof day !== 'string' ||
    !/^20\d\d-\d\d-\d\d$/.test(day) ||
    !Number.isFinite(ms) ||
    dateKey(ms) !== day
  )
    throw new RangeError('Invalid reporting date');
  return ms;
}
function instant(value) {
  if (
    typeof value !== 'string' ||
    !/^20\d\d-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(
      value,
    )
  )
    throw new TypeError('Expected ISO timestamp with zone');
  dayMs(value.slice(0, 10));
  return Date.parse(value);
}
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Los_Angeles',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
});
// Pacific midnight falls at 07:00 or 08:00 UTC in the period supported here.
// Resolve each end independently, including 23-hour and 25-hour days.
function midnight(ms) {
  for (const hour of [7, 8]) {
    const utc = new Date(ms + hour * 3600000);
    if (clock.format(utc) === '00:00')
      return utc.toISOString().replace('.000Z', 'Z');
  }
  throw new Error('Cannot resolve Meta midnight');
}
export function period(start, end) {
  const first = dayMs(start),
    last = dayMs(end);
  if (first > last) throw new RangeError('Start follows end');
  return {
    open: midnight(first),
    close: midnight(last + msPerDay),
    sevenStart: dateKey(last - 6 * msPerDay),
  };
}
export function windowFor(name, lastFinished, firstDay) {
  const last = dayMs(lastFinished);
  if (name === 'Daily') return [lastFinished, lastFinished];
  if (name === 'Weekly') {
    const sunday = last - new Date(last).getUTCDay() * msPerDay;
    return [dateKey(sunday - 6 * msPerDay), dateKey(sunday)];
  }
  if (name === 'Monthly' || name === 'Yearly') {
    const next = new Date(last + msPerDay);
    const end = Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), 1);
    return [
      dateKey(
        Date.UTC(
          next.getUTCFullYear(),
          next.getUTCMonth() - (name === 'Monthly' ? 1 : 12),
          1,
        ),
      ),
      dateKey(end - msPerDay),
    ];
  }
  if (name === 'All' && dayMs(firstDay) <= last)
    return [firstDay, lastFinished];
  throw new RangeError('Invalid tab or history start');
}
export function filterDisplay(rows, start, end) {
  period(start, end);
  return rows.filter(({ day }) => {
    dayMs(day);
    return day >= start && day <= end;
  });
}
function checked(n, signed = false) {
  if (!Number.isSafeInteger(n) || (!signed && n < 0))
    throw new TypeError('Invalid count');
  return n;
}
function add(a, b) {
  return checked((a ?? 0) + b, true);
}
const metrics = [
  'views',
  'total_interactions',
  'follows',
  'unfollows',
  'net',
  'profile_views',
  'website_clicks',
];
const mediaKeys = [
  'STORY',
  'CAROUSEL_CONTAINER',
  'REEL',
  'POST',
  'AD',
  'LIVE',
  'CAROUSEL_ITEM',
  'DEFAULT_DO_NOT_USE',
];
const audienceKeys = ['FOLLOWER', 'NON_FOLLOWER', 'UNKNOWN'];
export const viewFields = Object.freeze([
  ...mediaKeys.map((x) => 'views:media_product_type:' + x),
  ...audienceKeys.map((x) => 'views:follow_type:' + x),
]);
const columns = [...metrics, ...viewFields];
function normalize(row) {
  const out = { day: row.day };
  for (const key of columns) {
    if (key === 'net') continue;
    out[key] =
      row[key] == null ? null : checked(row[key], key === 'total_interactions');
  }
  out.net =
    out.follows == null || out.unfollows == null
      ? null
      : out.follows - out.unfollows;
  return out;
}
function split(rows, prefix, keys) {
  const values = Object.fromEntries(keys.map((k) => [k, null]));
  let residual = null,
    mismatchedDays = 0,
    unavailableDays = 0;
  for (const row of rows) {
    let sum = 0,
      present = false;
    for (const k of keys) {
      const value = row[prefix + k];
      if (value == null) continue;
      present = true;
      values[k] = add(values[k], value);
      sum = add(sum, value);
    }
    if (row.views == null || !present) {
      unavailableDays++;
      continue;
    }
    if (row.views !== sum) mismatchedDays++;
    residual = add(residual, row.views - sum);
  }
  return { values, residual, mismatchedDays, unavailableDays };
}
function counters(post, open, close, published) {
  const points = new Map();
  for (const { at, views } of post.snapshots ?? []) {
    const t = instant(at);
    if (t < published || points.has(t))
      throw new RangeError('Out-of-lifetime or duplicate observation');
    points.set(t, views == null ? null : checked(views));
  }
  let previous = null,
    revised = false,
    latest = null;
  for (const t of [...points.keys()].sort((a, b) => a - b)) {
    if (points.get(t) == null) continue;
    latest = t;
    if (t < open || t > close) continue;
    if (previous != null && previous > points.get(t)) revised = true;
    previous = points.get(t);
  }
  const base = published >= open ? 0 : points.get(open);
  const reason = revised
    ? 'counter revision'
    : base == null
      ? 'opening unavailable'
      : points.get(close) == null
        ? 'closing unavailable'
        : null;
  return {
    id: post.id,
    publishedAt: post.publishedAt,
    lifetime: points.get(latest) ?? null,
    observedAt: latest == null ? null : new Date(latest).toISOString(),
    earned: reason ? null : points.get(close) - base,
    reason,
  };
}
function attribute(posts, range, views, complete, limit) {
  const open = Date.parse(range.open),
    close = Date.parse(range.close);
  const ids = new Set(),
    published = [],
    exceptions = [];
  let newViews = null,
    earlierViews = null,
    measured = 0,
    eligible = 0;
  for (const post of posts) {
    if (typeof post.id !== 'string' || !post.id.trim() || ids.has(post.id))
      throw new Error('Missing or duplicate media ID');
    ids.add(post.id);
    const t = instant(post.publishedAt);
    if (t >= close) continue;
    eligible++;
    const p = counters(post, open, close, t);
    if (t >= open) published.push(p);
    if (p.reason) {
      exceptions.push({ id: p.id, reason: p.reason });
      continue;
    }
    measured++;
    if (t >= open) newViews = add(newViews, p.earned);
    else earlierViews = add(earlierViews, p.earned);
  }
  const counted = add(newViews, earlierViews ?? 0);
  const overage = complete ? Math.max(0, counted - views) : null;
  const unattributed = complete && !overage ? views - counted : null;
  const status = !complete
    ? 'incomplete'
    : !measured
      ? 'unavailable'
      : overage
        ? 'mismatch'
        : unattributed || measured < eligible
          ? 'partial'
          : 'balanced';
  // The publication table ranks by the labelled lifetime column. No top-N cut in attribution.
  published.sort(
    (a, b) =>
      (b.lifetime ?? -1) - (a.lifetime ?? -1) || a.id.localeCompare(b.id),
  );
  return {
    published: published.slice(0, limit),
    exceptions,
    attribution: {
      status,
      newViews,
      earlierViews,
      unattributed,
      overage,
      measured,
      eligible,
    },
  };
}
export function report({ start, end, days, posts = [], limit = 50 }) {
  checked(limit);
  const range = period(start, end),
    expected = (dayMs(end) - dayMs(start)) / msPerDay + 1;
  const selected = filterDisplay(days, start, end).sort((a, b) =>
    a.day.localeCompare(b.day),
  );
  const rows = [];
  for (const [i, row] of selected.entries()) {
    if (row.day === selected[i - 1]?.day)
      throw new RangeError('Duplicate daily row');
    if (typeof row.still_counting !== 'boolean')
      throw new TypeError('Missing finality status');
    if (!row.still_counting) rows.push(normalize(row));
  }
  const totals = {},
    coverage = {};
  for (const key of metrics) {
    const observed = rows.filter((row) => row[key] != null);
    totals[key] = observed.reduce((n, row) => add(n, row[key]), null);
    coverage[key] = observed.length;
  }
  const fields = ['day', ...columns];
  const csv =
    [
      fields.join(','),
      ...rows.map((row) => fields.map((k) => row[k] ?? '').join(',')),
    ].join('\r\n') + '\r\n';
  return {
    start,
    end,
    range,
    expected,
    rows,
    totals,
    coverage,
    csv,
    provisional: selected.length - rows.length,
    missing: expected - selected.length,
    media: split(rows, 'views:media_product_type:', mediaKeys),
    audience: split(rows, 'views:follow_type:', audienceKeys),
    ...attribute(
      posts,
      range,
      totals.views,
      coverage.views === expected,
      limit,
    ),
  };
}
