'use strict';
const el = (id) => document.getElementById(id);
const data = JSON.parse(el('report').textContent);
const num = (n) => (n == null ? '—' : n.toLocaleString('en-US'));
const colors = [
  '#bf3e28',
  '#e89d48',
  '#15695c',
  '#343748',
  '#8179ae',
  '#a86971',
  '#6a7671',
  '#8c642e',
];
const names = {
  STORY: 'Stories',
  CAROUSEL_CONTAINER: 'Carousels',
  REEL: 'Reels',
  POST: 'Posts',
  AD: 'Ads',
  LIVE: 'Live',
  CAROUSEL_ITEM: 'Carousel items',
  DEFAULT_DO_NOT_USE: 'Other format',
  FOLLOWER: 'Followers',
  NON_FOLLOWER: 'Non-followers',
  UNKNOWN: 'Unknown',
};
const shortDay = (d) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
const extent = (a, b) =>
  a === b ? shortDay(a) : shortDay(a) + ' – ' + shortDay(b);
const malaysia = (ts) =>
  new Date(ts).toLocaleString('en-GB', {
    timeZone: 'Asia/Kuala_Lumpur',
    hour: '2-digit',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hourCycle: 'h23',
  });
let tab = 'Daily',
  group = 'Format',
  mode = 'after',
  page = 0;
