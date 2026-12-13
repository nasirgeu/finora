/**
 * Finora AI chat
 *
 * Chat screen and message handling.
 */

let CHAT = [];
let CFOBUSY = false;

SC.cfo = () => {
  if (!CHAT.length)
    CHAT = [
      {
        r: 'ai',
        t: 'Hi! I’m Finora AI, your personal CFO. I answer from the data in this app and tell you when something is missing. I don’t recommend specific investments.',
        by: '',
      },
    ];
  const sug = [
    'How much did I spend this month?',
    'What was my highest spending category this year?',
    'How much did I save in the last 12 months?',
    'How much money do I have across all accounts?',
    'Can I afford a ₹1 lakh purchase?',
    'How much should I save monthly for my house?',
    'What caused my net worth to decrease?',
    'How much will my net worth be in 5 years?',
    'Which subscriptions are costing me the most?',
    'How much money can I invest after my monthly expenses?',
  ];
  return {
    title: 'Finora AI',
    large: false,
    right: `<button class="nbtn" data-act="cfoClr" aria-label="Clear chat">${ic('rotate-ccw')}</button>`,
    body: [
      `<div class="note" style="margin-top:8px">`,
      ic('sparkles'),
      `<div>Answers are worked out on this phone from your own data. Nothing is sent anywhere.</div>`,
      `</div>\n `,
      insights().length
        ? [
            `<details class="card" style="padding:10px 14px" ${CHAT.length <= 1 ? 'open' : ''}>`,
            `<summary style="cursor:pointer;font-weight:600">Insights for you · ${insights().length}`,
            `</summary>`,
            `<div class="list" style="margin:8px -4px 0;box-shadow:none">${insightList(8)}</div>`,
            `<button class="btn sm sec" style="margin-top:6px" data-act="cfoAsk"`,
            ` data-q="Give me my monthly summary">Monthly summary</button>`,
            `</details>`,
          ].join('')
        : '',
      `\n <div class="chat" id="chat">`,
      CHAT.map(m =>
        [
          `<div class="bub ${m.r == 'me' ? 'me' : 'ai'}">`,
          esc(m.t),
          m.by ? `<div class="tiny sub" style="margin-top:6px">${esc(m.by)}</div>` : '',
          `</div>`,
        ].join('')
      ).join(''),
      CFOBUSY ? '<div class="bub ai" id="typing">Thinking…</div>' : '',
      `</div>\n <div class="cfoc">`,
      `<div class="chips">`,
      sug
        .map(x => `<button class="chip" data-act="cfoAsk" data-q="${esc(x)}">${esc(x)}</button>`)
        .join(''),
      `</div>\n <form id="cfoF">`,
      `<textarea id="cfoQ" rows="1" placeholder="Ask about your money" aria-label="Question"`,
      ` enterkeyhint="send" autocapitalize="sentences">`,
      `</textarea>`,
      `<button class="snd" aria-label="Send" disabled>${ic('arrow-up')}</button>`,
      `</form>`,
      `</div>`,
    ].join(''),
    mount(el) {
      const f = el.querySelector('#cfoF');
      const ta = el.querySelector('#cfoQ');
      const sn = f.querySelector('.snd');
      const fit = () => {
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 112) + 'px';
        sn.disabled = !ta.value.trim();
      };
      ta.addEventListener('input', fit);
      ta.addEventListener('keydown', e => {
        if (
          e.key == 'Enter' &&
          !e.shiftKey &&
          !e.isComposing &&
          matchMedia('(hover:hover)').matches
        ) {
          e.preventDefault();
          f.requestSubmit();
        }
      });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const q = ta.value.trim();
        if (q) {
          window.__cfoKeep = document.activeElement === ta;
          cfoAsk(q);
        }
      });
      const b = el.querySelector('.body');
      b.scrollTop = b.scrollHeight;
      if (window.__cfoKeep) {
        window.__cfoKeep = 0;
        ta.focus();
      }
    },
  };
};

A.cfoAsk = d => cfoAsk(d.q);

A.cfoClr = () => {
  CHAT = [];
  rr();
};

async function cfoAsk(q) {
  if (CFOBUSY) return;
  CHAT.push({ r: 'me', t: q });
  CFOBUSY = true;
  rr();
  let ans = '';
  let by = '';
  ans = cfoLocal(q);
  by = 'Worked out on this phone';
  CFOBUSY = false;
  CHAT.push({ r: 'ai', t: ans, by });
  if (topOf().s == 'cfo') rr();
}
