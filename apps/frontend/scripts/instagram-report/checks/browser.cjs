// Optional development check using Playwright and local synthetic data only.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

let browser;
const header =
  'day,still_counting,views,follows,unfollows,total_interactions,profile_views,website_clicks,views:media_product_type:REEL';
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || chromium.executablePath(),
  });
});
after(async () => {
  await browser?.close();
});
async function open(t, rows) {
  const { buildData, render } = await import('../build.mjs');
  const page = await browser.newPage({ offline: true });
  t.after(() => page.close());
  await page.setContent(render(buildData([header, ...rows].join('\n'))));
  return page;
}

test('a missing account reading and a positive breakdown cannot imply zero views', async (t) => {
  const page = await open(t, [
    '2024-02-28,false,0,1,0,0,0,0,0',
    '2024-02-29,false,,0,0,0,0,0,30',
  ]);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  assert.match(await page.locator('#legend').innerText(), /30/);
  assert.match(await page.locator('#check').innerText(), /Incomplete/);
  assert.equal(await page.locator('#chart').isVisible(), false);
});

test('small gains stay above zero, losses below and zeros on the baseline', async (t) => {
  const page = await open(t, [
    '2024-02-26,false,1,1000,0,0,0,0,1',
    '2024-02-27,false,1,1,0,0,0,0,1',
    '2024-02-28,false,1,1,1,0,0,0,1',
    '2024-02-29,false,1,0,1000,0,0,0,1',
  ]);
  const chart = page.locator('#growth .surface');
  await chart.press('ArrowLeft');
  assert.equal(await page.locator('#growth .reading strong').innerText(), '0');
  const zero = Number(await chart.locator('.marker').getAttribute('cy'));
  const bars = await chart
    .locator('rect')
    .evaluateAll((nodes) =>
      nodes.map((n) => [n.y.baseVal.value, n.height.baseVal.value]),
    );
  assert.equal(bars.length, 4);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' vs ' + b);
  for (const [y, h] of bars.slice(0, 2)) near(y + h, zero);
  near(bars[2][0] + bars[2][1] / 2, zero);
  near(bars[3][0], zero);
});
