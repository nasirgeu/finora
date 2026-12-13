/**
 * Health score screen
 *
 * Explains each component of the health score.
 */

SC.health = () => {
  const h = health();
  const ks = agg().keys.slice(-7, -1);
  const hist = ks.map(k => ({ k, s: health(k).score }));
  const weak = h.comp.slice().sort((a, b) => a.s - b.s);
  const tips = {
    'Savings rate': 'Automate a transfer to savings on salary day, before you spend.',
    'Emergency fund': `Build liquid savings to ${M(h.avgExp * 6, { show: true })} (6 months of expenses).`,
    'Debt-to-income': 'Prepay the highest-rate loan first — the personal loan at 12.5%.',
    'Budget adherence': 'Review the categories over limit and raise or tighten them.',
    'Cash flow stability': 'Smooth out big one-off spends by saving for them in advance.',
    Diversification: 'Avoid having more than a third of assets in one class.',
    'Goal progress': 'Increase monthly contributions to goals that are behind.',
  };
  return {
    title: 'Health score',
    body: [
      `<div class="card" style="text-align:center">`,
      ring(
        h.score,
        130,
        h.score >= 70 ? 'var(--pos)' : h.score >= 50 ? 'var(--warn)' : 'var(--neg)',
        12,
        h.score
      ),
      `<div style="font-weight:600;font-size:17px;margin-top:6px">`,
      h.score >= 80
        ? 'Excellent'
        : h.score >= 70
          ? 'Good'
          : h.score >= 50
            ? 'Fair'
            : 'Needs attention',
      `</div>`,
      `<div class="small sub">Out of 100 · weighted average of seven measures</div>`,
      `</div>\n <div class="sh">Trend · last 6 months</div>`,
      `<div class="card">`,
      cLine({
        labels: hist.map(x => mlab(x.k)),
        series: [{ name: 'Score', col: 'var(--acc)', vals: hist.map(x => x.s), area: true }],
        h: 110,
      }),
      `<div`,
      ` class="tiny sub">Past scores use balances and spending as they were at each month end.</div>`,
      `</div>\n <div class="sh">How it’s calculated</div>`,
      `<div class="list">`,
      h.comp
        .map(c =>
          [
            `<div class="li noic" style="display:block">`,
            `<div class="flex" style="justify-content:space-between">`,
            `<b>${c.k}</b>`,
            `<span class="small sub">weight ${c.w}% · <b class="${c.s >= 70 ? 'pos' : c.s >= 40 ? 'warn' : 'neg'}">`,
            `${Math.round(c.s)}`,
            `</b>`,
            `</span>`,
            `</div>`,
            `<div class="small" style="margin:4px 0 6px">${esc(c.v)}</div>`,
            bar(c.s, c.s >= 70 ? 'var(--pos)' : c.s >= 40 ? 'var(--warn)' : 'var(--neg)'),
            `<div class="tiny sub" style="margin-top:6px">${c.why}</div>`,
            `</div>`,
          ].join('')
        )
        .join(''),
      `</div>\n <div class="sh">What would help most</div>`,
      `<div class="list">`,
      weak
        .slice(0, 3)
        .map(c =>
          li({
            icon: ibx('lightbulb', '#a46400'),
            t1: c.k,
            t2: `<span style="white-space:normal">${tips[c.k]}</span>`,
          })
        )
        .join(''),
      `</div>`,
    ].join(''),
  };
};
