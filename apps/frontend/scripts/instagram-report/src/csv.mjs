// Strict adapter for Hub's flat, unquoted daily activity export.
// No captions, identifiers or text metadata are forwarded into a period CSV.
import { period, report, windowFor, viewFields } from './report.mjs';
const base = [
  'views',
  'follows',
  'unfollows',
  'total_interactions',
  'profile_views',
  'website_clicks',
];
const required = ['day', 'still_counting', ...base];
export function readHub(text) {
  const [header, ...lines] = text
    .replace(/^\uFEFF/, '')
    .replace(/(?:\r?\n)+$/, '')
    .split(/\r?\n/);
  const fields = header.split(',');
  if (fields.some((k) => k.includes('"') || k !== k.trim()))
    throw new Error('Use unquoted Hub headers without surrounding spaces.');
  const missing = required.filter((k) => !fields.includes(k));
  if (missing.length)
    throw new Error(
      'Missing Hub columns: ' +
        missing.join(', ') +
        '. Use the original history CSV.',
    );
  if (fields.some((k) => !k) || new Set(fields).size !== fields.length)
    throw new Error('Hub column names must be nonempty and unique.');
  const seen = new Set();
  if (fields.some((k) => k.startsWith('views:') && !viewFields.includes(k)))
    throw new Error('Unknown view breakdown in Hub export');
  const numeric = fields.filter(
    (k) => base.includes(k) || viewFields.includes(k),
  );
  return lines.map((line, i) => {
    const values = line.split(',');
    if (values.length !== fields.length || line.includes('"'))
      throw new Error('Unexpected format on line ' + (i + 2));
    const raw = Object.fromEntries(fields.map((k, j) => [k, values[j]]));
    const day = raw.day;
    period(day, day);
    if (seen.has(day)) throw new Error('Duplicate date in Hub export');
    seen.add(day);
    if (!['true', 'false'].includes(raw.still_counting))
      throw new Error('Unknown counting status');
    const row = { day, still_counting: raw.still_counting === 'true' };
    for (const k of numeric) {
      if (raw[k] === '') {
        row[k] = null;
        continue;
      }
      if (
        !/^-?\d+$/.test(raw[k]) ||
        !Number.isSafeInteger(Number(raw[k])) ||
        (Number(raw[k]) < 0 && k !== 'total_interactions')
      )
        throw new Error('Invalid ' + k + ' on line ' + (i + 2));
      row[k] = Number(raw[k]);
    }
    return row;
  });
}
export function activity(text, tab) {
  const days = readHub(text);
  const counted = days
    .filter((d) => !d.still_counting)
    .sort((a, b) => a.day.localeCompare(b.day));
  if (!counted.length) throw new Error('No finished days');
  const first = counted.find((d) => d.views !== null)?.day;
  if (tab === 'All' && !first)
    throw new Error('Cannot establish a views history');
  const [start, end] = windowFor(tab, counted.at(-1).day, first);
  return report({ days, start, end });
}
