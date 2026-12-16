import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const csv = [
  'day,still_counting,views,follows,unfollows,total_interactions,profile_views,website_clicks,note',
  '2024-06-01,false,47,2,1,5,2,0,synthetic-private-note',
  '2024-06-02,false,,1,0,2,0,0,ignored',
].join('\n');

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'analytics-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, 'in.csv'), csv);
  return {
    run: (name, ...args) =>
      spawnSync(
        process.execPath,
        [
          fileURLToPath(new URL('../' + name + '.mjs', import.meta.url)),
          'in.csv',
          ...args,
        ],
        { cwd, encoding: 'utf8' },
      ),
    read: (name) => readFileSync(join(cwd, name), 'utf8'),
    write: (name, value) => writeFileSync(join(cwd, name), value),
  };
}
test('report and export only include supported fields and refuse to overwrite', (t) => {
  const { run, read } = fixture(t);
  const build = run('build', 'report.html');
  assert.equal(build.status, 0, build.stderr);
  const html = read('report.html');
  assert.doesNotMatch(
    html,
    /synthetic-private-note|REPORT_JSON|<script[^>]+src=/,
  );
  const data = JSON.parse(html.match(/id="report">([^<]+)<\/script>/)[1]);
  assert.equal(data.Daily.totals.views, null);
  assert.equal(data.All.coverage.views, 1);
  assert.equal(data.All.points[0].coverage.views, 1);
  assert.equal(data.All.display, null);
  assert.notEqual(run('build', 'report.html').status, 0);
  assert.equal(read('report.html'), html);
  assert.equal(run('export', 'All', 'out.csv').status, 0);
  assert.equal(read('out.csv'), data.All.csv);
  assert.notEqual(run('export', 'Daily', 'out.csv').status, 0);
  assert.equal(read('out.csv'), data.All.csv);
});
test('do not echo malformed ranking contents to logs', (t) => {
  const { run, write } = fixture(t);
  write('sample.json', 'private-marker');
  const r = run('build', 'report.html', 'sample.json');
  assert.notEqual(r.status, 0);
  assert.doesNotMatch(r.stderr + r.stdout, /private-marker/);
  assert.match(r.stderr, /Invalid ranking JSON/);
});
