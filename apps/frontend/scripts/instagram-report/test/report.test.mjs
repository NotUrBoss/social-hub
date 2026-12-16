import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report, period, windowFor, filterDisplay } from '../src/report.mjs';

const d = '2026-12-12',
  open = '2026-12-12T08:00:00Z',
  close = '2026-12-13T08:00:00Z';
const before = '2026-12-12T15:59:59+08:00',
  day = (day, views, extra = {}) => ({
    day,
    views,
    still_counting: false,
    ...extra,
  });
const run = (options = {}) =>
  report({ start: d, end: d, days: [day(d, 100)], ...options });
const media = (id, publishedAt, ...points) => ({
  id,
  publishedAt,
  snapshots: points.map(([at, views]) => ({ at, views })),
});

test('Pacific midnight and equivalent Malaysia timestamps, separate prior 7 days', () => {
  assert.deepEqual(period(d, d), { open, close, sevenStart: '2026-12-06' });
  assert.equal(
    period('2026-03-08', '2026-03-08').close,
    '2026-03-09T07:00:00Z',
  );
  assert.equal(period('2026-11-01', '2026-11-01').open, '2026-11-01T07:00:00Z');
  assert.equal(
    period('2026-11-01', '2026-11-01').close,
    '2026-11-02T08:00:00Z',
  );
});
test('last finished tabs include Sunday, completed month and leap year', () => {
  assert.deepEqual(windowFor('Daily', d), [d, d]);
  assert.deepEqual(windowFor('Weekly', d), ['2026-11-30', '2026-12-06']);
  assert.deepEqual(windowFor('Monthly', d), ['2026-11-01', '2026-11-30']);
  assert.deepEqual(windowFor('Yearly', d), ['2025-12-01', '2026-11-30']);
  assert.deepEqual(windowFor('Monthly', '2024-02-29'), [
    '2024-02-01',
    '2024-02-29',
  ]);
  assert.deepEqual(windowFor('Weekly', '2026-12-06'), [
    '2026-11-30',
    '2026-12-06',
  ]);
  assert.deepEqual(windowFor('All', d, '2024-12-08'), ['2024-12-08', d]);
  assert.throws(() => windowFor('Bad', d));
});
test('current and earlier counters use exact boundaries, not latest lifetime', () => {
  const r = run({
    posts: [
      media('prior', before, [open, 30], [close, 90]),
      media(
        'in',
        '2026-12-12T16:00:00+08:00',
        ['2026-12-14T00:00:00Z', 150],
        [close, 25],
      ),
      media('out', close, [close, 500]),
    ],
  });
  assert.equal(r.published.length, 1);
  assert.equal(r.published[0].lifetime, 150);
  assert.equal(r.published[0].earned, 25);
  assert.deepEqual(r.attribution, {
    status: 'partial',
    newViews: 25,
    earlierViews: 60,
    unattributed: 15,
    overage: 0,
    measured: 2,
    eligible: 2,
  });
});
test('no snapshots cannot imply earlier activity or a false zero', () => {
  const r = run({
    posts: [
      media('p', open, ['2026-12-14T08:00:00Z', 81]),
      media('q', before, [close, 50]),
    ],
  });
  assert.equal(r.attribution.status, 'unavailable');
  assert.equal(r.attribution.unattributed, 100);
  assert.equal(r.attribution.newViews, null);
  assert.equal(r.attribution.earlierViews, null);
  assert.equal(r.published[0].earned, null);
  assert.equal(run().attribution.status, 'unavailable');
});
test('counter corrections, even with a later rebound, are excluded', () => {
  const p = media(
    'reset',
    before,
    [open, 40],
    ['2026-12-12T12:00:00Z', 20],
    [close, 50],
  );
  const r = run({ posts: [p, media('p', open, [close, 0])] });
  assert.equal(r.attribution.earlierViews, null);
  assert.equal(r.attribution.newViews, 0);
  assert.equal(r.attribution.status, 'partial');
  assert.equal(r.exceptions[0].reason, 'counter revision');
});
test('overage remains visible and no negative balance is invented', () => {
  const a = run({ posts: [media('p', open, [close, 105])] }).attribution;
  assert.equal(a.status, 'mismatch');
  assert.equal(a.overage, 5);
  assert.equal(a.unattributed, null);
});
test('limit applied after selection and after attribution', () => {
  const r = run({
    posts: [
      media('later', close, [close, 9999]),
      media('a', open, [close, 1]),
      media('b', open, [close, 99]),
    ],
    limit: 1,
  });
  assert.deepEqual(
    r.published.map((x) => x.id),
    ['b'],
  );
  assert.equal(r.attribution.newViews, 100);
  assert.equal(r.attribution.status, 'balanced');
});
test('coverage, nulls, signed adjustments, sorted CSV and no incomplete days', () => {
  const days = [
    day('2026-12-13', 5, { still_counting: true }),
    day(d, 0, { follows: 6, unfollows: 4 }),
    day('2026-12-10', 12, { total_interactions: -1, follows: 3 }),
  ];
  const r = run({
    days,
    start: '2026-12-10',
    end: '2026-12-13',
    posts: [media('a', open)],
  });
  assert.equal(r.totals.total_interactions, -1);
  assert.equal(r.totals.views, 12);
  assert.equal(r.totals.website_clicks, null);
  assert.equal(r.totals.net, 2);
  assert.equal(r.coverage.net, 1);
  assert.equal(r.missing, 1);
  assert.equal(r.provisional, 1);
  assert.equal(r.attribution.status, 'incomplete');
  assert.equal(r.attribution.unattributed, null);
  assert.deepEqual(
    r.csv
      .trim()
      .split('\r\n')
      .slice(1)
      .map((x) => x.split(',')[0]),
    ['2026-12-10', d],
  );
  assert.equal(run({ days: [] }).totals.views, null);
  assert.equal(run({ days: [day(d, 0)] }).totals.views, 0);
});
test('splits expose a missing balance and an overcount on different days', () => {
  const r = run({
    start: '2026-12-11',
    days: [
      day(d, 10, { 'views:media_product_type:POST': 9 }),
      day('2026-12-11', 10, { 'views:media_product_type:REEL': 11 }),
    ],
  });
  assert.equal(r.media.residual, 0);
  assert.equal(r.media.mismatchedDays, 2);
});
test('displayed dates are filtered without turning display counters into events', () => {
  const xs = [{ day: '2026-12-06' }, { day: d }, { day: '2026-12-13' }];
  assert.deepEqual(filterDisplay(xs, d, d), [xs[1]]);
  assert.deepEqual(filterDisplay(xs, '2026-12-06', d), xs.slice(0, 2));
});
test('reject invalid, ambiguous, duplicate, unsafe and out-of-order inputs', () => {
  for (const options of [
    { start: '2026-02-30' },
    { end: '2025-12-01' },
    { days: [day(d, 1), day(d, 1)] },
    { days: [day(d, -5)] },
    { days: [day(d, '=1+2')] },
    { days: [{ day: d }] },
    { days: [day(d, Number.MAX_SAFE_INTEGER + 1)] },
    { posts: [media('a', open), media('a', open)] },
    { posts: [media('a', open, [open, 3], [open, 4])] },
    { posts: [media('a', '2026-12-12T15:00:00')] },
    { posts: [media('a', open, [before, 1])] },
    { posts: [media('a', '2026-02-30T11:11:00Z')] },
    { limit: -1 },
  ])
    assert.throws(() => run(options));
});
test('null boundary readings do not suppress the account or last known counter', () => {
  const r = run({
    posts: [
      media('new', open, [open, 5], [close, null]),
      media('old', before, [open, null], [close, 19]),
    ],
  });
  assert.equal(r.totals.views, 100);
  assert.equal(r.published[0].lifetime, 5);
  assert.equal(r.published[0].earned, null);
  assert.equal(r.attribution.status, 'unavailable');
  assert.deepEqual(
    r.exceptions.map((x) => x.reason),
    ['closing unavailable', 'opening unavailable'],
  );
});
test('retain known category observations when the account total is missing', () => {
  const r = run({
    days: [day(d, null, { 'views:media_product_type:REEL': 12 })],
  });
  assert.equal(r.media.values.REEL, 12);
  assert.equal(r.media.residual, null);
  assert.equal(r.media.mismatchedDays, 0);
});
