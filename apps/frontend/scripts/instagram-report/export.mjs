import fs from 'node:fs';
import { activity } from './src/csv.mjs';
const [input, tab, output] = process.argv.slice(2);
if (!output) throw new Error('Use node export.mjs input.csv Daily output.csv');
const r = activity(fs.readFileSync(input, 'utf8'), tab);
if (!r.rows.length) throw new Error('No finished rows for this period');
fs.writeFileSync(output, r.csv, { flag: 'wx', mode: 0o600 });
console.log(
  JSON.stringify(
    {
      start: r.start,
      end: r.end,
      days: r.expected,
      missing: r.missing,
      provisional: r.provisional,
      totals: r.totals,
      observedDays: r.coverage,
      formatUnavailableDays: r.media.unavailableDays,
      audienceUnavailableDays: r.audience.unavailableDays,
      formatMismatchDays: r.media.mismatchedDays,
      audienceMismatchDays: r.audience.mismatchedDays,
    },
    null,
    2,
  ),
);
