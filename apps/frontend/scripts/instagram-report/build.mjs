import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { runCli } from './src/cli.mjs';
import { readHub } from './src/csv.mjs';
import { filterDisplay, report, windowFor } from './src/report.mjs';

const tabs = ['Daily', 'Weekly', 'Monthly', 'Yearly', 'All'];
const shift = (day, n) =>
  new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000)
    .toISOString()
    .slice(0, 10);

// Walk the calendar, not just the records. Missing dates must remain gaps.
function graphPoints(tab, r, days) {
  const monthly = tab === 'Yearly' || tab === 'All';
  const first = tab === 'Daily' ? shift(r.end, -13) : r.start;
  const rows =
    tab === 'Daily' ? report({ days, start: first, end: r.end }).rows : r.rows;
  const byDate = new Map(rows.map((row) => [row.day, row]));
  const result = [];
  for (let day = first; day <= r.end; day = shift(day, 1)) {
    const key = monthly ? day.slice(0, 7) : day;
    if (result.at(-1)?.key !== key) {
      const empty = (value) =>
        Object.fromEntries(Object.keys(r.totals).map((k) => [k, value]));
      result.push({
        key,
        start: day,
        days: 0,
        values: empty(null),
        coverage: empty(0),
      });
    }
    const point = result.at(-1),
      row = byDate.get(day);
    point.end = day;
    point.days++;
    point.partial =
      monthly &&
      (!point.start.endsWith('-01') || !shift(day, 1).endsWith('-01'));
    for (const field of Object.keys(point.values)) {
      if (row?.[field] == null) continue;
      const total = (point.values[field] ?? 0) + row[field];
      if (!Number.isSafeInteger(total))
        throw new Error('Graph value exceeds integer precision');
      point.values[field] = total;
      point.coverage[field]++;
    }
  }
  return result;
}

function ranking(sample, r) {
  if (sample === undefined) return { display: null };
  if (
    sample?.start !== r.start ||
    sample?.end !== r.end ||
    !Array.isArray(sample.rows) ||
    sample.rows.length > 500
  )
    throw new Error('Ranking sample does not match the window');
  const display = sample.rows.map((entry, index) => {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[1] !== 'string' ||
      !/^(?:\d{1,15}(?:\.\d+)?[KM]?|-)$/.test(entry[1])
    )
      throw new Error('Expected a date and a display counter');
    return { rank: index + 1, day: entry[0], v: entry[1] };
  });
  const ranks = (from) =>
    filterDisplay(display, from, r.end).map((x) => x.rank);
  return {
    display,
    selected: ranks(r.start),
    seven: ranks(r.range.sevenStart),
  };
}

export function buildData(csv, samples = {}) {
  const days = readHub(csv).sort((a, b) => a.day.localeCompare(b.day));
  const finished = days.filter((row) => !row.still_counting);
  const first = finished.find((row) => row.views != null)?.day;
  if (!first) throw new Error('No completed views history');
  if (
    !samples ||
    Array.isArray(samples) ||
    typeof samples !== 'object' ||
    Object.keys(samples).some((k) => !tabs.includes(k))
  )
    throw new Error('Unknown ranking period');
  return Object.fromEntries(
    tabs.map((tab) => {
      const [start, end] = windowFor(tab, finished.at(-1).day, first);
      const r = report({ start, end, days });
      const {
        expected,
        range,
        totals,
        coverage,
        provisional,
        missing,
        media,
        audience,
      } = r;
      return [
        tab,
        {
          start,
          end,
          expected,
          range,
          totals,
          coverage,
          provisional,
          missing,
          count: r.rows.length,
          media,
          audience,
          csv: r.csv,
          points: graphPoints(tab, r, days),
          ...ranking(samples[tab], r),
          ...(tab === 'Daily' ? {} : { seven: [] }),
        },
      ];
    }),
  );
}

const read = (name) => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
export function render(data) {
  const { end, totals } = data.Daily;
  return read('template.html')
    .replace('/*STYLE*/', () => read('style.css'))
    .replace('/*LOGIC*/', () => read('graphs.js') + '\n' + read('screen.js'))
    .replace('LAST_DAY', () => end)
    .replace(
      'LAST_VIEWS',
      () => totals.views?.toLocaleString('en-US') ?? 'Unavailable',
    )
    .replace('REPORT_JSON', () =>
      JSON.stringify(data).replaceAll('<', '\\u003c'),
    );
}
function readRanking(path) {
  const text = fs.readFileSync(path, 'utf8');
  try {
    return JSON.parse(text);
  } catch {
    // The original parser error may contain the input itself.
    throw new Error('Invalid ranking JSON');
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  runCli(() => {
    const [input, output, sample] = process.argv.slice(2);
    if (!output)
      throw new Error(
        'Use node build.mjs activity.csv report.html [ranking.json]',
      );
    const data = buildData(
      fs.readFileSync(input, 'utf8'),
      sample ? readRanking(sample) : {},
    );
    fs.writeFileSync(output, render(data), { flag: 'wx', mode: 0o600 });
  });
}
