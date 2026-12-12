/* ---------- UI core ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MISS=new Set();const ic=(n,c='')=>{const p=ICONS[n];if(!p)MISS.add(n);return`<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p||'<circle cx="12" cy="12" r="9"/>'}</svg>`};
const SC={},A={},I={};
let PH,STAGE,CUR='home';
const TABS=[['home','Home','house'],['txns','Transactions','list'],['inv','Investments','chart-pie'],['an','Analytics','chart-column'],['more','Profile','circle-user-round']];
const STK={home:[{s:'home'}],txns:[{s:'txns'}],inv:[{s:'inv'}],an:[{s:'an'}],more:[{s:'more'}]};
const gp=(s,p)=>`data-act="go" data-s="${s}" data-p="${esc(JSON.stringify(p||{}))}"`;
function icons(){}
function catIc(c){return CATS[mainOf(c)]||CATS[c]||['circle','#8E8E93']}
// Icon chips — one style everywhere: soft tint + coloured glyph.
// ib(cat) = category identity colour · ibd(icon,colour) = data identity colour (asset class, fund, event kind) · ibx(icon,colour) = navigation/action chip: brand indigo (or the semantic red/green/amber tokens)
function ib(cat,soft){const[n,c]=catIc(cat);return `<span class="ib" style="--c:${soft?'var(--acc)':c}">${ic(n)}</span>`}
function ibd(n,c){return`<span class="ib" style="--c:${c||'var(--acc)'}">${ic(n)}</span>`}
function ibx(n,c){const k=/^var\(--(pos|neg|warn|info)\)$/.test(c||'')?c:/^#(c8352c|dc2626|e5484d)$/i.test(c||'')?'var(--neg)':'var(--acc)';return`<span class="ib" style="--c:${k}">${ic(n)}</span>`}
function li(o){return`<div class="li ${o.act||o.go?'tap':''} ${o.cls||''}" ${o.go?gp(o.go,o.p):o.act?`data-act="${o.act}" ${o.ds||''}`:''}>${o.icon||''}<div class="mid"><div class="t1">${o.t1}</div>${o.t2?`<div class="t2">${o.t2}</div>`:''}</div>${o.rt!==undefined?`<div class="rt">${o.rt}${o.rt2?`<div class="t2">${o.rt2}</div>`:''}</div>`:''}${o.go||o.chev?ic('chevron-right','chev'):''}</div>`}
function acctName(id){if(!id)return'';if(id.startsWith('mf:'))return byId(FUNDDEF,id.slice(3))?.name||'Mutual fund';if(id=='ppf')return'PPF';if(id.startsWith('fd:'))return'Fixed deposit';if(id.startsWith('gold:'))return'Gold';if(id.startsWith('loan:'))return'Loan';if(id.startsWith('asset:'))return'Vehicle';return(byId(S.accounts,id)||byId(S.cards,id)||{name:id}).name}
let SELM=false;const SEL=new Set();function txRow(t,o={}){if(SELM&&!o.nosel){const on=SEL.has(t.id);return li({icon:`<span class="sel ${on?'on':''}">${on?ic('check'):''}</span>`,t1:esc(t.mer),t2:dshort(t.date)+' · '+esc(mainOfTx(t)),rt:`<span class="num">${t.type=='income'?'+':t.type=='expense'?'−':''}${M(t.amt)}</span>`,act:'txSel',ds:`data-id="${t.id}"`})}const sign=t.type=='income'?'+':t.type=='expense'?'−':'';const cls=t.type=='income'?'pos':'';
 return li({icon:ib(t.cat),t1:esc(t.mer),t2:(o.date!==false?relDay(t.date)+' · ':'')+esc(t.type=='transfer'?'→ '+acctName(t.to):mainOfTx(t))+' · '+esc(t.method),rt:`<span class="num ${cls}">${S.set.hide?'₹ ••••':sign+'₹'+fmtN(t.amt)}</span>`,rt2:t.src=='sms'||t.src=='voice'||t.src=='receipt'?`<span class="pill a">${t.src=='sms'?'SMS':t.src=='voice'?'Voice':'Receipt'}</span>`:'',go:'txn',p:{id:t.id}})}
function toggle(act,on,ds=''){return`<span class="tg"><input type="checkbox" ${on?'checked':''} data-act="${act}" ${ds} aria-label="Toggle"><i></i></span>`}
function seg(act,opts,cur,ds=''){return`<div class="seg" role="tablist">${opts.map(([v,l])=>`<button class="${v==cur?'on':''}" data-act="${act}" data-v="${v}" ${ds}>${l}</button>`).join('')}</div>`}
function bar(pct,col){return`<div class="bar"><i style="width:${clamp(pct,0,100)}%;${col?'background:'+col:''}"></i></div>`}
function stackBar(items){const t=sum(items,i=>Math.max(0,i.val))||1;return`<div class="stack">${items.filter(i=>i.val>0).map(i=>`<i style="width:${i.val/t*100}%;background:${i.col}" data-tip="${esc(i.label)}: ${esc(MS(i.val))} · ${Math.round(i.val/t*100)}%"></i>`).join('')}</div><div class="legend">${items.filter(i=>i.val>0).map(i=>`<span><b style="background:${i.col}"></b>${esc(i.label)} ${Math.round(i.val/t*100)}%</span>`).join('')}</div>`}
function note(t,n='info'){return`<div class="note">${ic(n)}<div>${t}</div></div>`}
function empty(n,t,s){return`<div class="empty">${ic(n)}<div style="font-weight:600;color:var(--ink)">${t}</div><div class="small" style="margin-top:4px">${s||''}</div></div>`}
const PAL=['#635BFF','#E0673A','#3A7BD5','#D9A100','#A25BD0','#3E9B5B','#D14D86','#8C6A3B','#2C8FBF','#8E8E93'];

/* ---------- charts (SVG) ---------- */
function niceMax(v){if(v<=0)return 1;const p=10**Math.floor(Math.log10(v));const n=v/p;return(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p}
function axisFmt(v){const a=Math.abs(v),g=v<0?'−':'';return a>=1e7?g+(a/1e7).toFixed(1)+'Cr':a>=1e5?g+(a/1e5).toFixed(a>=1e6?0:1)+'L':a>=1e3?g+Math.round(a/1e3)+'K':g+Math.round(a)}
const CW=()=>document.body.classList.contains('desk')?560:340;
function cBars(o){const W=CW(),H=o.h||160,L=34,B=18,T=8;const ser=o.series;const n=o.labels.length;const all=ser.flatMap(s=>s.vals);const mx=niceMax(Math.max(...all,0)),mn=Math.min(0,...all)<0?-niceMax(-Math.min(...all)):0;
 const y=v=>T+(mx-v)/(mx-mn)*(H-T-B);const bw=(W-L)/n;const gw=bw*.7,sw=gw/ser.length;let g='';
 for(let i=0;i<=3;i++){const v=mn+(mx-mn)*i/3;g+=`<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-4}" y="${y(v)+3}" text-anchor="end">${S.set.hide?'':axisFmt(v)}</text>`}
 const step=Math.ceil(n/(o.maxLabels||8));
 o.labels.forEach((lb,i)=>{const x0=L+i*bw+(bw-gw)/2;ser.forEach((s,j)=>{const v=s.vals[i]||0;const y0=y(Math.max(0,v)),h=Math.abs(y(v)-y(0));const sel=o.sel==i;g+=`<rect x="${x0+j*sw+.5}" y="${y0}" width="${Math.max(1,sw-1)}" height="${Math.max(v?1:0,h)}" rx="${Math.min(3,sw/3)}" fill="${s.cols?s.cols[i]:s.col}" opacity="${o.sel!=null&&!sel?.45:1}" data-tip="${esc(lb)} · ${esc(s.name||'')} ${esc(M(v))}" ${o.act?`data-act="${o.act}" data-i="${i}"`:''}/>`});
  if(i%step==0||i==n-1&&n<=14)g+=`<text x="${L+i*bw+bw/2}" y="${H-4}" text-anchor="middle">${esc(lb)}</text>`});
 return`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'Bar chart')}">${g}</svg>${ser.length>1||o.legend?`<div class="legend">${ser.map(s=>`<span><b style="background:${s.col}"></b>${esc(s.name)}</span>`).join('')}</div>`:''}`}
function cLine(o){const W=CW(),H=o.h||150,L=o.noAxis?4:34,B=18,T=10;const ser=o.series;const n=o.labels.length;const all=ser.flatMap(s=>s.vals.filter(v=>v!=null&&isFinite(v)));if(!all.length||n<1)return'<div class="sub small" style="padding:16px 0;text-align:center">Not enough data yet</div>';let mx=Math.max(...all),mn=Math.min(...all);if(o.zero)mn=Math.min(0,mn);const pd0=(mx-mn)*.08||1;mx+=pd0;if(!o.zero)mn-=pd0;
 const x=i=>L+(n<=1?0:i/(n-1))*(W-L-6),y=v=>T+(mx-v)/(mx-mn)*(H-T-B);let g='';
 if(!o.noAxis)for(let i=0;i<=3;i++){const v=mn+(mx-mn)*i/3;g+=`<line class="gl" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L-4}" y="${y(v)+3}" text-anchor="end">${S.set.hide?'':axisFmt(v)}</text>`}
 if(o.zero&&mn<0)g+=`<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--sub)" stroke-width=".8" stroke-dasharray="3 3"/>`;
 if(o.band&&o.band[1]>mn){const t0=y(Math.min(o.band[1],mx)),b0=y(Math.max(o.band[0],mn));g+=`<rect x="${L}" y="${t0}" width="${W-L}" height="${Math.max(0,b0-t0)}" fill="var(--neg)" opacity=".1"/>`}
 ser.forEach(s=>{const pts=s.vals.map((v,i)=>v==null?null:[x(i),y(v)]).filter(Boolean);if(!pts.length)return;const d='M'+pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join('L');
  if(s.area)g+=`<path d="${d}L${pts[pts.length-1][0]},${y(Math.max(mn,0))}L${pts[0][0]},${y(Math.max(mn,0))}Z" fill="${s.col}" opacity=".12"/>`;
  g+=`<path d="${d}" fill="none" stroke="${s.col}" stroke-width="${s.w||2.2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash?'stroke-dasharray="5 4"':''}/>`;
  s.vals.forEach((v,i)=>{if(v!=null)g+=`<circle cx="${x(i)}" cy="${y(v)}" r="${n>40?6:9}" fill="transparent" data-tip="${esc(o.labels[i])} · ${esc(s.name||'')} ${esc(M(v))}"/>`});
  const lp=pts[pts.length-1];g+=`<circle cx="${lp[0]}" cy="${lp[1]}" r="3.5" fill="${s.col}"/>`});
 if(!o.noAxis){const step=Math.ceil(n/(o.maxLabels||5));let edge=-9;o.labels.forEach((lb,i)=>{if(i%step)return;const w=String(lb).length*5.6,cx=x(i),st=i==0?cx:cx-w/2;if(st<edge+8||cx+w/2>W+2)return;edge=st+w;g+=`<text x="${cx}" y="${H-4}" text-anchor="${i==0?'start':'middle'}">${esc(lb)}</text>`})}
 return`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria||'Line chart')}">${g}</svg>${ser.length>1?`<div class="legend">${ser.map(s=>`<span><b style="background:${s.col}"></b>${esc(s.name)}</span>`).join('')}</div>`:''}`}
function cDonut(o){const sz=o.size||150,r=sz/2-12,C=2*Math.PI*r,t=sum(o.items,i=>i.val)||1;let off=0,g='';
 o.items.forEach((it,i)=>{const f=it.val/t;g+=`<circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="${it.col}" stroke-width="${o.sel==i?24:18}" stroke-dasharray="${Math.max(0,f*C-1.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${sz/2} ${sz/2})" data-tip="${esc(it.label)} ${esc(M(it.val))} · ${(f*100).toFixed(1)}%" ${o.act?`data-act="${o.act}" data-v="${esc(it.label)}"`:''} style="cursor:pointer"/>`;off+=f*C});
 return`<svg class="ch" viewBox="0 0 ${sz} ${sz}" style="width:${sz}px;height:${sz}px;flex:none">${g}<text x="${sz/2}" y="${sz/2-2}" text-anchor="middle" style="font-size:15px;font-weight:700;fill:var(--ink)">${esc(o.c1||'')}</text><text x="${sz/2}" y="${sz/2+14}" text-anchor="middle" style="font-size:10px">${esc(o.c2||'')}</text></svg>`}
function ring(pct,sz=64,col='var(--acc)',w=7,lab){const r=sz/2-w/2-1,C=2*Math.PI*r;return`<svg class="ring" width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${w}"/><circle cx="${sz/2}" cy="${sz/2}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${C*clamp(pct,0,100)/100} ${C}" transform="rotate(-90 ${sz/2} ${sz/2})"/><text x="50%" y="50%" dy="4" text-anchor="middle" style="font-size:${sz/4.6}px;font-weight:700;fill:var(--ink);font-family:inherit">${lab!==undefined?lab:Math.round(pct)+'%'}</text></svg>`}
function hbars(items,o={}){const mx=Math.max(...items.map(i=>i.val),1);return items.map(i=>`<div style="padding:7px 0" ${i.act||''}><div class="flex" style="justify-content:space-between;font-size:13.5px;margin-bottom:5px"><span class="flex" style="gap:6px">${i.dot?`<b style="width:9px;height:9px;border-radius:3px;background:${i.col};display:inline-block"></b>`:''}${esc(i.label)}</span><span class="num">${o.fmt?o.fmt(i):M(i.val)}${i.extra?` <span class="sub small">${i.extra}</span>`:''}</span></div>${bar(i.val/mx*100,i.col)}</div>`).join('')}

/* ---------- router ---------- */
function topOf(t=CUR){const s=STK[t];return s[s.length-1]}
function render(dir){const st=STK[CUR],top=st[st.length-1];let r;
 try{r=SC[top.s](top.p||{})}catch(e){console.error(e);r={title:'Something went wrong',body:note('This screen hit an error: '+esc(e.message)+'. Go back and try again.','triangle-alert')}}
 top.title=r.title;const prev=st.length>1?st[st.length-2].title:'';
 const el=document.createElement('div');el.className='scr'+(dir?' '+dir:'');
 const hd=st.length==1&&r.large!==false; // top-level screens: title and actions share one header row
 el.innerHTML=`<div class="nb ${hd?'hd':r.large===false?'small':''}">${hd?`<h1 class="lt">${esc(r.title)}</h1>`:`${st.length>1?`<button class="bk" data-act="back" aria-label="Back">${ic('chevron-left')}<span>${esc(prev||'Back')}</span></button>`:''}<div class="t">${esc(r.title)}</div>`}<div class="sp"></div>${r.right||''}</div><div class="body"><div class="wrap ${r.wide?'wide':''}">${(r.large===false||hd)?'':`<h1 class="lt">${esc(r.title)}</h1>`}${r.sub?`<p class="ltsub">${r.sub}</p>`:''}${r.body}</div></div>`;
 const old=[...STAGE.children];STAGE.appendChild(el);
 if(dir=='in'||dir=='back'){setTimeout(()=>old.forEach(o=>o.remove()),340)}else old.forEach(o=>o.remove());
 const body=el.querySelector('.body'),nb=el.querySelector('.nb');
 if(!dir&&top.scroll)body.scrollTop=top.scroll;
 if(hd){const f=()=>nb.classList.toggle('sc',body.scrollTop>2);body.addEventListener('scroll',f,{passive:true});f()}else if(r.large!==false){const f=()=>nb.classList.toggle('small',body.scrollTop>38);body.addEventListener('scroll',f,{passive:true});f()}
 body.addEventListener('scroll',()=>{top.scroll=body.scrollTop},{passive:true});
 r.mount&&r.mount(el);icons();
 document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('on',b.dataset.t==CUR));const sd=document.querySelector('.side .demo');if(sd)sd.style.display=S.empty?'none':'';const ts=top.s;document.querySelectorAll('.side [data-s]').forEach(b=>b.classList.toggle('on',b.dataset.t==CUR&&(b.dataset.s==ts||(st.length>1&&b.dataset.s==st[1].s))))}
