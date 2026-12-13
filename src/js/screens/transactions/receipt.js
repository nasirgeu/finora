/**
 * Receipt photo
 *
 * Attach a downscaled receipt photo to a transaction.
 */

// RECEIPT PHOTO (attach only)
function shrinkImage(dataUrl) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 320 / im.width);
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.7));
    };
    im.onerror = () => res('');
    im.src = dataUrl;
  });
}

fieldHandlers.rcAtt = el => {
  const f = el.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = async () => {
    const th = await shrinkImage(String(rd.result));
    if (!th) {
      toast('Couldn’t read that image', null, 'x');
      return;
    }
    const transaction = findById(appState.txns, el.dataset.id);
    transaction.receipt = th;
    logAudit('Attached receipt', transaction.mer);
    saveState();
    rerender();
    toast('Receipt attached');
  };
  rd.readAsDataURL(f);
};

actions.rcDel = async d => {
  if (!(await confirmDialog('Remove receipt?', '', 'Remove', true))) return;
  const transaction = findById(appState.txns, d.id);
  delete transaction.receipt;
  saveState();
  rerender();
  toast('Receipt removed');
};
