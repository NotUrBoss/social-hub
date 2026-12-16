import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildData } from '../build.mjs';
const header =
  'day,still_counting,views,follows,unfollows,total_interactions,profile_views,website_clicks';
const lines = [
  header,
  '2024-01-31,false,5,2,3,2,1,0',
  '2024-02-28,false,0,0,1,0,0,0',
  '2024-02-29,false,4,3,1,-1,2,0',
  '2024-03-01,true,400,9,1,0,0,2',
];
const content = lines.join('\n');
test('the daily context excludes provisional dates and never expands the export', () => {
  const a = buildData(content);
  assert.equal(a.Daily.points.length, 14);
  assert.equal(a.Daily.points.at(-1).start, '2024-02-29');
  assert.equal(a.Daily.points.at(-2).values.views, 0);
  assert.equal(a.Daily.points.at(-3).values.views, null);
  assert.equal(a.Daily.points.at(-1).values.net, 2);
  assert.equal(a.Daily.totals.views, 4);
  assert.equal(a.Daily.csv.trimEnd().split('\r\n').length, 2);
  assert.equal(a.Monthly.points.length, 29);
  assert.equal(a.Monthly.missing, 27);
  assert.equal(a.Yearly.points.length, 12);
  assert.equal(a.Yearly.points.at(-1).values.views, 4);
  assert.equal(a.Yearly.points.at(-1).coverage.views, 2);
  assert.equal(a.Yearly.points.at(-1).days, 29);
  assert.equal(a.All.points.length, 2);
  assert.equal(a.All.points[0].values.net, -1);
  assert.equal(a.All.points[0].days, 1);
  assert.equal(a.All.points[0].partial, true);
});
test('ranking evidence is optional and bound to the exact window', () => {
  assert.equal(buildData(content).Daily.display, null);
  const sample = {
    Daily: {
      start: '2024-02-29',
      end: '2024-02-29',
      rows: [
        ['2024-02-28', '100'],
        ['2024-02-29', '5'],
        ['2024-03-01', '6'],
      ],
    },
  };
  const d = buildData(content, sample).Daily;
  assert.deepEqual(d.selected, [2]);
  assert.deepEqual(d.seven, [1, 2]);
  sample.Daily.end = '2024-03-01';
  assert.throws(() => buildData(content, sample));
  sample.Daily.end = '2024-02-29';
  sample.Daily.rows[0][1] = '</script>';
  assert.throws(() => buildData(content, sample));
});
test('a completed Sunday appears only once and positions preserve the missing days', () => {
  const d = buildData(content + '\n2024-03-03,false,7,2,0,1,1,0').Weekly;
  assert.equal(d.points.length, 7);
  assert.equal(d.points.at(-1).start, '2024-03-03');
  assert.equal(d.points.at(-3).values.views, null);
  assert.equal(d.totals.views, 11);
});
