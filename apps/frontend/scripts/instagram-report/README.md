# Instagram period reports

Generate one self-contained HTML report for one Instagram account from a local daily activity export. Open the result in a browser with JavaScript enabled. The report works offline. It does not change the application's analytics route, query a platform API or sync data.

## Build a report

Run the commands from this directory with Node.js 20 or later. The scripts use Node built-ins. Keep both the input and output in a private location. The HTML contains the selected account's history, including all five CSV downloads. Anyone with the file can read it. The commands require a new output path and request owner-only file permissions.

```sh
node build.mjs activity.csv report.html
```

To export just one period, run the following command. This also prints the totals and per-metric day counts to the terminal.

```sh
node export.mjs activity.csv Daily day.csv
```

Use the original flat, unquoted history CSV from the Hub. Columns are matched by name. Extra fields such as `reach`, `followers_total` and `source` are allowed. The sample below shows the eight required fields. A period download from this tool lacks `still_counting` and cannot serve as the original history.

```csv
day,still_counting,views,follows,unfollows,total_interactions,profile_views,website_clicks
2024-02-28,false,15,1,2,3,2,1
2024-02-29,false,37,4,1,8,6,0
2024-03-01,true,9,1,0,0,0,0
```

Save the example as `activity.csv`. The Daily command above exports 29 February with 37 views. The latest complete week ran from 19 to 25 February, before the sample starts. The Weekly tab opens and reports seven missing days. Only its CSV download is disabled. The command line prints the empty date range and leaves the output untouched. Use a history file covering that week to try Weekly.

If the destination already exists, choose a new filename. Both commands return a nonzero exit status and print one line to standard error on failure.

Use one row per Pacific reporting date. The building process needs at least one completed day with a views reading. A blank field means unavailable. Zero is a reading. Counts must be safe integers. Only interactions can have signed source adjustments. Unknown view breakdowns cause an error. See `viewFields` in `src/report.mjs` for the supported optional categories. The output CSV has a date, seven metrics including net growth and eleven breakdown fields. It omits unrelated source columns.

## Read the graphs

The newest day marked `still_counting=false` sets the cutoff. The displayed Malaysia end time is exclusive. A new export can contain revisions for older dates.

| Selection | Totals, publication filter and CSV | Graphs |
| --- | --- | --- |
| Daily | Latest completed day | Fourteen days ending on that date for context |
| Weekly | Last completed Monday through Sunday | Daily readings |
| Monthly | Last completed calendar month | Daily readings |
| Yearly | Twelve completed months | Monthly sums |
| All | First completed views reading through the cutoff | Monthly sums within those dates |

Use the metric menus to switch between views, interactions, profile visits and website taps on the line chart, or net growth, follows and unfollows on the bar chart. Point, tap or focus either graph and use the arrow keys, Home or End. Both charts select the same date. The cursor never changes the period or its download.

Missing readings leave gaps. A partial sum uses only observed days and shows its coverage. An asterisk marks a month cut short by the date range. A day contributes to net growth only when both follow counts exist. Breakdown shares are hidden if the available counts cannot reconcile to account views. Format and audience are alternative breakdowns of the same total.

## Compare a ranking sample

Optionally supply a local snapshot of up to 500 ranked rows per period. Each period must match that tab's exact dates. Each row is a displayed publication day and a string counter. Use a dash for unavailable counts. Omitted tabs have no sample panel.

```json
{
  "Daily": {
    "start": "2024-02-29",
    "end": "2024-02-29",
    "rows": [["2024-02-29", "34"], ["2024-02-25", "1.2K"]]
  }
}
```

```sh
node build.mjs activity.csv review.html ranking.json
```

The table starts with matching dates and preserves source ranks. **Before filter** reveals the original sample. On Daily, **7 days** changes only this table. A capped sample cannot recover omitted posts. A post's current counter can include activity earned outside the selected dates. Subtracting post counters from account views cannot measure views from older content.

For a full catalogue, `report()` in `src/report.mjs` accepts zoned publication timestamps and optional cumulative readings. It filters publications before applying the display limit. Estimates of views earned use comparable counters at exact Pacific boundaries or zero at publication for new media. Missing boundaries and observed declines leave the affected deltas unknown. Keep populations, definitions and account scope consistent. Check the returned coverage, exceptions and attribution status before using estimates.

## Verify

```sh
node --test test/*.test.mjs
```

The suite covers date boundaries and daylight saving, incomplete history, signed values, counter revisions, ranking limits, graph points, CSV correctness, malformed inputs and safe output handling. For a browser check with the sample above, Daily shows 37 views and +3 net growth. Moving to 28 February shows 15 and −1 in the graphs while the Daily CSV still has just 29 February. The ranking comparison selects one of the two supplied rows.

For additional browser checks in a development environment with Playwright and Chromium available, run the command below. Set `CHROME_BIN` to use an existing Chromium executable. Neither tool is needed to generate reports.

```sh
node --test checks/browser.cjs
```