function press(id, value) {
  for (const button of el(id).children)
    button.setAttribute(
      'aria-pressed',
      String((button.dataset.mode || button.textContent) === value),
    );
}
function buttons(id, fn) {
  for (const button of el(id).children)
    button.onclick = () => fn(button.dataset.mode || button.textContent);
}
function breakdown() {
  const r = data[tab],
    total = r.totals.views;
  press('group', group);
  const groupData = group === 'Format' ? r.media : r.audience;
  const items = Object.entries(groupData.values).filter(([, n]) => n != null);
  const complete = r.coverage.views === r.expected;
  const ok =
    total > 0 &&
    !groupData.mismatchedDays &&
    items.reduce((s, [, n]) => s + n, 0) === total &&
    complete;
  const pct = (n) =>
    !ok
      ? '—'
      : n > 0 && (n * 100) / total < 0.01
        ? '&lt;0.01%'
        : ((n * 100) / total).toFixed(2) + '%';
  el('chart').hidden = !ok;
  el('chart').innerHTML = !ok
    ? ''
    : items
        .map(
          ([, n], i) =>
            '<span style="background:' +
            colors[i] +
            ';width:' +
            (n * 100) / total +
            '%"></span>',
        )
        .join('');
  el('legend').innerHTML = items
    .map(
      ([k, n], i) =>
        '<div class="legend"><span><i style="background:' +
        colors[i] +
        '"></i>' +
        names[k] +
        '</span><strong>' +
        num(n) +
        '</strong><span>' +
        pct(n) +
        '</span></div>',
    )
    .join('');
  el('check').textContent = ok
    ? '✓  ' + num(total) + ' views accounted for'
    : !items.length
      ? 'No breakdown available'
      : complete && total === 0 && !groupData.mismatchedDays
        ? 'No views reported'
        : 'Incomplete or inconsistent breakdown · shares hidden';
}
function showTable() {
  const r = data[tab],
    seven = mode === 'week';
  const start = seven ? r.range.sevenStart : r.start;
  const rows =
    mode === 'before'
      ? r.display
      : r.display.filter((x) =>
          (seven ? r.seven : r.selected).includes(x.rank),
        );
  const offset = 8 * page;
  press('mode', mode);
  el('scope').textContent =
    mode === 'before'
      ? 'Before · ' +
        r.display.length +
        ' original rows, including ' +
        (r.display.length - r.selected.length) +
        ' outside the period.'
      : seven
        ? '7 days · ' +
          rows.length +
          ' sample rows from ' +
          extent(start, r.end) +
          '. Only this table changes. The summary and CSV stay on Daily.'
        : 'After · ' +
          rows.length +
          ' of ' +
          r.display.length +
          ' sample rows match ' +
          extent(start, r.end) +
          '.';
  el('rows').innerHTML = rows
    .slice(offset, offset + 8)
    .map(({ rank, day, v }) => {
      const status =
        day < start ? 'Earlier' : day > r.end ? 'Later' : 'In range';
      return (
        '<tr><td>#' +
        rank +
        '</td><td>' +
        shortDay(day) +
        '</td><td>' +
        (v === '-' ? '—' : v) +
        '</td><td><span class="' +
        (status === 'In range' ? 'yes' : 'no') +
        '">' +
        status +
        '</span></td></tr>'
      );
    })
    .join('');
  el('pageInfo').textContent =
    (rows.length ? offset + 1 : 0) +
    '–' +
    Math.min(rows.length, offset + 8) +
    ' of ' +
    rows.length;
  el('prev').disabled = page === 0;
  el('next').disabled = offset + 8 >= rows.length;
}
function render() {
  const r = data[tab],
    size = r.display?.length || 0,
    inside = r.selected?.length || 0,
    early = r.display?.filter((x) => x.day < r.start).length;
  press('tabs', tab);
  el('dates').textContent = extent(r.start, r.end) + ' · Meta Pacific time';
  el('time').textContent =
    'Malaysia time · ' +
    malaysia(r.range.open) +
    ' to ' +
    malaysia(r.range.close);
  el('exportText').textContent =
    'Activity CSV · ' + r.count + (r.count === 1 ? ' day' : ' days');
  el('views').textContent = num(r.totals.views);
  el('viewCoverage').hidden = r.coverage.views === r.expected;
  el('viewCoverage').textContent =
    'View counts available for ' +
    r.coverage.views +
    ' of ' +
    r.expected +
    (r.expected === 1 ? ' day.' : ' days.');
  el('cutoff').textContent = 'Instagram · through ' + shortDay(data.Daily.end);
  el('export').disabled = !r.count;
  el('notice').hidden = !r.missing && !r.provisional;
  el('notice').textContent =
    r.count +
    ' of ' +
    r.expected +
    ' days included. ' +
    r.missing +
    ' missing, ' +
    r.provisional +
    ' still counting.';
  el('summary').classList.toggle('nosample', !size);
  el('sample').hidden = el('ranking').hidden = !size;
  el('size').textContent = ' / ' + size + ' rows';
  el('ticks').style.gridTemplateColumns =
    'repeat(' + Math.min(size || 1, 50) + ',1fr)';
  if (size) {
    el('inside').textContent = inside;
    el('ticks').innerHTML = r.display
      .map(
        (x) =>
          '<span class="' +
          (r.selected.includes(x.rank) ? 'hit' : 'miss') +
          '"></span>',
      )
      .join('');
    el('counts').textContent =
      early +
      ' earlier   /   ' +
      inside +
      ' in range   /   ' +
      (size - inside - early) +
      ' later';
    const match = r.display.filter((x) => r.selected.includes(x.rank));
    const known = match.filter((x) => x.v !== '-').length;
    const rounded = match.filter((x) => /[KM]$/.test(x.v)).length;
    const exact =
      inside > 0 &&
      Number.isSafeInteger(match.reduce((s, r) => s + Number(r.v), 0)) &&
      match.every((x) => /^\d+$/.test(x.v));
    el('why').textContent = exact
      ? num(match.reduce((sum, x) => sum + Number(x.v), 0)) +
        ' views on these ' +
        inside +
        ' rows'
      : known + ' of ' + inside + ' rows show a view count';
    el('reason').textContent = exact
      ? 'Post counters can include later views. Subtracting ' +
        num(match.reduce((sum, x) => sum + Number(x.v), 0)) +
        ' from ' +
        num(r.totals.views) +
        ' cannot tell us how many views older content earned. That split needs dated post readings.'
      : rounded +
        ' rounded, ' +
        (inside - known) +
        ' missing. These counters can include views earned outside the period. The export cannot split views by post age.';
    if (!inside) {
      el('why').textContent = 'No matching rows';
      el('reason').textContent =
        'This sample cannot establish whether other posts were published in the period.';
    } else if (r.coverage.views !== r.expected)
      el('reason').textContent =
        'Account coverage is incomplete. Post counters can include views from other dates.';
  }
  el('mode').querySelector('[data-mode="week"]').hidden = tab !== 'Daily';
  el('metrics').innerHTML = Object.entries({
    total_interactions: 'Interactions',
    profile_views: 'Profile visits',
    website_clicks: 'Website taps',
    follows: 'Follows',
    unfollows: 'Unfollows',
    net: 'Net growth',
  })
    .map(
      ([k, label]) =>
        '<div><span>' +
        label +
        '</span><strong>' +
        (k === 'net' && r.totals[k] > 0 ? '+' : '') +
        num(r.totals[k]) +
        '</strong>' +
        (r.coverage[k] < r.expected
          ? '<small>' + r.coverage[k] + ' of ' + r.expected + ' days</small>'
          : '') +
        '</div>',
    )
    .join('');
  breakdown();
  if (size) showTable();
  plotPeriod(tab, r.points);
}
buttons('tabs', (name) => {
  tab = name;
  page = 0;
  if (mode === 'week' && tab !== 'Daily') mode = 'after';
  render();
});
buttons('group', (name) => {
  group = name;
  breakdown();
});
buttons('mode', (name) => {
  mode = name;
  page = 0;
  showTable();
});
el('prev').onclick = () => {
  page--;
  showTable();
  if (el('prev').disabled) el('next').focus({ preventScroll: true });
};
el('next').onclick = () => {
  page++;
  showTable();
  if (el('next').disabled) el('prev').focus({ preventScroll: true });
};
el('export').onclick = () => {
  const r = data[tab],
    link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([r.csv], { type: 'text/csv;charset=utf-8' }),
  );
  link.download = 'Instagram-' + tab + '-' + r.start + '-to-' + r.end + '.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};
document.querySelector('main').hidden = false;
render();

el('fallback').hidden = true;
