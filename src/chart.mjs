// Draws the backtest as a static SVG (log scale, growth of $1).
export function chart(result) {
  const W = 960, H = 480, L = 56, R = 190, T = 84, B = 40, lo = 0.2, hi = 100;
  const t = result.months.map(m => Date.parse(m)), x = v => L + (v - t[0]) / (t[t.length - 1] - t[0]) * (W - L - R);
  const y = v => T + (Math.log(hi) - Math.log(v)) / (Math.log(hi) - Math.log(lo)) * (H - T - B);
  const lines = [['v2: long + short', result.versions.v2, '#257de0'], ['v1: long only', result.versions.v1, '#f47230'], ['Holding BTC', result.btc, '#00b894']];
  const txt = (px, py, s, o = '') => `<text x="${px.toFixed(1)}" y="${py.toFixed(1)}" ${o}>${s}</text>`;
  const cuts = [[Date.UTC(2018, 0, 1), 'Rules chosen here'], [Date.UTC(2023, 0, 1), 'Then checked here'], [Date.UTC(2025, 3, 1), 'Held back']];
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif" font-size="13" fill="#666666" role="img" aria-label="Backtest growth of one dollar for v1, v2 and holding Bitcoin, 2018 to 2026">`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    txt(16, 28, 'Backtest: growth of $1 since January 2018', 'font-size="18" font-weight="600" fill="#191919"'),
    txt(16, 48, 'Log scale, monthly, after 0.1% fees per side. Simulated on past prices, not live results.')];
  for (const v of [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100]) out.push(`<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#e7e7e7"/>`, txt(L - 8, y(v) + 4, '$' + v, 'text-anchor="end"'));
  for (let yr = 2018; yr <= 2026; yr++) out.push(txt(x(Date.UTC(yr, 0, 1)), H - 16, yr, 'text-anchor="start"'));
  for (const [c, label] of cuts) { if (c > t[0]) out.push(`<line x1="${x(c).toFixed(1)}" x2="${x(c).toFixed(1)}" y1="${T - 14}" y2="${H - B}" stroke="#666666" stroke-width="1.5" stroke-dasharray="6 4"/>`); out.push(txt(x(c) + (c > t[0] ? 6 : 0), T - 6, label)); }
  for (const [name, s, color] of lines) {
    const n = s.monthly.length - 1, end = s.monthly[n];
    out.push(`<polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" points="${s.monthly.map((v, i) => x(t[i]).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}"/>`,
      `<circle cx="${x(t[n]).toFixed(1)}" cy="${y(end).toFixed(1)}" r="4" fill="${color}" stroke="#ffffff" stroke-width="2"/>`,
      txt(x(t[n]) + 12, y(end) - 2, name, 'fill="#191919" font-weight="600"'), txt(x(t[n]) + 12, y(end) + 14, `$${end.toFixed(1)}, worst drop ${s.periods.All.worstDropPct}%`));
  }
  return out.join('\n') + '\n</svg>\n';
}
