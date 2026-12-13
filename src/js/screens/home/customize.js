/**
 * Customize Home
 *
 * Reorder and hide Home sections.
 */

A.customize = () => {
  const names = {
    spent: 'Spending this month',
    top: 'Where it went',
    nw: 'Net worth',
    month: 'Overview',
    safe: 'Safe to spend',
    kpi: 'At a glance',
    ive: 'Income vs expenses',
    savings: 'Savings trend',
    cats: 'Expense categories',
    alloc: 'Investment allocation',
    goals: 'Goals',
    recent: 'Recent transactions',
    upcoming: 'Upcoming',
    insights: 'Finora AI insights',
    health: 'Health score',
  };
  const draw = sb => {
    sb.innerHTML = [
      `<p class="hint"`,
      ` style="margin:0 0 10px;padding:0 4px">Turn sections on or off and change their order.</p>`,
      `<div class="list cz">`,
      S.set.dash.order
        .map((k, i) =>
          [
            `<div class="li noic" data-key="${k}">`,
            `<div class="mid">`,
            `<div class="t1">${names[k]}</div>`,
            `</div>`,
            `<button class="mv" data-mv="${i}" data-d="-1" aria-label="Move ${names[k]} up" ${i == 0 ? 'disabled' : ''}>`,
            ic('arrow-up'),
            `</button>`,
            `<button class="mv" data-mv="${i}" data-d="1" aria-label="Move ${names[k]} down" `,
            i == S.set.dash.order.length - 1 ? 'disabled' : '',
            `>`,
            ic('arrow-down'),
            `</button>`,
            `<span class="tg">`,
            `<input type="checkbox" data-sw="${k}" ${S.set.dash.off.includes(k) ? '' : 'checked'} aria-label="Show ${names[k]}">`,
            `<i>`,
            `</i>`,
            `</span>`,
            `</div>`,
          ].join('')
        )
        .join(''),
      `</div>`,
    ].join('');
    icons();
  };
  sheet({
    title: 'Customize Home',
    ok: 'Done',
    body: '',
    mount(sb) {
      draw(sb);
      sb.addEventListener('click', e => {
        const m = e.target.closest('[data-mv]');
        if (m) {
          const i = +m.dataset.mv;
          const j = i + +m.dataset.d;
          const o = S.set.dash.order;
          if (j < 0 || j >= o.length) return;
          const pos = {};
          sb.querySelectorAll('[data-key]').forEach(
            r => (pos[r.dataset.key] = r.getBoundingClientRect().top)
          );
          [o[i], o[j]] = [o[j], o[i]];
          save();
          draw(sb);
          rr();
          sb.querySelectorAll('[data-key]').forEach(r => {
            const d = pos[r.dataset.key] - r.getBoundingClientRect().top;
            if (d) {
              r.style.transition = 'none';
              r.style.transform = `translateY(${d}px)`;
              r.getBoundingClientRect();
              r.style.transition = 'transform .26s cubic-bezier(.2,.8,.2,1)';
              r.style.transform = '';
            }
          });
        }
        const w = e.target.closest('[data-sw]');
        if (w) {
          const k = w.dataset.sw;
          S.set.dash.off = w.checked ? S.set.dash.off.filter(x => x != k) : [...S.set.dash.off, k];
          save();
          rr();
        }
      });
    },
  });
};
