/**
 * Finora AI chat
 *
 * Chat screen and message handling.
 */

let chatMessages = [];
let chatBusy = false;

const AI_SUGGESTIONS = [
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

screens.cfo = () => {
    if (!chatMessages.length)
        chatMessages = [
            {
                r: 'ai',
                t: 'Hi! I’m Finora AI, your personal CFO. I answer from the data in this app and tell you when something is missing. I don’t recommend specific investments.',
                by: '',
            },
        ];
    return {
        title: 'Finora AI',
        large: false,
        right: `<button class="nbtn" data-act="cfoClr" aria-label="Clear chat">${iconSvg('rotate-ccw')}</button>`,
        // The sections are joined with a newline and a space, exactly as the old single template did.
        body: [
            [
                `<div class="note" style="margin-top:8px">`,
                iconSvg('sparkles'),
                `<div>Answers are worked out on this phone from your own data. Nothing is sent anywhere.</div>`,
                `</div>`,
            ].join(''),
            aiInsightsPanel(),
            aiChatLog(),
            `<div class="cfoc"><div class="chips">${AI_SUGGESTIONS.map(aiSuggestionChip).join('')}</div>`,
            aiComposer(),
        ].join('\n '),
        mount: aiChatMount,
    };
};

/** Collapsible list of insights above the chat (open while the chat is new), or nothing. */
function aiInsightsPanel() {
    if (!insights().length) return '';
    return [
        [
            `<details class="card" style="padding:10px 14px" ${chatMessages.length <= 1 ? 'open' : ''}>`,
            `<summary style="cursor:pointer;font-weight:600">Insights for you · ${insights().length}`,
            `</summary>`,
        ].join(''),
        `<div class="list" style="margin:8px -4px 0;box-shadow:none">${insightList(8)}</div>`,
        [
            `<button class="btn sm sec" style="margin-top:6px" data-act="cfoAsk"`,
            ` data-q="Give me my monthly summary">Monthly summary</button>`,
            `</details>`,
        ].join(''),
    ].join('');
}

/** The conversation so far, plus a "Thinking…" bubble while an answer is being prepared. */
function aiChatLog() {
    const typing = chatBusy ? '<div class="bub ai" id="typing">Thinking…</div>' : '';
    return `<div class="chat" id="chat">${chatMessages.map(aiBubble).join('')}${typing}</div>`;
}

function aiBubble(m) {
    const by = m.by ? `<div class="tiny sub" style="margin-top:6px">${escapeHtml(m.by)}</div>` : '';
    return `<div class="bub ${m.r === 'me' ? 'me' : 'ai'}">${escapeHtml(m.t)}${by}</div>`;
}

function aiSuggestionChip(x) {
    return `<button class="chip" data-act="cfoAsk" data-q="${escapeHtml(x)}">${escapeHtml(x)}</button>`;
}

/** The question box with its send button; it closes the .cfoc wrapper opened with the chips. */
function aiComposer() {
    return [
        [
            `<form id="cfoF">`,
            `<textarea id="cfoQ" rows="1" placeholder="Ask about your money" aria-label="Question"`,
            ` enterkeyhint="send" autocapitalize="sentences">`,
            `</textarea>`,
        ].join(''),
        `<button class="snd" aria-label="Send" disabled>${iconSvg('arrow-up')}</button></form></div>`,
    ].join('');
}

/** Wires the question box: auto-grow, Enter to send on desktop, submit, scroll to the end, keep focus. */
function aiChatMount(element) {
    const f = element.querySelector('#cfoF');
    const ta = element.querySelector('#cfoQ');
    const sn = f.querySelector('.snd');
    const fit = () => {
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 112) + 'px';
        sn.disabled = !ta.value.trim();
    };
    ta.addEventListener('input', fit);
    ta.addEventListener('keydown', (event) => {
        if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.isComposing &&
            matchMedia('(hover:hover)').matches
        ) {
            event.preventDefault();
            f.requestSubmit();
        }
    });
    f.addEventListener('submit', (event) => {
        event.preventDefault();
        const q = ta.value.trim();
        if (q) {
            window.__cfoKeep = document.activeElement === ta;
            aiAsk(q);
        }
    });
    const b = element.querySelector('.body');
    b.scrollTop = b.scrollHeight;
    if (window.__cfoKeep) {
        window.__cfoKeep = 0;
        ta.focus();
    }
}

actions.cfoAsk = (dataset) => aiAsk(dataset.q);

actions.cfoClr = () => {
    chatMessages = [];
    rerender();
};

async function aiAsk(q) {
    if (chatBusy) return;
    chatMessages.push({ r: 'me', t: q });
    chatBusy = true;
    rerender();
    let ans = '';
    let by = '';
    ans = aiAnswer(q);
    by = 'Worked out on this phone';
    chatBusy = false;
    chatMessages.push({ r: 'ai', t: ans, by });
    if (topOfStack().s === 'cfo') rerender();
}
