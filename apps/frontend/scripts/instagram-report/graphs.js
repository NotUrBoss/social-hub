'use strict';
// Both graphs share one date cursor. Graph selections never change the export.
function plotPeriod(tab, points) {
  const last = points.length - 1;
  let cursor = last;
  const monthly = tab === 'Yearly' || tab === 'All';
  const hint =
    tab === 'Daily'
      ? '14-day context · totals and CSV cover one day'
      : monthly
        ? 'Monthly totals · partial months marked *'
        : 'Daily totals · selected period';
  el('horizon').textContent = hint;
  document.querySelector('.trends').classList.toggle('monthly', monthly);
  const short = (p) =>
    new Date(p.start + 'T00:00:00Z').toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      month: 'short',
      ...(monthly ? { year: '2-digit' } : { day: 'numeric' }),
    }) + (p.partial ? '*' : '');
  const views = ['activity', 'growth'].map((id) => {
    const root = el(id),
      select = root.querySelector('select');
    const graph = root.querySelector('.surface');
    const bars = id === 'growth';
    const color = bars ? '#116151' : '#ba412c';
    const readout = root.querySelector('.reading');
    let locate;
    const width = () => Math.max(190, Math.floor(graph.clientWidth));
    const x0 = 48,
      top = 10,
      bottom = 144;
    function draw() {
      const field = select.value,
        metric = select.selectedOptions[0].textContent;
      const w = width(),
        step = (w - x0 - 9) / points.length;
      const x = (i) => x0 + step * (i + 0.5);
      const ys = points.map((p) => p.values[field]);
      const known = ys.filter((v) => v != null);
      const high = Math.max(0, ...known),
        low = Math.min(0, ...known);
      const scale = high - low || 1;
      const y = (n) => bottom - ((n - low) * (bottom - top)) / scale;
      const axis = (n) =>
        n.toLocaleString('en-US', {
          notation: 'compact',
          maximumFractionDigits: 1,
        });
      const baseline = y(0);
      let svg =
        '<svg width="100%" height="174" aria-hidden="true" viewBox="0 0 ' +
        w +
        ' 174">';
      const ticks =
        low < 0 && high > 0
          ? [low, 0, high]
          : [low, low + scale / 2, low + scale];
      for (const t of ticks) {
        if (!Number.isInteger(t)) continue;
        if (t !== 0 && Math.abs(y(t) - baseline) < 15) continue;
        svg +=
          '<path d="M' +
          x0 +
          ' ' +
          y(t) +
          ' H' +
          (w - 9) +
          '" stroke="' +
          (t === 0 ? '#9aaba0' : '#dddfd7') +
          '"/><text x="41" y="' +
          (y(t) + 4) +
          '" text-anchor="end">' +
          axis(t) +
          '</text>';
      }
      const labels = Math.min(
        points.length,
        Math.max(2, Math.floor((w - x0) / 68)),
      );
      const labelIndices = new Set(
        Array.from({ length: labels }, (_, i) =>
          Math.round((i * last) / Math.max(1, labels - 1)),
        ),
      );
      for (const i of labelIndices) {
        const anchor =
          last === 0
            ? 'middle'
            : i === 0
              ? 'start'
              : i === last
                ? 'end'
                : 'middle';
        const px = anchor === 'start' ? x0 : anchor === 'end' ? w - 8 : x(i);
        svg +=
          '<text x="' +
          px +
          '" y="166" text-anchor="' +
          anchor +
          '">' +
          short(points[i]) +
          '</text>';
      }
      if (!known.length) {
        svg +=
          '<text x="' +
          (w + x0) / 2 +
          '" y="64" text-anchor="middle">No readings</text>';
      }
      // End each run at missing values instead of drawing a line across a gap.
      const barWidth = Math.min(35, step * 0.66);
      for (let i = 0; i < ys.length; i++) {
        const v = ys[i];
        if (v == null) continue;
        const partial =
          points[i].partial || points[i].coverage[field] < points[i].days;
        const px = x(i),
          py = y(v);
        if (bars) {
          // Keep even the smallest bar on its own side of zero.
          const h = Math.max(1.3, Math.abs(py - baseline));
          const start =
            v > 0 ? baseline - h : v < 0 ? baseline : baseline - h / 2;
          svg +=
            '<rect x="' +
            (px - barWidth / 2) +
            '" width="' +
            barWidth +
            '" y="' +
            start +
            '" height="' +
            h +
            '" rx="2" fill="' +
            (v < 0 ? '#b63b29' : v === 0 ? '#4f625c' : color) +
            '" opacity="' +
            (partial ? 0.54 : 1) +
            '"/>';
        } else {
          if (ys[i - 1] != null) {
            const prev = x(i - 1),
              prevY = y(ys[i - 1]);
            const dash =
              partial ||
              points[i - 1].partial ||
              points[i - 1].coverage[field] < points[i - 1].days;
            svg +=
              '<path d="M' +
              prev +
              ' ' +
              baseline +
              ' V' +
              prevY +
              ' L' +
              px +
              ' ' +
              py +
              ' V' +
              baseline +
              ' Z" fill="#f8e6dc"/>';
            svg +=
              '<path d="M' +
              prev +
              ' ' +
              prevY +
              ' L' +
              px +
              ' ' +
              py +
              '" stroke="' +
              color +
              '" stroke-width="2.5" stroke-linecap="round" ' +
              (dash ? 'stroke-dasharray="4 4"' : '') +
              '/>';
          }
          svg +=
            '<circle cx="' +
            px +
            '" cy="' +
            py +
            '" r="' +
            (ys.length > 18 ? 2.3 : 3) +
            '" fill="' +
            (partial ? '#fff' : color) +
            '" stroke="' +
            color +
            '"/>';
        }
      }
      graph.innerHTML =
        svg +
        '<line y1="7" y2="146" stroke="#4f625c" stroke-dasharray="3 3"/><circle class="marker" r="5" stroke="#fff" stroke-width="2" fill="#212722"/></svg>';
      const line = graph.querySelector('line'),
        marker = graph.querySelector('.marker');
      graph.setAttribute('aria-valuemin', '1');
      graph.setAttribute('aria-valuemax', String(last + 1));
      graph.setAttribute(
        'aria-label',
        metric + ' by ' + (monthly ? 'month' : 'day'),
      );
      const partialCount = points.filter(
        (p) => p.values[field] != null && p.coverage[field] < p.days,
      ).length;
      const gaps = points.length - known.length;
      root.querySelector('.legendNote').textContent = [
        extent(points[0].start, points[last].end),
        gaps ? gaps + ' unavailable' : '',
        partialCount ? partialCount + ' incomplete' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      locate = (i) => {
        const p = points[i],
          v = ys[i];
        const reading =
          v == null
            ? 'Unavailable'
            : (field === 'net' && v > 0 ? '+' : '') + num(v);
        const date =
          extent(p.start, p.end) +
          (p.partial ? ' *' : '') +
          (p.coverage[field] < p.days && v != null
            ? ' · ' + p.coverage[field] + ' of ' + p.days + ' days'
            : '');
        readout.querySelector('strong').textContent = reading;
        readout.querySelector('span').textContent = date;
        line.setAttribute('x1', x(i));
        line.setAttribute('x2', x(i));
        marker.setAttribute('cx', x(i));
        marker.setAttribute('cy', v == null ? 0 : y(v));
        marker.setAttribute('visibility', v == null ? 'hidden' : 'visible');
        graph.setAttribute('aria-valuenow', String(i + 1));
        graph.setAttribute('aria-valuetext', date + ' · ' + reading);
      };
      graph.onpointerdown = graph.onpointermove = (e) => {
        if (e.pointerType === 'touch' && e.type === 'pointermove' && !e.buttons)
          return;
        setCursor(
          Math.floor(
            (e.clientX - graph.getBoundingClientRect().left - x0) / step,
          ),
        );
      };
      locate(cursor);
    }
    graph.onkeydown = (e) => {
      const indices = {
        ArrowLeft: cursor - 1,
        ArrowDown: cursor - 1,
        ArrowUp: cursor + 1,
        ArrowRight: cursor + 1,
        Home: 0,
        End: last,
      };
      if (!Object.hasOwn(indices, e.key)) return;
      e.preventDefault();
      setCursor(indices[e.key]);
    };
    select.onchange = draw;
    return { draw, move: (i) => locate(i) };
  });
  function setCursor(i) {
    cursor = Math.max(0, Math.min(last, i));
    views.forEach((v) => v.move(cursor));
  }
  function redraw() {
    views.forEach((v) => v.draw());
  }
  el('reset').onclick = () => setCursor(last);
  window.onresize = redraw;
  redraw();
}
