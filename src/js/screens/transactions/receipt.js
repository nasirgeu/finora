/**
 * Receipt photo
 *
 * Attach a downscaled receipt photo to a transaction.
 */

// RECEIPT PHOTO (attach only)
function shrink(dataUrl) {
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

I.rcAtt = el => {
  const f = el.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = async () => {
    const th = await shrink(String(rd.result));
    if (!th) {
      toast('Couldn’t read that image', null, 'x');
      return;
    }
    const t = byId(S.txns, el.dataset.id);
    t.receipt = th;
    audit('Attached receipt', t.mer);
    save();
    rr();
    toast('Receipt attached');
  };
  rd.readAsDataURL(f);
};

A.rcDel = async d => {
  if (!(await ask('Remove receipt?', '', 'Remove', true))) return;
  const t = byId(S.txns, d.id);
  delete t.receipt;
  save();
  rr();
  toast('Receipt removed');
};