const ONGO={};function go(s,p){ONGO[s]&&ONGO[s]();const st=STK[CUR];st.push({s,p});render('in')}
function back(){const st=STK[CUR];if(st.length>1){st.pop();render('back')}}
function tab(t){if(t==CUR){if(STK[t].length>1){STK[t].length=1;render('back')}else{const b=STAGE.querySelector('.body');b&&b.scrollTo({top:0,behavior:'smooth'})}return}CUR=t;render('fade')}
function rr(){render('')}
function goTab(t,s,p){s&&ONGO[s]&&ONGO[s]();CUR=t;STK[t].length=1;if(s&&s!=STK[t][0].s)STK[t].push({s,p});render('fade')}

/* ---------- sheets / dialogs / toasts ---------- */
let SHEETS=[];
/* Number-field guard: no minus/exponent, max 2 decimals, min 0 unless data-neg or id in NEGOK */
const NEGOK=['ab','eab'];
const nOK=e=>e.dataset.neg!=null||NEGOK.includes(e.id);
function numInit(e){if(!nOK(e)&&e.getAttribute('min')==null)e.min='0';e.inputMode=e.inputMode||'decimal'}
function numKey(ev){const e=ev.target;if(!e||e.type!='number'||ev.ctrlKey||ev.metaKey)return;if(['e','E','+'].includes(ev.key)||(ev.key=='-'&&!nOK(e)))ev.preventDefault()}
function numIn(ev){const e=ev.target;if(!e||e.type!='number')return;const v=e.value;if(v!=='')delete e.dataset.bad;if(v==='')return;if(!nOK(e)&&+v<0){e.value='';e.dataset.bad='neg';return}const m=v.match(/^(-?\d*)\.(\d+)$/);const st=e.getAttribute('step');const dec=st&&st!='any'&&/\./.test(st)?st.split('.')[1].length:2;if(m&&m[2].length>dec)e.value=m[1]+'.'+m[2].slice(0,dec)}
function numCheck(sb){for(const e of sb.querySelectorAll('input[type=number]')){const lab=((e.closest('label')||{}).querySelector?.('span')?.textContent||e.getAttribute('aria-label')||'This field').trim();if(e.dataset.bad=='neg'){return lab+' can’t be negative.'}if(e.validity&&e.validity.badInput)return lab+' is not a valid number.';if(e.value!==''&&!nOK(e)&&+e.value<0)return lab+' can’t be negative.';if(e.value!==''&&!isFinite(+e.value))return lab+' is not a valid number.';if(e.value!==''&&/rate|%|inflation|return/i.test(lab)&&+e.value>100)return lab+' must be between 0 and 100.'}return ''}
function sheet(o){const ov=document.createElement('div');ov.className='ov';ov.innerHTML=`<div class="sheet ${o.full?'full':''}" role="dialog" aria-label="${esc(o.title)}"><div class="grab"></div><div class="sh2"><button class="lnk" data-x="cancel" ${o.nocancel?'style="visibility:hidden"':''}>${o.cancel||'Cancel'}</button><span>${esc(o.title)}</span><button class="lnk b" data-x="ok" ${o.ok?'':'style="visibility:hidden"'}>${o.ok||'Done'}</button></div><div class="sb">${o.body}</div></div>`;
 PH.appendChild(ov);SHEETS.push(ov);const sb=ov.querySelector('.sb');sb.addEventListener('keydown',numKey);sb.addEventListener('input',numIn);sb.querySelectorAll('input[type=number]').forEach(numInit);const sh2=ov.querySelector('.sh2');sb.addEventListener('scroll',()=>sh2.classList.toggle('sc',sb.scrollTop>2),{passive:true});
 ov.addEventListener('click',e=>{if(e.target==ov)closeSheet(ov);const x=e.target.closest('[data-x]');if(!x)return;if(x.dataset.x=='cancel')closeSheet(ov);else if(x.dataset.x=='ok'){const ne=numCheck(sb);if(ne){ferr(sb,ne);return}const r=o.onOk?o.onOk(sb,ov):true;if(r!==false)closeSheet(ov)}});
 o.mount&&o.mount(sb,ov);icons();const f=sb.querySelector('[autofocus]');if(f)setTimeout(()=>f.focus(),350);return ov}
