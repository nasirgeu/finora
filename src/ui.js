/* ---------- UI core ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MISS=new Set();const ic=(n,c='')=>{const p=ICONS[n];if(!p)MISS.add(n);return`<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p||'<circle cx="12" cy="12" r="9"/>'}</svg>`};
const SC={},A={},I={};
let PH,STAGE,CUR='home';
const TABS=[['home','Home','house'],['txns','Transactions','list'],['inv','Investments','chart-pie'],['an','Analytics','chart-column'],['more','Profile','circle-user-round']];
const STK={home:[{s:'home'}],txns:[{s:'txns'}],inv:[{s:'inv'}],an:[{s:'an'}],more:[{s:'more'}]};
const gp=(s,p)=>`data-act="go" data-s="${s}" data-p="${esc(JSON.stringify(p||{}))}"`;
function icons(){}
function catIc(c){return CATS[c]||['circle','#8E8E93']}
function ib(cat,soft){const[n,c]=catIc(cat);return soft?`<span class="ib soft">${ic(n)}</span>`:`<span class="ib" style="background:${c}">${ic(n)}</span>`}
function ibx(n,c){return`<span class="ib" style="background:${c||'var(--acc)'}">${ic(n)}</span>`}
function li(o){return`<div class="li ${o.act||o.go?'tap':''} ${o.cls||''}" ${o.go?gp(o.go,o.p):o.act?`data-act="${o.act}" ${o.ds||''}`:''}>${o.icon||''}<div class="mid"><div class="t1">${o.t1}</div>${o.t2?`<div class="t2">${o.t2}</div>`:''}</div>${o.rt!==undefined?`<div class="rt">${o.rt}${o.rt2?`<div class="t2">${o.rt2}</div>`:''}</div>`:''}${o.go||o.chev?ic('chevron-right','chev'):''}</div>`}
function acctName(id){if(!id)return'';if(id.startsWith('mf:'))return byId(FUNDDEF,id.slice(3))?.name||'Mutual fund';if(id=='ppf')return'PPF';if(id.startsWith('fd:'))return'Fixed deposit';if(id.startsWith('gold:'))return'Gold';if(id.startsWith('loan:'))return'Loan';if(id.startsWith('asset:'))return'Vehicle';return(byId(S.accounts,id)||byId(S.cards,id)||{name:id}).name}
let SELM=false;const SEL=new Set();function txRow(t,o={}){if(SELM&&!o.nosel){const on=SEL.has(t.id);return li({icon:`<span class="sel ${on?'on':''}">${on?ic('check'):''}</span>`,t1:esc(t.mer),t2:dshort(t.date)+' · '+esc(t.cat)+(t.sub?' › '+esc(t.sub):''),rt:`<span class="num">${t.type=='income'?'+':t.type=='expense'?'−':''}${M(t.amt)}</span>`,act:'txSel',ds:`data-id="${t.id}"`})}const sign=t.type=='income'?'+':t.type=='expense'?'−':'';const cls=t.type=='income'?'pos':'';
 return li({icon:ib(t.cat),t1:esc(t.mer),t2:(o.date!==false?relDay(t.date)+' · ':'')+esc(t.type=='transfer'?'→ '+acctName(t.to):t.cat+(t.sub?' › '+t.sub:''))+' · '+esc(t.method),rt:`<span class="num ${cls}">${S.set.hide?'₹ ••••':sign+'₹'+fmtN(t.amt)}</span>`,rt2:t.src!='demo'&&t.src!='manual'?`<span class="pill a">${t.src=='sms'?'SMS':t.src=='voice'?'Voice':t.src=='receipt'?'Receipt':'Imported'}</span>`:'',go:'txn',p:{id:t.id}})}
function toggle(act,on,ds=''){return`<span class="tg"><input type="checkbox" ${on?'checked':''} data-act="${act}" ${ds} aria-label="Toggle"><i></i></span>`}
function seg(act,opts,cur,ds=''){return`<div class="seg" role="tablist">${opts.map(([v,l])=>`<button class="${v==cur?'on':''}" data-act="${act}" data-v="${v}" ${ds}>${l}</button>`).join('')}</div>`}
function bar(pct,col){return`<div class="bar"><i style="width:${clamp(pct,0,100)}%;${col?'background:'+col:''}"></i></div>`}
function stackBar(items){const t=sum(items,i=>Math.max(0,i.val))||1;return`<div class="stack">${items.filter(i=>i.val>0).map(i=>`<i style="width:${i.val/t*100}%;background:${i.col}" data-tip="${esc(i.label)}: ${esc(MS(i.val))} · ${Math.round(i.val/t*100)}%"></i>`).join('')}</div><div class="legend">${items.filter(i=>i.val>0).map(i=>`<span><b style="background:${i.col}"></b>${esc(i.label)} ${Math.round(i.val/t*100)}%</span>`).join('')}</div>`}
function note(t,n='info'){return`<div class="note">${ic(n)}<div>${t}</div></div>`}
function empty(n,t,s){return`<div class="empty">${ic(n)}<div style="font-weight:600;color:var(--ink)">${t}</div><div class="small" style="margin-top:4px">${s||''}</div></div>`}
const PAL=['#0B5D63','#E0673A','#3A7BD5','#D9A100','#A25BD0','#3E9B5B','#D14D86','#8C6A3B','#2C8FBF','#8E8E93'];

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
 if(!o.noAxis){const step=Math.ceil(n/(o.maxLabels||6));o.labels.forEach((lb,i)=>{if(i%step==0)g+=`<text x="${x(i)}" y="${H-4}" text-anchor="${i==0?'start':'middle'}">${esc(lb)}</text>`})}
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
 el.innerHTML=`<div class="nb ${r.large===false?'small':''}">${st.length>1?`<button class="bk" data-act="back" aria-label="Back">${ic('chevron-left')}<span>${esc(prev||'Back')}</span></button>`:''}<div class="t">${esc(r.title)}</div><div class="sp"></div>${r.right||''}</div><div class="body"><div class="wrap ${r.wide?'wide':''}">${r.large===false?'':`<h1 class="lt">${esc(r.title)}</h1>`}${r.sub?`<p class="ltsub">${r.sub}</p>`:''}${r.body}</div></div>`;
 const old=[...STAGE.children];STAGE.appendChild(el);
 if(dir=='in'||dir=='back'){setTimeout(()=>old.forEach(o=>o.remove()),340)}else old.forEach(o=>o.remove());
 const body=el.querySelector('.body'),nb=el.querySelector('.nb');
 if(!dir&&top.scroll)body.scrollTop=top.scroll;
 if(r.large!==false){const f=()=>nb.classList.toggle('small',body.scrollTop>38);body.addEventListener('scroll',f,{passive:true});f()}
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
function sheet(o){const ov=document.createElement('div');ov.className='ov';ov.innerHTML=`<div class="sheet ${o.full?'full':''}" role="dialog" aria-label="${esc(o.title)}"><div class="grab"></div><div class="sh2"><button class="lnk" data-x="cancel">${o.cancel||'Cancel'}</button><span>${esc(o.title)}</span><button class="lnk b" data-x="ok" ${o.ok?'':'style="visibility:hidden"'}>${o.ok||'Done'}</button></div><div class="sb">${o.body}</div></div>`;
 PH.appendChild(ov);SHEETS.push(ov);const sb=ov.querySelector('.sb');
 ov.addEventListener('click',e=>{if(e.target==ov)closeSheet(ov);const x=e.target.closest('[data-x]');if(!x)return;if(x.dataset.x=='cancel')closeSheet(ov);else if(x.dataset.x=='ok'){const r=o.onOk?o.onOk(sb,ov):true;if(r!==false)closeSheet(ov)}});
 o.mount&&o.mount(sb,ov);icons();const f=sb.querySelector('[autofocus]');if(f)setTimeout(()=>f.focus(),350);return ov}
function closeSheet(ov){ov=ov||SHEETS[SHEETS.length-1];if(!ov)return;SHEETS=SHEETS.filter(x=>x!=ov);ov.style.transition='opacity .18s';ov.style.opacity='0';setTimeout(()=>ov.remove(),180)}
function ask(title,msg,ok='OK',danger,cancel='Cancel'){return new Promise(res=>{const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div role="alertdialog"><h3>${esc(title)}</h3><p>${msg}</p><div class="bt">${cancel?`<button data-r="0">${esc(cancel)}</button>`:''}<button data-r="1" class="${danger?'d':''}">${esc(ok)}</button></div></div>`;PH.appendChild(d);d.addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(b){d.remove();res(b.dataset.r=='1')}})})}
let TT=0;
function toast(msg,undo,icn='circle-check'){PH.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=`${ic(icn)}<span>${esc(msg)}</span>${undo?'<button>Undo</button>':''}`;PH.appendChild(t);icons();
 if(undo)t.querySelector('button').onclick=()=>{undo();t.remove()};clearTimeout(TT);TT=setTimeout(()=>t.remove(),undo?5000:2600)}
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
const NAV=[['Dashboard','house','home','home'],['Transactions','list','txns','txns'],['Income','briefcase','more','salary'],['Budgets','gauge','more','budgets'],['Investments','chart-pie','inv','inv'],['Loans','hand-coins','more','loans'],['Net worth','scale','more','networth'],['Goals','target','more','goals'],['Analytics','chart-column','an','an'],['Finora AI','sparkles','more','cfo'],['Tax planning','receipt-indian-rupee','more','tax'],['Credit cards','credit-card','more','cards'],['Accounts','landmark','more','accounts'],['Reminders','bell','more','reminders'],['Import center','file-up','more','import'],['Reports','file-chart-column','more','reports'],['Settings','settings','more','settings']];
function setLayout(){const w=window.innerWidth;const desk=w>=760&&S&&S.set.view!='phone';const was=document.body.classList.contains('desk');document.body.classList.toggle('desk',desk);document.body.classList.toggle('full',w<760);document.body.classList.toggle('framed',w>=760&&!desk);if(STAGE&&was!=desk)rr()}
function shell(){document.body.innerHTML=`<button class="vbtn" data-vw="auto">${ic('panel-left')} Sidebar view</button><div class="phone" id="ph"><aside class="side" aria-label="Sections"><div class="logo"><span class="lg">${ic('wallet')}</span><b>Finora</b><span class="demo" style="margin-left:auto">Demo</span></div><button class="btn" data-act="add" style="margin:4px 0 10px">${ic('plus')} Add transaction</button><nav>${NAV.map(([l,i,t,s])=>`<button class="sn" data-act="goTab" data-t="${t}" data-s="${s}" data-p="{}">${ic(i)}<span>${l}</span></button>`).join('')}</nav><div class="sfoot"><button class="sn" data-act="viewPhone">${ic('smartphone')}<span>iPhone view</span></button><button class="sn" data-act="lockNow">${ic('lock')}<span>Lock</span></button></div></aside><div class="phone-in"><div class="sbar" aria-hidden="true"><span id="clk"></span><span class="isl"></span><span class="r">${ic('signal')}${ic('wifi')}${ic('battery-full')}</span></div><div class="stage" id="stage"></div>
 <nav class="tabbar" aria-label="Main">${TABS.slice(0,2).map(t=>`<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}<button class="fab" data-act="add" aria-label="Add transaction">${ic('plus')}</button>${TABS.slice(2).map(t=>`<button class="tab" data-t="${t[0]}" data-act="tab">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</nav><div class="tip" id="tip"></div></div></div>`;
 PH=document.getElementById('ph');STAGE=document.getElementById('stage');setLayout();window.addEventListener('resize',setLayout);document.querySelector('.vbtn').onclick=()=>{S.set.view='auto';save();setLayout()};
 const clk=()=>{const d=new Date();document.getElementById('clk').textContent=d.getHours()+':'+pad(d.getMinutes())};clk();setInterval(clk,20000);
 PH.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a||!PH.contains(a))return;if(a.tagName=='INPUT'&&a.type=='checkbox'){}else if(a.tagName=='SELECT'||a.tagName=='INPUT')return;const f=A[a.dataset.act];if(f){f(a.dataset,a,e)}else console.warn('no action',a.dataset.act)});
 PH.addEventListener('input',e=>{const a=e.target.closest('[data-in]');if(a&&I[a.dataset.in])I[a.dataset.in](a,e)});
 PH.addEventListener('change',e=>{const a=e.target.closest('[data-ch]');if(a&&I[a.dataset.ch])I[a.dataset.ch](a,e)});
 const tip=document.getElementById('tip');
 const showTip=e=>{const el=e.target.closest&&e.target.closest('[data-tip]');if(!el){tip.style.display='none';return}const r=el.getBoundingClientRect(),pr=tip.parentElement.getBoundingClientRect();tip.textContent=el.dataset.tip;tip.style.display='block';let x=r.left+r.width/2-pr.left;x=clamp(x,tip.offsetWidth/2+6,pr.width-tip.offsetWidth/2-6);tip.style.left=x+'px';tip.style.top=(r.top-pr.top-4)+'px'};
 PH.addEventListener('pointerover',showTip);PH.addEventListener('pointerdown',showTip);PH.addEventListener('pointerout',e=>{if(e.target.closest&&e.target.closest('[data-tip]')&&e.pointerType=='mouse')tip.style.display='none'});
 PH.addEventListener('scroll',()=>tip.style.display='none',true);
 document.addEventListener('keydown',e=>{if(e.key=='Escape'){const d=PH.querySelector('.dlg');if(d)return;if(SHEETS.length)closeSheet()}})}
function applyTheme(){const t=S.set.theme;if(t=='system')PH.removeAttribute('data-mode');else PH.dataset.mode=t}
A.tab=d=>tab(d.t);A.back=()=>back();A.go=d=>{if(SHEETS.length)closeSheet();go(d.s,JSON.parse(d.p||'{}'))};
A.goTab=d=>{if(SHEETS.length)closeSheet();goTab(d.t,d.s==d.t?undefined:d.s,JSON.parse(d.p||'{}'))};A.viewPhone=()=>{S.set.view='phone';save();setLayout();toast('iPhone view · use “Sidebar view” at the top right for the wide layout')};

/* ---------- lock & onboarding ---------- */
let LOCKED=false,HIDDEN_AT=0;
const b64u=b=>{let s='';new Uint8Array(b).forEach(x=>s+=String.fromCharCode(x));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
function bioAvail(){return !!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext&&window.top===window&&(location.protocol=='https:'||location.hostname=='localhost'))}
function bioOn(){return !!(S&&S.set.bio&&bioAvail())}
async function bioSetup(){const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'Finora'},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'Finora app lock',displayName:'Finora app lock'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000,attestation:'none'}});if(!cred)throw new Error('cancelled');S.set.bio=b64u(cred.rawId);S.set.lock=true;save();return true}
async function bioVerify(){const r=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),allowCredentials:[{type:'public-key',id:ub64u(S.set.bio)}],userVerification:'required',timeout:60000}});return !!r}
function lockNow(){if(LOCKED)return;LOCKED=true;const bio=bioOn();const d=document.createElement('div');d.className='lock';d.id='lock';d.innerHTML=`<div style="font-size:15px;opacity:.85;display:flex;gap:6px;align-items:center">${ic('lock')} Finora is locked</div><button class="fid" data-act="unlock" aria-label="Unlock with Face ID">${ic('scan-face')}</button><div style="font-weight:600;font-size:17px">${bio?'Tap to unlock with Face ID':'Tap to unlock'}</div><div class="small" id="lkmsg" style="opacity:.8;max-width:270px;line-height:1.5">${bio?'Uses your iPhone’s Face ID. Your face data never leaves the phone.':bioAvail()?'Face ID isn’t set up yet. Turn it on in Profile → Settings → Face ID.':'Simulated here. Real Face ID works in the Home Screen app.'}</div><button class="btn sm" style="background:rgba(255,255,255,.16);color:#fff;margin-top:8px" data-act="pass">Use passcode</button>`;PH.appendChild(d);icons()}
function unlocked(msg){const l=document.getElementById('lock');if(l)l.remove();LOCKED=false;toast(msg,null,'scan-face');setTimeout(backupNudge,800)}
A.unlock=()=>{const l=document.getElementById('lock');if(!l)return;if(bioOn()){l.classList.add('scan');bioVerify().then(ok=>{if(ok)unlocked('Unlocked with Face ID')}).catch(e=>{l.classList.remove('scan');const m=document.getElementById('lkmsg');if(m)m.textContent=e&&e.name=='NotAllowedError'?'Face ID was cancelled or didn’t match. Tap to try again, or use your passcode.':'Face ID isn’t available right now. Use your passcode.'});return}
 if(S.set.pin&&S.set.pin!='1234'&&bioAvail()){A.pass();return}l.classList.add('scan');setTimeout(()=>unlocked('Unlocked'),700)};
