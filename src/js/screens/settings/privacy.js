/**
 * Privacy
 *
 * What is stored where, in plain words.
 */

SC.privacy = () => {
  const row = (ico, col, t, s) => li({ icon: ibx(ico, col), t1: t, t2: s });
  return {
    title: 'Privacy and security',
    body: [
      `<div class="card" style="text-align:center">`,
      `<span class="ib" style="width:56px;height:56px;border-radius:16px;margin:0 auto 8px;background:#635BFF">${ic('shield-check')}</span>`,
      `<b style="font-size:17px">Your data stays with you</b>`,
      `<p class="small sub"`,
      ` style="margin:6px 0 0;line-height:1.5">Finora has no account, no server and no analytics. Nothing is uploaded unless you export it.</p>`,
      `</div>\n <div class="sh">How your data is handled</div>`,
      `<div class="list">`,
      `${row('smartphone', 'var(--pos)', 'Stored on this phone only', 'In this app’s storage. Never sent anywhere.')}`,
      `${row('list-checks', 'var(--pos)', 'Worked out on your phone', 'Balances, budgets, returns, tax and loans are calculated here.')}`,
      `${row('file-up', 'var(--pos)', 'Statements are read here', 'CSV, Excel and PDF files never leave your phone.')}`,
      `${row('key-round', 'var(--pos)', 'Encrypted backups', 'Add a password when you export and the file is AES-256 encrypted.')}`,
      `</div>\n <div class="sh">Good to know</div>`,
      `<div class="list">`,
      `${row('lock', 'var(--warn)', 'The lock keeps people out of the app', 'It does not encrypt the data stored on the phone.')}`,
      `${row('pencil', 'var(--warn)', 'Prices are the ones you enter', 'NAVs, share prices and the gold rate are never fetched.')}`,
      `${row('message-square', 'var(--warn)', 'Bank SMS can be pasted, not read', 'A web app has no access to your messages.')}`,
      `${row('bell-off', 'var(--warn)', 'No alerts while closed', 'Reminders and budget warnings show inside Finora only.')}`,
      `${row('trash-2', 'var(--warn)', 'Removing the app deletes its data', 'iPhone gives no warning, so keep a recent backup.')}`,
      `</div>\n <div class="sh">Controls</div>`,
      `<div class="list">`,
      li({ icon: ibx('lock', '#1b3a6b'), t1: 'Lock now', act: 'lockNow', chev: 1 }),
      li({
        icon: ibx('eye-off', '#8E8E93'),
        t1: 'Hide balances',
        rt: toggle('setTg', S.set.hide, 'data-k="hide"'),
        cls: '',
      }),
      `</div>`,
    ].join(''),
  };
};
