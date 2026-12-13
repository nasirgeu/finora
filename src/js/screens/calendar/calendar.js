/**
 * Calendar
 *
 * Month view of bills, EMIs, SIPs and reminders.
 */

let CALM = CURM;
let CALD = TD;

SC.calendar = () => {
  const first = pd(CALM + '-01');
  const off = (first.getDay() + 6) % 7;
  const n = dimk(CALM);
  const ev = upcoming(addD(CALM + '-01', -off), dayK(CALM, n));
  const days = [];
  for (let i = 0; i < 42; i++) {
    const d = addD(CALM + '-01', i - off);
    if (i >= 35 && mkOf(d) != CALM) break;
    days.push(d);
  }
  const sel = ev.filter(e => e.d == CALD);
  const kc = {
    Bill: '#5F6BD8',
    SIP: '#635BFF',
    EMI: '#8C6A3B',
    'Card bill': '#c8352c',
    Insurance: '#4C7A9A',
    'FD maturity': '#16803f',
    Salary: '#16803f',
    PPF: '#5F6BD8',
  };
  return {
    title: 'Calendar',
    right: `<button class="nbtn" data-act="calT" aria-label="Today">${ic('calendar-check')}</button>`,
    body: [
      `<div class="card">`,
      `<div class="flex" style="justify-content:space-between;margin-bottom:6px">`,
      `<button class="nbtn" data-act="calM" data-d="-1" aria-label="Previous month">${ic('chevron-left')}</button>`,
      `<b style="font-size:17px">${mlong(CALM)}</b>`,
      `<button class="nbtn" data-act="calM" data-d="1" aria-label="Next month">${ic('chevron-right')}</button>`,
      `</div>\n <div class="cal">`,
      ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="dh">${x}</div>`).join(''),
      days
        .map(d => {
          const e = ev.filter(x => x.d == d);
          return [
            `<button class="${mkOf(d) != CALM ? 'o' : ''} ${d == TD ? 'td' : ''} ${d == CALD ? 'sel' : ''}" data-act="calD" data-d="${d}" aria-label="${dlab(d)}${e.length ? ', ' + e.length + ' events' : ''}">`,
            `${+d.slice(8)}`,
            `<span class="dots">`,
            e
              .slice(0, 3)
              .map(x => `<i style="background:${d == CALD ? '' : kc[x.kind]}"></i>`)
              .join(''),
            `</span>`,
            `</button>`,
          ].join('');
        })
        .join(''),
      `</div>`,
      `</div>\n <div class="sh">`,
      `<span>`,
      `${pd(CALD).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`,
      `</span>`,
      `</div>`,
      `<div class="list">`,
      sel.length
        ? sel
            .map(e =>
              li({
                icon: ibd(e.ic, kc[e.kind]),
                t1: esc(e.name),
                t2: e.kind + (e.paid ? ' · paid' : ''),
                rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '',
                act: 'evt',
                ds: `data-e="${esc(JSON.stringify(e))}"`,
              })
            )
            .join('')
        : empty('calendar', 'Nothing scheduled'),
      `</div>\n <div class="sh">This month</div>`,
      `<div class="list">`,
      ev
        .filter(e => mkOf(e.d) == CALM)
        .map(e =>
          li({
            icon: ibd(e.ic, kc[e.kind]),
            t1: esc(e.name),
            t2: dshort(e.d) + ' · ' + e.kind + (e.paid ? ' · paid' : ''),
            rt: e.amt ? `<span class="num ${e.inflow ? 'pos' : ''}">${M(e.amt)}</span>` : '',
            act: 'evt',
            ds: `data-e="${esc(JSON.stringify(e))}"`,
          })
        )
        .join(''),
      `</div>\n <div class="legend">`,
      Object.entries(kc)
        .slice(0, 7)
        .map(([k, c]) => `<span><b style="background:${c}"></b>${k}</span>`)
        .join(''),
      `</div>`,
    ].join(''),
  };
};

A.calM = d => {
  CALM = addM(CALM, +d.d);
  CALD = CALM == CURM ? TD : CALM + '-01';
  rr();
};

A.calD = d => {
  CALD = d.d;
  if (mkOf(d.d) != CALM) CALM = mkOf(d.d);
  rr();
};

A.calT = () => {
  CALM = CURM;
  CALD = TD;
  rr();
};