A.pass=()=>{const l=document.getElementById('lock');l.innerHTML=`<div style="font-weight:600;font-size:17px">Enter passcode</div>${S.set.pin=='1234'?'<div class="small" style="opacity:.75">Demo passcode: 1234</div>':''}<input id="pc" type="password" inputmode="numeric" maxlength="4" style="font-size:28px;letter-spacing:12px;text-align:center;width:160px;border:0;border-radius:12px;padding:8px;background:rgba(255,255,255,.15);color:#fff;outline:none" autofocus aria-label="Passcode"><div class="err" id="pce" style="color:#ffb3ad"></div><button class="btn sm" style="background:#fff;color:#0b5d63" data-act="passOk">Unlock</button>`;setTimeout(()=>document.getElementById('pc').focus(),50)};
A.passOk=()=>{const v=document.getElementById('pc').value;if(v==(S.set.pin||'1234')){unlocked('Unlocked with passcode')}else{document.getElementById('pce').textContent='Wrong passcode.'+(S.set.pin=='1234'?' Try 1234.':'')+''}};
document.addEventListener('visibilitychange',()=>{if(!S)return;if(document.hidden)HIDDEN_AT=Date.now();else if(S.set.lock&&HIDDEN_AT&&Date.now()-HIDDEN_AT>=S.set.auto*60000)lockNow()});
let IDLE=Date.now();['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>IDLE=Date.now()));
setInterval(()=>{if(S&&S.set.lock&&S.set.auto>0&&Date.now()-IDLE>S.set.auto*60000*3)lockNow()},15000);
function bkDays(){return S.lastBackupTs?Math.floor((Date.now()-S.lastBackupTs)/864e5):null}
function bkNeeded(){if(!S||!S.txns.length)return false;const last=S.lastBackupTs||0;return (S.changedAt||0)>last&&(last==0||Date.now()-last>=7*864e5)}
function backupNudge(force){if(LOCKED||SHEETS.length||!S)return;if(!force&&(!bkNeeded()||(S.snoozeBk||0)>Date.now()))return;const d=bkDays();
 sheet({title:'Back up your data',cancel:'Later',body:`<div style="text-align:center;margin:6px 0 14px"><span class="ib" style="width:60px;height:60px;border-radius:18px;margin:0 auto 10px;background:#c8352c">${ic('triangle-alert')}</span><div class="mid2">${d==null?'You haven’t backed up yet':'Last backup was '+d+' days ago'}</div></div>
 <div class="card small" style="line-height:1.55"><b>Your data lives only inside this app on this iPhone.</b><br>If you remove Finora from the Home Screen, change phones, or clear Safari data, everything in it is deleted for good. iPhone doesn’t give apps a warning before removal, so back up regularly.</div>
 <button class="btn" data-x="bk" style="margin-top:4px">${ic('download')} Back up now</button><p class="hint" style="margin-top:10px;text-align:center">Save the file to iCloud Drive or Files. You can restore it any time.</p>`,
 mount(sb,ov){sb.querySelector('[data-x=bk]').onclick=()=>{closeSheet(ov);goTab('more','backup')};ov.querySelector('[data-x=cancel]').addEventListener('click',()=>{S.snoozeBk=Date.now()+3*864e5;save()})}})}
function onboard(){const pages=[['wallet','Welcome to Finora','Your salary, spending, investments and loans in one private place, in rupees.'],['shield-check','Private by design','Everything stays on this device — no bank logins, no servers, no ads. Removing the app deletes its data, so Finora will remind you to back up.'],['sparkles','Explore with demo data','We’ve filled Finora with about five years of realistic sample data so you can try every screen. Reset it any time in Settings.']];let i=0;
 const d=document.createElement('div');d.className='ob';PH.appendChild(d);
 const draw=()=>{const p=pages[i];d.innerHTML=`<div class="art"><div style="width:120px;height:120px;border-radius:34px;background:linear-gradient(150deg,#0e6b70,#083a3f);display:grid;place-items:center;color:#fff">${ic(p[0],'')}</div></div><h1 class="lt" style="text-align:center">${p[1]}</h1><p class="sub" style="text-align:center;font-size:16px;line-height:1.5;margin:0 0 28px">${p[2]}</p><div class="steps" style="width:80px;margin:0 auto 22px">${pages.map((_,j)=>`<i class="${j<=i?'on':''}"></i>`).join('')}</div><button class="btn" id="obn">${i<2?'Continue':'Start using Finora'}</button><button class="btn plain" id="obs" style="margin-top:8px;background:none">${i<2?'Skip':''}</button>`;icons();d.querySelector('.art svg')&&(d.querySelector('.art svg').style.cssText='width:56px;height:56px;stroke-width:1.6');
  d.querySelector('#obn').onclick=()=>{if(i<2){i++;draw()}else fin()};d.querySelector('#obs').onclick=fin};
 const fin=()=>{S.set.onboarded=true;save();d.remove()};draw()}