function closeSheet(ov){ov=ov||SHEETS[SHEETS.length-1];if(!ov)return;SHEETS=SHEETS.filter(x=>x!=ov);const sh=ov.querySelector('.sheet');ov.style.transition='opacity .24s ease';ov.style.opacity='0';if(sh){sh.style.transition='transform .24s cubic-bezier(.4,0,1,1)';sh.style.transform='translateY(100%)'}setTimeout(()=>ov.remove(),240)}
function ask(title,msg,ok='OK',danger,cancel='Cancel'){return new Promise(res=>{const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div role="alertdialog"><h3>${esc(title)}</h3><p>${msg}</p><div class="bt">${cancel?`<button data-r="0">${esc(cancel)}</button>`:''}<button data-r="1" class="${danger?'d':''}">${esc(ok)}</button></div></div>`;PH.appendChild(d);d.addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){d.remove();res(b.dataset.r=='1')}})})}
let TT=0;
function toast(msg,undo,icn='circle-check',label='Undo'){PH.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=`${ic(icn)}<span>${esc(msg)}</span>${undo?'<button>'+esc(label)+'</button>':''}`;PH.appendChild(t);icons();
 if(undo)t.querySelector('button').onclick=()=>{undo();t.remove()};clearTimeout(TT);TT=setTimeout(()=>t.remove(),undo?(label=='Undo'?5000:12000):2600)}
function fv(root,sel){const e=root.querySelector(sel);return e?e.value.trim():''}
function ferr(root,msg){const e=root.querySelector('.err');if(e){e.textContent=msg;e.style.display=msg?'block':'none'}return false}

/* ---------- download / copy helpers ---------- */
let CAP={};
async function capUse(n){if(CAP[n]!==undefined)return CAP[n];try{CAP[n]=window.claude&&claude.use?await claude.use(n):null}catch(e){CAP[n]=null}return CAP[n]}
async function saveFile(filename,data,mime){const d=CAP.downloads||await capUse('downloads');if(d){try{await d.save({filename,data:data instanceof Blob?data:new Blob([data],{type:mime||'text/plain'})});toast('Saved '+filename);return true}catch(e){if(e&&e.code=='declined'){toast('Download cancelled',null,'x');return false}}}
 if(typeof data!='string'){ask('Download not available here','Excel files can only be downloaded where this page has download permission. Use CSV export instead — it opens in Excel too.','OK',false,'');return false}showText(filename,data);return true}
let XL=null;function loadXLSX(){if(window.XLSX)return Promise.resolve(window.XLSX);if(XL)return XL;XL=new Promise((res,rej)=>{const s=document.createElement('script');s.src='xlsx.mini.min.js';s.onload=()=>res(window.XLSX);s.onerror=()=>{XL=null;rej(new Error('load'))};document.head.appendChild(s)});return XL}
function showText(title,data){sheet({title,body:`${note('Downloads aren’t available in this view, so the file is shown here. Copy it and save it as '+esc(title)+'.','file-text')}<button class="btn sec" data-x="copy" style="margin-bottom:10px">${ic('copy')} Copy to clipboard</button><textarea class="inp box" style="height:340px;font:12px/1.4 ui-monospace,monospace;text-align:left;padding:10px" readonly>${esc(data)}</textarea>`,mount(sb){sb.querySelector('[data-x=copy]').onclick=async()=>{try{await navigator.clipboard.writeText(data);toast('Copied')}catch(e){sb.querySelector('textarea').select();toast('Select all and copy',null,'info')}}}})}
const csvCell=v=>{const s=String(v??'');return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const toCSV=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n');

/* ---------- shell ---------- */
const NAV=[['Dashboard','house','home','home'],['Transactions','list','txns','txns'],['Income','briefcase','more','salary'],['Investments','chart-pie','inv','inv'],['Loans','hand-coins','more','loans'],['Net worth','scale','more','networth'],['Analytics','chart-column','an','an'],['Credit cards','credit-card','more','cards'],['Accounts','landmark','more','accounts'],['Import center','file-up','more','import'],['Reports','file-chart-column','more','reports'],['Settings','settings','more','settings']];
// Measure the real top inset once: if iOS draws the status bar above the page (standalone 'default' bar) the page must not pad for it again
/* Home Screen app: iOS can report a window shorter than the screen. Measure it and let the shell fill the real screen height (portrait only). */
function fitScreen(){const B=document.body;if(!B)return;const sa=!!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);const full=B.classList.contains('full');const gap=screen.height-innerHeight;B.classList.toggle('sa',sa&&full);B.classList.toggle('short',sa&&full&&matchMedia('(orientation:portrait)').matches&&gap>24&&gap<120)}
function fitInsets(){if(!document.body)return;const pr=document.createElement('div');pr.style.cssText='position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top)';document.body.appendChild(pr);const top=parseFloat(getComputedStyle(pr).paddingTop)||0;pr.remove();const under=top>0;/* env() is only non-zero when content really sits under the status bar / Dynamic Island */document.documentElement.style.setProperty('--sat',(under?top:0)+'px')}
/* ===== Keyboard-aware viewport — the ONLY place that handles the iOS keyboard =====
   In a Home Screen app iOS does not resize the page for the keyboard; only visualViewport shrinks.
   So: when a field is focused and the visual viewport is much shorter than the window, body gets .kb and
   --vvh/--vvt (visible height/offset). The app shell (.phone) is sized to that, so sheets, the chat composer and
   every scroll area end exactly above the keyboard. The tab bar and Create button are hidden meanwhile. */
const isTyp=e=>e&&(e.tagName=='TEXTAREA'||e.tagName=='SELECT'||(e.tagName=='INPUT'&&!/^(checkbox|radio|button|submit|range|file|color)$/.test(e.type))||e.isContentEditable);
function kbSync(){const vv=window.visualViewport,R=document.documentElement,B=document.body;if(!B)return;
 const full=B.classList.contains('full');const gap=vv?Math.round(innerHeight-vv.height):0;const open=!!(vv&&full&&gap>110&&isTyp(document.activeElement));
 if(open){if(vv.offsetTop>0||scrollY>0)scrollTo(0,0);R.style.setProperty('--vvh',Math.round(vv.height)+'px');R.style.setProperty('--vvt',Math.round(vv.offsetTop)+'px')}
 else{R.style.removeProperty('--vvh');R.style.removeProperty('--vvt')}
 if(B.classList.contains('kb')!==open){B.classList.toggle('kb',open);if(open)setTimeout(kbReveal,60)}}
function kbReveal(){const e=document.activeElement;if(!isTyp(e)||e.closest('.cfoc'))return;try{e.scrollIntoView({block:'center',behavior:'smooth'})}catch(_){e.scrollIntoView()}}

/* ===== Native feel: haptics (iOS 17.4+ switch trick, best effort), edge-swipe back, pull to refresh ===== */
let HAPT=null;
function haptic(){try{if(!HAPT||!HAPT.isConnected){const l=document.createElement('label');l.className='hap';l.innerHTML='<input type="checkbox" switch tabindex="-1" aria-hidden="true">';document.body.appendChild(l);HAPT=l}HAPT.click()}catch(e){}}
function nativeInit(){
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.tab,.fab,.tg,.seg button,[data-act=back]'))haptic()},true);
 const ph=()=>document.getElementById('ph');let sw=null,pt=null,shd=null,rw=null;
 const busy=()=>SHEETS.length||LOCKED||document.querySelector('.dlg,.ob');
 document.addEventListener('touchstart',e=>{shd=null;rw=null;
  /* a sheet: drag the handle/header (or pull down when scrolled to the top) to dismiss */
  const shEl=e.target.closest&&e.target.closest('.sheet');if(shEl&&e.touches.length==1&&SHEETS.length){const sb=shEl.querySelector('.sb'),t=e.touches[0];const head=e.target.closest('.grab,.sh2');if((head||(sb&&sb.scrollTop<=0&&!e.target.closest('input,textarea,select,.dlg')))&&!shEl.closest('.dlg')){shd={y:t.clientY,x:t.clientX,el:shEl,dy:0,on:false,t:Date.now()}}sw=pt=null;return}
  /* a transaction row: swipe left to delete (with undo) */
  const row=e.target.closest&&e.target.closest('.li[data-s=txn]');if(row&&e.touches.length==1&&!busy()&&!SELM){rw={x:e.touches[0].clientX,y:e.touches[0].clientY,el:row,dx:0,on:false};}
  if(e.touches.length!=1||busy()){sw=pt=null;return}const t=e.touches[0],P=ph();if(!P)return;const r=P.getBoundingClientRect();
  const st=STK[CUR];sw=null;pt=null;
  if(t.clientX-r.left<=22&&st.length>1&&!document.body.classList.contains('desk')){const el=STAGE.lastElementChild;if(el)sw={x:t.clientX,y:t.clientY,el,dx:0,on:false,t:Date.now()}}
  else{const body=e.target.closest&&e.target.closest('.scr .body');if(body&&body.scrollTop<=0&&!e.target.closest('input,textarea,select,.cfoc'))pt={y:t.clientY,x:t.clientX,body,dy:0,on:false}}},{passive:true});
 document.addEventListener('touchmove',e=>{const t=e.touches[0];
  if(shd){const dy=t.clientY-shd.y;if(!shd.on){if(dy>8&&Math.abs(t.clientX-shd.x)<dy)shd.on=true;else if(dy<-8){shd=null}}if(shd&&shd.on){shd.dy=Math.max(0,dy);shd.el.style.transition='none';shd.el.style.transform='translateY('+shd.dy+'px)'}return}
  if(rw){const dx=t.clientX-rw.x,dy=t.clientY-rw.y;if(!rw.on){if(dx<-12&&Math.abs(dy)<Math.abs(dx)*.6){rw.on=true;rw.el.style.position='relative';rw.el.style.transition='none';rw.el.style.zIndex=2;const d=document.createElement('span');d.className='swd';d.innerHTML=ic('trash-2')+'Delete';rw.el.appendChild(d);rw.sd=d;pt=sw=null}else if(Math.abs(dy)>10){rw=null}}if(rw&&rw.on){rw.dx=Math.min(0,dx);rw.el.style.transform='translateX('+rw.dx+'px)';rw.sd.style.opacity=Math.min(1,-rw.dx/60);rw.el.style.pointerEvents='none';return}}
  if(sw){const dx=t.clientX-sw.x,dy=t.clientY-sw.y;if(!sw.on){if(dx>10&&Math.abs(dy)<dx*.7){sw.on=true;sw.el.style.transition='none';sw.el.style.boxShadow='-10px 0 30px rgba(0,0,0,.18)'}else if(Math.abs(dy)>14){sw=null;return}}
   if(sw&&sw.on){sw.dx=Math.max(0,dx);sw.el.style.transform='translateX('+sw.dx+'px)'}return}
  if(pt){const dy=t.clientY-pt.y;if(!pt.on&&(dy>8&&Math.abs(t.clientX-pt.x)<dy&&pt.body.scrollTop<=0))pt.on=true;if(pt.on){pt.dy=Math.min(dy,110);let el=document.getElementById('ptr');if(!el){el=document.createElement('div');el.id='ptr';el.innerHTML='<span>'+ic('refresh-cw')+'</span>';ph().appendChild(el);icons()}el.className='on';el.style.height=Math.max(0,pt.dy*.6)+'px';el.firstChild.style.transform='rotate('+(pt.dy*3)+'deg)'}}},{passive:true});
 const end=()=>{
  if(shd){const s=shd;shd=null;if(s.on){const go=s.dy>110||(s.dy>40&&Date.now()-s.t<220);s.el.style.transition='transform .22s cubic-bezier(.2,.8,.2,1)';if(go){s.el.style.transform='translateY(100%)';haptic();setTimeout(()=>{const b=s.el.querySelector('[data-x=cancel]');if(b)b.click()},170)}else{s.el.style.transform='translateY(0)';setTimeout(()=>{s.el.style.transition='';s.el.style.transform=''},230)}}return}
  if(rw){const r=rw;rw=null;if(r.on){const el=r.el;el.style.transition='transform .2s cubic-bezier(.2,.8,.2,1)';let id='';try{id=JSON.parse(el.dataset.p||'{}').id}catch(e){}
   const t=S.txns.find(x=>x.id==id);const go=r.dx<-120&&t&&!t.fam;
   if(go){el.style.transform='translateX(-110%)';haptic();setTimeout(()=>{const i=S.txns.indexOf(t);if(i<0)return;S.txns.splice(i,1);audit('Deleted transaction',t.mer+' '+t.amt);save();rr();toast('Transaction deleted',()=>{S.txns.splice(i,0,t);sortTx(S);audit('Restored transaction',t.mer);save();rr()})},170)}
   else{if(r.dx<-120&&t&&t.fam)toast('Edit this one from Family',null,'info');el.style.transform='translateX(0)';setTimeout(()=>{el.style.transition='';el.style.transform='';el.style.pointerEvents='';el.style.zIndex='';r.sd&&r.sd.remove()},210)}}}
  if(sw&&sw.on){const w=ph().getBoundingClientRect().width,el=sw.el,go=sw.dx>w*.33||(sw.dx>40&&Date.now()-sw.t<260);el.style.transition='transform .2s cubic-bezier(.2,.8,.2,1)';
   if(go){el.style.transform='translateX(100%)';haptic();setTimeout(()=>{const st=STK[CUR];if(st.length>1){st.pop();render('')}},190)}else{el.style.transform='translateX(0)';setTimeout(()=>{el.style.transition='';el.style.boxShadow='';el.style.transform=''},210)}}
  sw=null;
  if(pt){const el=document.getElementById('ptr');if(pt.on&&el){if(pt.dy>=70){el.className='on spin';el.style.height='46px';haptic();try{navigator.serviceWorker&&location.protocol.startsWith('http')&&navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})}catch(e){}setTimeout(()=>{rr();const x=document.getElementById('ptr');x&&x.remove()},520)}else{el.remove()}}pt=null}};
 document.addEventListener('touchend',end,{passive:true});document.addEventListener('touchcancel',end,{passive:true});
}
function kbInit(){const vv=window.visualViewport;if(vv){vv.addEventListener('resize',kbSync);vv.addEventListener('scroll',kbSync)}
 document.addEventListener('focusin',e=>{const t=e.target;if(t.tagName=='INPUT'&&t.type=='number'&&!t.getAttribute('inputmode'))t.inputMode='decimal';if(t.tagName=='INPUT'&&!t.getAttribute('enterkeyhint'))t.enterKeyHint=/search|q$|^gq$/i.test((t.getAttribute('aria-label')||'')+t.id)?'search':'done';setTimeout(kbSync,120);setTimeout(()=>{kbSync();kbReveal()},420)});
 document.addEventListener('focusout',()=>setTimeout(kbSync,80));
 /* tap outside a field dismisses the keyboard, like native iOS */
 document.addEventListener('touchstart',e=>{const a=document.activeElement;if(isTyp(a)&&!e.target.closest('input,textarea,select,label,button,.cfoc,[contenteditable]'))a.blur()},{passive:true})}
function setLayout(){fitInsets();const w=window.innerWidth;const desk=w>=760&&S&&S.set.view!='phone';const was=document.body.classList.contains('desk');document.body.classList.toggle('desk',desk);document.body.classList.toggle('full',w<760);document.body.classList.toggle('framed',w>=760&&!desk);fitScreen();if(STAGE&&was!=desk)rr()}
function shell(){document.body.innerHTML=`<button class="vbtn" data-vw="auto">${ic('panel-left')} Sidebar view</button><div class="phone" id="ph"><aside class="side" aria-label="Sections"><div class="logo"><span class="lg">${ic('wallet')}</span><b>Finora</b><span class="demo" style="margin-left:auto">Demo</span></div><button class="btn" data-act="add" style="margin:4px 0 10px">${ic('plus')} Add transaction</button><nav>${NAV.map(([l,i,t,s])=>`<button class="sn" data-act="goTab" data-t="${t}" data-s="${s}" data-p="{}">${ic(i)}<span>${l}</span></button>`).join('')}</nav><div class="sfoot"><button class="sn" data-act="viewPhone">${ic('smartphone')}<span>iPhone view</span></button><button class="sn" data-act="lockNow">${ic('lock')}<span>Lock</span></button></div></aside><div class="phone-in"><div class="sbar" aria-hidden="true"><span id="clk"></span><span class="isl"></span><span class="r">${ic('signal')}${ic('wifi')}${ic('battery-full')}</span></div><div class="stage" id="stage"></div>
 <nav class="tabbar" aria-label="Main">${TABS.slice(0,2).map(t=>`<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}<button class="fab" data-act="add" aria-label="Add transaction">${ic('plus')}</button>${TABS.slice(2).map(t=>`<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</nav><div class="tip" id="tip"></div></div></div>`;
 PH=document.getElementById('ph');STAGE=document.getElementById('stage');setLayout();window.addEventListener('pageshow',()=>{try{setLayout()}catch(e){}});window.addEventListener('resize',setLayout);kbInit();addEventListener('pageshow',setLayout);addEventListener('orientationchange',()=>setTimeout(setLayout,300));[300,1200,3000].forEach(t=>setTimeout(fitInsets,t));document.querySelector('.vbtn').onclick=()=>{S.set.view='auto';save();setLayout()};
 const clk=()=>{const d=new Date();document.getElementById('clk').textContent=d.getHours()+':'+pad(d.getMinutes())};clk();setInterval(clk,20000);
 PH.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a||!PH.contains(a))return;if(a.tagName=='INPUT'&&a.type=='checkbox'){}else if(a.tagName=='SELECT'||a.tagName=='INPUT')return;const f=A[a.dataset.act];if(f){f(a.dataset,a,e)}else console.warn('no action',a.dataset.act)});
 PH.addEventListener('input',e=>{const a=e.target.closest('[data-in]');if(a&&I[a.dataset.in])I[a.dataset.in](a,e)});
 PH.addEventListener('change',e=>{const a=e.target.closest('[data-ch]');if(a&&I[a.dataset.ch])I[a.dataset.ch](a,e)});
 const tip=document.getElementById('tip');
 const showTip=e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(!el){tip.style.display='none';return}const r=el.getBoundingClientRect(),pr=tip.parentElement.getBoundingClientRect();tip.textContent=el.dataset.tip;tip.style.display='block';let x=r.left+r.width/2-pr.left;x=clamp(x,tip.offsetWidth/2+6,pr.width-tip.offsetWidth/2-6);tip.style.left=x+'px';tip.style.top=(r.top-pr.top-4)+'px'};
 PH.addEventListener('pointerover',showTip);PH.addEventListener('pointerdown',showTip);PH.addEventListener('pointerout',e=>{if(e.target.closest&&e.target.closest('[data-tip]')&&e.pointerType=='mouse')tip.style.display='none'});
 PH.addEventListener('scroll',()=>tip.style.display='none',true);
 document.addEventListener('keydown',e=>{if(e.key=='Escape'){const d=PH.querySelector('.dlg');if(d)return;if(SHEETS.length)closeSheet()}})}
function applyTheme(){const t=S.set.theme;const r=document.documentElement;if(t=='system'){PH.removeAttribute('data-mode');r.removeAttribute('data-theme')}else{PH.dataset.mode=t;r.dataset.theme=t}}
A.tab=d=>tab(d.t);A.back=()=>back();A.go=d=>{if(SHEETS.length)closeSheet();go(d.s,JSON.parse(d.p||'{}'))};
A.goTab=d=>{if(SHEETS.length)closeSheet();goTab(d.t,d.s==d.t?undefined:d.s,JSON.parse(d.p||'{}'))};A.viewPhone=()=>{S.set.view='phone';save();setLayout();toast('iPhone view · use “Sidebar view” at the top right for the wide layout')};

/* ---------- lock & onboarding ---------- */
const APPVER='2.2';
let LOCKED=false,HIDDEN_AT=0;
const b64u=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
function bioAvail(){return !!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext&&window.top===window&&(location.protocol=='https:'||location.hostname=='localhost'))}
function bioOn(){return !!(S&&S.set.bio&&bioAvail())}
async function bioSetup(){const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Finora'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'Finora app lock',displayName:'Finora app lock'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000,attestation:'none'}});if(!cred)throw new Error('cancelled');S.set.bio=b64u(cred.rawId);S.set.lock=true;save();return true}
async function bioVerify(){const r=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:ub64u(S.set.bio),transports:['internal']}],userVerification:'required',timeout:60000}});return !!r}
// ---------- Passcode + lock screen (iOS-app style keypad) ----------
let LOCK_UNTIL=0,FAILS=0,BIOBUSY=false;
try{const lk=JSON.parse(localStorage.getItem('finora.lk')||'{}');FAILS=+lk.f||0;LOCK_UNTIL=+lk.u||0}catch(e){}
const lkSave=()=>{try{if(FAILS||LOCK_UNTIL>Date.now())localStorage.setItem('finora.lk',JSON.stringify({f:FAILS,u:LOCK_UNTIL}));else localStorage.removeItem('finora.lk')}catch(e){}};
async function pinHash(p,salt){try{return b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+p)))}catch(e){return 'p:'+p}}
async function pinCheck(p){const s=S.set;if(s.pinH)return (await pinHash(p,s.pinS))===s.pinH;return !!s.pin&&p==s.pin}
async function pinSave(p){const salt=b64u(crypto.getRandomValues(new Uint8Array(12)));S.set.pinS=salt;S.set.pinH=await pinHash(p,salt);S.set.pinLen=p.length;S.set.pin='';S.set.pinSet=true;save()}
// Generic keypad screen. onDone(code,api) returns true (done), {next:true} (clear silently), or a string (error: shake + message)
function passPad(o){const d=document.createElement('div');d.className='lock pk';d.id=o.id||'lock';let code='',busy=false;const len=o.len||6;
 d.innerHTML=`<div class="pkh">${o.cancel?'<button class="lnk" data-k="cancel">Cancel</button>':''}</div><div class="pkl">${ic('lock')}</div><div class="pkt" id="pkt">${esc(o.title)}</div><div class="pks" id="pks">${esc(o.sub||'')}</div><div class="dots" id="pkd">${'<i></i>'.repeat(len)}</div><div class="pke" id="pke" role="alert"></div><div class="keys">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-k="${n}"><b>${n}</b><small>${['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ'][n-1]}</small></button>`).join('')}<button data-k="${o.bio?'bio':'x'}" class="${o.bio?'':'ghost'}" ${o.bio?'aria-label="Use Face ID"':'tabindex="-1" aria-hidden="true"'}>${o.bio?ic('scan-face'):''}</button><button data-k="0"><b>0</b><small></small></button><button data-k="del" class="ghost" aria-label="Delete"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/></svg></button></div>${o.forgot?'<button class="fg" data-k="forgot">Forgot passcode?</button>':''}`;
 const dots=()=>d.querySelectorAll('#pkd i').forEach((e,i)=>e.classList.toggle('on',i<code.length));
 const api={el:d,err:t=>{const e=d.querySelector('#pke');if(e)e.textContent=t||''},msg:t=>{const e=d.querySelector('#pks');if(e)e.textContent=t||''},set(t,s){d.querySelector('#pkt').textContent=t;api.msg(s)},close:()=>{document.removeEventListener('keydown',kd);d.remove()}};
 const shake=()=>{const k=d.querySelector('#pkd');k.classList.remove('shake');void k.offsetWidth;k.classList.add('shake')};
 const push=async n=>{if(busy||code.length>=len)return;if(!code.length){api.err('');d.querySelector('#pkd').classList.remove('bad')}code+=n;dots();if(code.length<len)return;busy=true;const r=await o.onDone(code,api);if(r===true)return;code='';dots();if(typeof r=='string'){const k=d.querySelector('#pkd');k.classList.add('bad');shake();api.err(r);setTimeout(()=>k.classList.remove('bad'),700)}busy=false};
 const key=k=>{if(/^\d$/.test(k))push(k);else if(k=='del'&&!busy){code=code.slice(0,-1);dots()}else if(k=='bio'&&o.onBio)o.onBio(api);else if(k=='cancel'&&o.onCancel)o.onCancel(api);else if(k=='forgot'&&o.onForgot)o.onForgot(api)};
 const kd=e=>{if(!d.isConnected){document.removeEventListener('keydown',kd);return}if(/^\d$/.test(e.key))key(e.key);else if(e.key=='Backspace')key('del')};
 d.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)key(b.dataset.k)});document.addEventListener('keydown',kd);PH.appendChild(d);icons();return api}
// Ask for the current passcode (to change it, or to turn App lock off). Resolves true/false.
function verifyPad(o={}){return new Promise(res=>{let fails=0;passPad({id:'lockv',title:o.title||'Enter Passcode',sub:o.sub||'',len:S.set.pinLen||4,cancel:true,onCancel:a=>{a.close();res(false)},async onDone(c,a){if(Date.now()<LOCK_UNTIL)return 'Too many attempts. Try again in '+Math.ceil((LOCK_UNTIL-Date.now())/1000)+'s';if(await pinCheck(c)){a.close();res(true);return true}fails++;if(fails>=5){LOCK_UNTIL=Date.now()+30000;return 'Too many attempts. Try again in 30s'}return 'Wrong passcode. Try again.'}})})}
// Create a new 6-digit passcode (enter twice). Resolves true when saved, false if cancelled.
function passSetup(o={}){return new Promise(res=>{let first=null;const T=o.title||'Create a Passcode',S1=o.sub||'Choose a 6-digit passcode to protect your finances';const was=LOCKED;LOCKED=true;
 passPad({id:'lockv',title:T,sub:S1,len:6,cancel:o.cancel,onCancel:a=>{a.close();LOCKED=was;res(false)},async onDone(c,a){
  if(!first){if(/^(\d)\1+$/.test(c)||'0123456789'.includes(c)||'9876543210'.includes(c))return 'That’s too easy to guess. Choose another one.';first=c;a.set('Confirm Passcode','Enter the same passcode again');return{next:true}}
  if(c!==first){first=null;a.set(T,S1);return 'Passcodes didn’t match. Start again.'}
  await pinSave(c);a.close();LOCKED=was;res(true);return true}})})}
// Settings → Set/Change passcode. First time: create one, turn App lock on, then offer Face ID.
function setPinFlow(offerFace=true){return passSetup({title:'Create a Passcode',sub:'Choose a 6-digit passcode to keep Finora private',cancel:true}).then(ok=>{if(ok){S.set.lock=true;save();rr();toast('App lock is on');if(offerFace)setTimeout(bioAsk,900)}return ok})}
function changePin(){if(!S.set.pinSet){setPinFlow();return}verifyPad({title:'Enter Current Passcode'}).then(ok=>ok&&passSetup({title:'New Passcode',sub:'Choose a new 6-digit passcode',cancel:true})).then(r=>r&&toast('Passcode changed'))}
function forgotPin(){ask('Forgot your passcode?','Finora can’t recover it, because everything stays on this iPhone. You can erase Finora and start again, then restore from a backup file if you made one.','Erase Finora',true).then(ok=>{if(ok)ask('Erase everything?','All Finora data on this iPhone will be deleted. This can’t be undone.','Erase everything',true).then(y=>{if(y){try{localStorage.removeItem(LSKEY)}catch(e){}idbDel().then(()=>location.reload())}})})}
function tryBio(api){if(BIOBUSY||!document.getElementById('lock'))return;BIOBUSY=true;api.msg('');bioVerify().then(ok=>{BIOBUSY=false;if(ok){FAILS=0;lkSave();unlocked()}}).catch(e=>{BIOBUSY=false;api.msg(e&&e.name=='NotAllowedError'?'Tap the Face ID button to try again, or enter your passcode.':'Face ID isn’t available right now. Enter your passcode.')})}
function lockNow(){if(LOCKED||!S.set.pinSet)return;LOCKED=true;const bio=bioOn();
 const api=passPad({title:'Welcome back',sub:bio?'Tap Face ID or enter your passcode':'Enter your passcode',len:S.set.pinLen||4,bio,forgot:true,onBio:tryBio,onForgot:forgotPin,async onDone(c){
  const wait=Math.ceil((LOCK_UNTIL-Date.now())/1000);if(wait>0)return 'Too many attempts. Try again in '+wait+'s';
  if(await pinCheck(c)){FAILS=0;lkSave();unlocked();return true}
  FAILS++;lkSave();if(FAILS>=5){LOCK_UNTIL=Date.now()+30000*Math.pow(2,Math.min(FAILS-5,4));lkSave();return 'Too many attempts. Try again in '+Math.ceil((LOCK_UNTIL-Date.now())/1000)+'s'}return 'Wrong passcode. '+(5-FAILS)+(5-FAILS==1?' try':' tries')+' left.'}});
}
function unlocked(){const l=document.getElementById('lock');if(l){l.id='lock-out';l.classList.add('out');setTimeout(()=>l.remove(),240)}LOCKED=false;setTimeout(()=>{bioAsk()||backupNudge()},800)}
// hide the app contents in the iPhone app switcher
function cover(on){let c=document.getElementById('cover');if(on){if(c||!S||!S.set.lock||!S.set.pinSet)return;c=document.createElement('div');c.id='cover';c.className='lock';c.innerHTML=`<div class="pkl" style="width:84px;height:84px;border-radius:24px">${ic('wallet')}</div><div class="pkt">Finora</div>`;PH.appendChild(c);icons()}else if(c)c.remove()}
// First-run offer: on a real iPhone (Home Screen app) ask once whether to switch on Face ID
function bioAsk(){if(LOCKED||SHEETS.length||!S||!S.set.onboarded||!S.set.pinSet||!S.set.lock||!bioAvail()||S.set.bio||S.set.bioAsked||(S.set.bioTry||0)>=3)return false;S.set.bioTry=(S.set.bioTry||0)+1;save();ask('Use Face ID to unlock Finora?','Unlock with a glance instead of typing your passcode. Your face data stays on this iPhone and is never shared with Finora. You can change this any time in Profile → Settings.','Turn on Face ID',false,'Not now').then(async ok=>{if(!ok){S.set.bioAsked=true;save();return}try{await bioSetup();S.set.bioAsked=true;save();toast('Face ID is on. Finora will ask for it when it opens.',null,'scan-face');setTimeout(backupNudge,1500)}catch(e){await ask('Face ID wasn’t set up',e&&e.name=='NotAllowedError'?'It was cancelled. Finora will offer again next time, or you can turn it on in Profile → Settings → Face ID.':'This iPhone didn’t allow it. Check that Face ID is on in iPhone Settings and that Finora is opened from its Home Screen icon.','OK',false,'');backupNudge()}});return true}
document.addEventListener('visibilitychange',()=>{if(!S)return;if(document.hidden){HIDDEN_AT=Date.now();cover(true)}else{if(S.set.lock&&HIDDEN_AT&&Date.now()-HIDDEN_AT>=S.set.auto*60000)lockNow();cover(false)}});
let IDLE=Date.now();['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>IDLE=Date.now()));
setInterval(()=>{if(S&&S.set.lock&&S.set.pinSet&&S.set.auto>0&&Date.now()-IDLE>S.set.auto*60000)lockNow()},5000);
function bkDays(){return S.lastBackupTs?Math.floor((Date.now()-S.lastBackupTs)/864e5):null}
function bkNeeded(){return false; /* backup reminders switched off on request; delete this line to bring them back */
 if(!S||!S.txns.length)return false;const last=S.lastBackupTs||0;return last==0||(S.changedAt||0)>last}
function backupNudge(force){if(LOCKED||SHEETS.length||!S)return;if(!force&&!bkNeeded())return;const d=bkDays();
 sheet({title:'Back up your data',cancel:'Later',body:`<div style="text-align:center;margin:6px 0 14px"><span class="ib" style="width:60px;height:60px;border-radius:18px;margin:0 auto 10px;background:#c8352c">${ic('triangle-alert')}</span><div class="mid2">${d==null?'You haven’t backed up yet':'Last backup was '+d+' days ago'}</div></div>
 <div class="card small" style="line-height:1.55"><b>Your data lives only inside this app on this iPhone.</b><br>If you remove Finora from the Home Screen, change phones, or clear Safari data, everything in it is deleted for good. iPhone doesn’t give apps a warning before removal, so back up regularly.</div>
 <button class="btn" data-x="bk" style="margin-top:4px">${ic('download')} Back up now</button><p class="hint" style="margin-top:10px;text-align:center">Save the file to iCloud Drive or Files. You can restore it any time.</p>`,
 mount(sb,ov){sb.querySelector('[data-x=bk]').onclick=()=>{closeSheet(ov);goTab('more','backup')}}})}
function onboard(){const pages=[['wallet','Welcome to Finora','Your salary, spending, investments and loans in one private place, in rupees.'],['shield-check','Private by design','Everything stays on this device — no bank logins, no servers, no ads. Removing the app deletes its data, so Finora will remind you to back up.'],['file-up','Start with your own data','Import a bank, Paytm or card statement (PDF, Excel or CSV), or add your first transaction. Nothing is pre-filled.']];let i=0;
 const d=document.createElement('div');d.className='ob';PH.appendChild(d);
 const draw=()=>{const p=pages[i];d.innerHTML=`<div class="art"><div style="width:120px;height:120px;border-radius:34px;background:var(--grad);display:grid;place-items:center;color:#fff">${ic(p[0],'')}</div></div><h1 class="lt" style="text-align:center">${p[1]}</h1><p class="sub" style="text-align:center;font-size:16px;line-height:1.5;margin:0 0 28px">${p[2]}</p><div class="steps" style="width:80px;margin:0 auto 22px">${pages.map((_,j)=>`<i class="${j<=i?'on':''}"></i>`).join('')}</div><button class="btn" id="obn">${i<2?'Continue':'Start using Finora'}</button><button class="btn plain" id="obs" style="margin-top:8px;background:none">${i<2?'Skip':''}</button>`;icons();d.querySelector('.art svg')&&(d.querySelector('.art svg').style.cssText='width:56px;height:56px;stroke-width:1.6');
  d.querySelector('#obn').onclick=()=>{if(i<2){i++;draw()}else fin()};d.querySelector('#obs').onclick=fin};
 const fin=()=>{S.set.onboarded=true;save();d.remove();setTimeout(backupNudge,700)};draw()}
