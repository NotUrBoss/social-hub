import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readHub, activity } from '../src/csv.mjs';
const header =
  'day,still_counting,views,follows,unfollows,total_interactions,profile_views,website_clicks';
const rows = [
  header,
  '2026-12-13,false,120,3,2,-1,6,1',
  '2026-12-12,false,10,,,,,',
  '2026-12-14,true,900,1,1,7,0,0',
];
const csv = rows.join('\r\n') + '\r\n';
test('use the newest finished day even with an unsorted history', () => {
  const r = activity('\uFEFF' + csv, 'Daily');
  assert.equal(r.start, '2026-12-13');
  assert.equal(r.totals.net, 1);
  assert.equal(r.totals.total_interactions, -1);
  assert.equal(r.rows.length, 1);
  assert.equal(activity(csv, 'All').totals.views, 130);
  assert.equal(activity(csv, 'Weekly').missing, 5);
  assert.equal(activity(csv, 'Weekly').coverage.follows, 1);
});
test('preserve unavailable and zero values', () => {
  const r = readHub(csv.replace('false,10', 'false,0'));
  assert.equal(r[1].views, 0);
  assert.equal(r[1].follows, null);
});
test('reject bad schema, duplicate dates, invalid flags, partial numbers and empty data', () => {
  for (const broken of [
    header,
    csv.replace('views,', 'day,'),
    csv.replace('true', '0'),
    csv.replace('120,', '2.5,'),
    csv.replace('120,', '=1+2,'),
    csv.replace('12-12', '12-13'),
    csv.replace('12-13', '12-40'),
    csv.replace('120,', ''),
    csv.replaceAll('false', 'true'),
  ])
    assert.throws(() => activity(broken, 'Daily'));
});
test('reject a new view category before it can be dropped', () => {
  const changed = rows
    .map(
      (line, i) => line + (i === 0 ? ',views:media_product_type:REELS' : ',10'),
    )
    .join('\n');
  assert.throws(() => activity(changed, 'Daily'), /Unknown view/);
});
test('missing breakdowns are distinguished from inconsistent counts', () => {
  const r = activity(csv, 'Daily');
  assert.equal(r.media.mismatchedDays, 0);
  assert.equal(r.media.unavailableDays, 1);
  assert.equal(r.audience.unavailableDays, 1);
  assert.equal(r.audience.residual, null);
});
test('reject ambiguous headers instead of silently dropping a breakdown', () => {
  const field = 'views:media_product_type:REEL';
  const fixture = (k) => [header + ',' + k, rows[1] + ',120'].join('\n');
  assert.equal(readHub(fixture(field))[0][field], 120);
  for (const k of ['"' + field + '"', ' ' + field, field + ' ', field + '"']) {
    assert.throws(() => readHub(fixture(k)), /unquoted.*spaces/i);
  }
});
