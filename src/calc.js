/* ---------- state & persistence ---------- */
let S=null,CACHE=null;
const LSKEY='finora.v1';
function load(){try{const j=localStorage.getItem(LSKEY);if(j){const o=JSON.parse(j);if(o&&o.v==1&&o.txns)return o}}catch(e){}return null}
let saveT=0;
// Primary store: localStorage (synchronous). Safety copy: IndexedDB, used to recover if iOS clears localStorage.
let IDBP=null,STORE_ERR=false;
function idb(){if(!IDBP)IDBP=new Promise((res,rej)=>{try{const r=indexedDB.open('finora',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});return IDBP}
function idbPut(j){return idb().then(d=>new Promise((res,rej)=>{const tx=d.transaction('kv','readwrite');tx.objectStore('kv').put(j,'state');tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})).catch(()=>{})}
function idbGet(){return idb().then(d=>new Promise((res,rej)=>{const r=d.transaction('kv').objectStore('kv').get('state');r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error)})).catch(()=>null)}
function idbSetK(k,v){return idb().then(d=>new Promise((res,rej)=>{const tx=d.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error)})).catch(()=>false)}
function idbGetK(k){return idb().then(d=>new Promise((res,rej)=>{const r=d.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error)})).catch(()=>null)}
function idbDel(){return idb().then(d=>new Promise(res=>{const tx=d.transaction('kv','readwrite');tx.objectStore('kv').delete('state');tx.objectStore('kv').delete('prev');tx.oncomplete=res;tx.onerror=res})).catch(()=>{})}
function flush(){clearTimeout(saveT);saveT=0;if(!S)return;let j;try{j=JSON.stringify(S)}catch(e){return}
 try{localStorage.setItem(LSKEY,j);STORE_ERR=false}catch(e){if(!STORE_ERR){STORE_ERR=true;setTimeout(()=>{try{toast('Couldn’t save to this phone’s storage. Export a backup now.',null,'triangle-alert')}catch(x){}},0)}}
 idbPut(j)}
function save(){CACHE=null;syncCats();if(S)S.changedAt=Date.now();clearTimeout(saveT);saveT=setTimeout(flush,250)}
addEventListener('pagehide',()=>{if(saveT)flush()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveT)flush()});
const DEMO_URL=location.hash=='#demo'; /* sample data and sample tools exist only when the page is opened as #demo (tests); never in the installed app */
function isDemo(){return DEMO_URL&&!!S&&!S.empty}
/* Earlier versions seeded sample holdings into any non-empty saved state (including restored backups). Remove only the untouched sample records. */
function cleanSeed(S){const gone=[];
 const SK={k1:['HDFC Bank Ltd',20,1510,'2022-11-02'],k2:['Infosys',15,1420,'2023-03-10'],k3:['Tata Motors',25,610,'2024-01-15'],k4:['Nippon India Nifty BeES',120,212,'2023-08-01']};
 S.stocks=(S.stocks||[]).filter(x=>{const q=SK[x.id];if(q&&x.name==q[0]&&x.qty==q[1]&&x.avg==q[2]&&x.date==q[3]){gone.push(x.name);return false}return true});
 S.otherAssets=(S.otherAssets||[]).filter(o=>{if(o.id=='nps'&&o.name=='NPS Tier I'&&o.val==186400&&o.cost==150000&&o.date=='2023-04-01'){gone.push('NPS Tier I');return false}return true});
 S.reminders=(S.reminders||[]).filter(r=>{if((r.id=='x1'&&r.name=='Car PUC renewal'&&r.amt==150)||(r.id=='x2'&&r.name=='Review monthly budget'&&r.amt==0)){gone.push(r.name);return false}return true});
 if(gone.length){S.seedGone=gone;S.audit=S.audit||[];S.audit.unshift({at:TD+' '+new Date().toTimeString().slice(0,5),a:'Removed sample items',d:gone.join(', ')})}}
function fundUsed(id){return(S.sips||[]).some(s=>s.fund==id)||S.txns.some(t=>t.to=='mf:'+id)}
function fundsVis(sel){return FUNDDEF.filter(f=>f.custom||isDemo()||fundUsed(f.id)||f.id==sel)}
function audit(a,d){S.audit.unshift({at:TD+' '+new Date().toTimeString().slice(0,5),a,d:d||''});if(S.audit.length>300)S.audit.length=300}

/* ---------- formatting ---------- */
function fmtN(n){n=Math.round(n);return Math.abs(n).toLocaleString(S&&S.set.fmt=='intl'?'en-US':'en-IN')}
function M(n,o={}){if(S&&S.set.hide&&!o.show)return'₹ ••••';const s=(n<0?'−':o.plus&&n>0?'+':'')+'₹'+fmtN(n);return s}
function MS(n,o={}){if(S&&S.set.hide&&!o.show)return'₹ ••••';const a=Math.abs(n),g=n<0?'−':o.plus&&n>0?'+':'';if(S.set.fmt=='intl'){return a>=1e6?g+'₹'+(a/1e6).toFixed(2)+'M':a>=1e4?g+'₹'+(a/1e3).toFixed(1)+'K':g+'₹'+fmtN(a)}return a>=1e7?g+'₹'+(a/1e7).toFixed(2)+' Cr':a>=1e5?g+'₹'+(a/1e5).toFixed(2)+' L':g+'₹'+fmtN(a)}
const P=(n,d=1)=>(isFinite(n)?(n>=0?'':'−')+Math.abs(n).toFixed(d):'0')+'%';
const PS=(n,d=1)=>(n>0?'+':'')+P(n,d);

/* ---------- balances ---------- */
function givenList(){return Array.isArray(S.given)?S.given:[]}
function acctBal(id,upto){const a=byId(S.accounts,id);if(!a)return 0;let b=a.open||0;for(const g of givenList()){if(g.kind!='expense'&&g.acct==id&&(!upto||g.date<=upto))b-=g.amt}for(const t of S.txns){if(upto&&t.date>upto)continue;if(t.acct==id)b+=t.type=='income'?t.amt:-t.amt;if(t.to==id)b+=t.amt}return b}
function cardOut(id,upto){const c=byId(S.cards,id);if(!c)return 0;let b=c.open||0;for(const t of S.txns){if(upto&&t.date>upto)continue;if(t.acct==id)b+=t.type=='income'?-t.amt:t.amt;if(t.to==id)b-=t.amt}return b}
function cardInfo(c){const bill=c.bill||1;let se=addD(dayK(CURM,bill),-1);if(se>=TD)se=addD(dayK(addM(CURM,-1),bill),-1);
 const stmBal=Math.max(0,cardOut(c.id,se));const paidSince=sum(S.txns.filter(t=>t.to==c.id&&t.date>se),t=>t.amt);const stm=Math.max(0,stmBal-paidSince);const nm=mkOf(addD(se,1));
 let due=dayK(nm,c.due);if(due<=se)due=dayK(addM(nm,1),c.due);const paid=stm<=0;if(paid){const se2=addD(dayK(addM(nm,1),bill),-1);due=dayK(mkOf(addD(se2,1)),c.due);if(due<=se2)due=dayK(addM(mkOf(addD(se2,1)),1),c.due)}
 const out=cardOut(c.id);const yr=sum(S.txns.filter(t=>t.acct==c.id&&t.type=='expense'&&ddiff(t.date,TD)<=365),t=>t.amt);
 return{out,stm,stmBal,unb:Math.max(0,out-stm),due,paid,se,util:c.limit?Math.max(0,out/c.limit*100):0,avail:c.limit-out,min:stm>0?Math.min(Math.round(stm),Math.max(200,Math.round(stm*.05))):0,rewards:Math.round(yr*c.rate),yr}}

/* ---------- NAV / mutual funds ---------- */
let NAVP={};
function syncFunds(){for(let i=FUNDDEF.length-1;i>=0;i--)if(FUNDDEF[i].custom)FUNDDEF.splice(i,1);(S.cfunds||[]).forEach(c=>FUNDDEF.push({id:c.id,name:c.name,plan:c.plan||"Direct · Growth",cat:c.cat||"Other",amc:c.amc||"",col:c.col||"#635BFF",custom:true,n0:1,mu:0,sd:0}))}
function buildNav(){syncFunds();NAVP={};const R=rng(S.navSeed||1357);const n=mdiff(S.start,CURM)+1;for(const f of FUNDDEF){if(f.custom)continue;let v=f.n0;const a=[];for(let i=0;i<n;i++){a.push(v);const z=(R()+R()+R()-1.5)*2;v=v*Math.exp(f.mu/12-f.sd*f.sd/2+f.sd*z)}NAVP[f.id]=a;if(!S.mf.nav[f.id])S.mf.nav[f.id]=+a[n-1].toFixed(4)}}
function navAt(fid,date){const a=NAVP[fid];if(!a)return S.mf.nav[fid]||0;const i=clamp(mdiff(S.start,mkOf(date)),0,a.length-1);return mkOf(date)>=CURM?S.mf.nav[fid]:a[i]}
function xirr(cf){if(cf.length<2)return 0;let r=.1;for(let k=0;k<80;k++){let f=0,df=0;for(const[d,a]of cf){const t=ddiff(cf[0][0],d)/365;f+=a/(1+r)**t;df+=-t*a/(1+r)**(t+1)}if(!df)break;const nr=r-f/df;if(!isFinite(nr))break;if(Math.abs(nr-r)<1e-8){r=nr;break}r=Math.max(-.95,nr)}return r*100}
function fundHold(fid,upto){const lots=S.txns.filter(t=>t.to=='mf:'+fid&&(!upto||t.date<=upto)).sort((a,b)=>a.date.localeCompare(b.date)).map(t=>({date:t.date,amt:t.amt,t}));
 lots.forEach(l=>{l.nav=navAt(fid,l.date);l.units=l.nav?l.amt/l.nav:0});
 const cf=(S.cfunds||[]).find(x=>x.id==fid);if(cf&&(!upto||cf.since<=upto))lots.unshift({date:cf.since,amt:cf.inv,units:cf.units,nav:cf.units?cf.inv/cf.units:0});
 const units=sum(lots,l=>l.units),inv=sum(lots,l=>l.amt),nav=upto?navAt(fid,upto):S.mf.nav[fid],val=units*nav;
 const x=upto?0:xirr([...lots.map(l=>[l.date,-l.amt]),[TD,val]]);
 return{units,inv,val,gain:val-inv,ret:inv?(val-inv)/inv*100:0,xirr:x,lots,nav,avg:units?inv/units:0}}
function mfAll(){const fs=FUNDDEF.map(f=>({...f,...fundHold(f.id)})).filter(f=>f.units>0);const inv=sum(fs,f=>f.inv),val=sum(fs,f=>f.val);const lots=fs.flatMap(f=>f.lots.map(l=>[l.date,-l.amt]));lots.sort((a,b)=>a[0].localeCompare(b[0]));return{fs,inv,val,gain:val-inv,ret:inv?(val-inv)/inv*100:0,xirr:xirr([...lots,[TD,val]])}}
function nextDate(day,from=TD){let k=mkOf(from);let d=dayK(k,day);if(d<from)d=dayK(addM(k,1),day);return d}
function goldRate(karat){return S.goldRate.k24*karat/24}
function goldAll(){const h=S.gold.map(g=>{const rate=goldRate(g.karat),val=g.g*rate;return{...g,rate,val,gain:val-g.price,ret:(val-g.price)/g.price*100}});return{h,g:sum(h,x=>x.g),inv:sum(h,x=>x.price),val:sum(h,x=>x.val)}}
function fdVal(f,date=TD){if(date<f.start)return 0;const end=fdMat(f);const days=Math.min(ddiff(f.start,date),ddiff(f.start,end));return f.P*(1+f.rate/100/f.comp)**(f.comp*days/365)}
function fdMat(f){return addM(mkOf(f.start),f.months)+f.start.slice(7)}
function fdAll(){const h=S.fds.map(f=>({...f,val:fdVal(f),mat:fdMat(f),matAmt:fdVal(f,fdMat(f)),left:ddiff(TD,fdMat(f))}));return{h,inv:sum(h,x=>x.P),val:sum(h,x=>x.val)}}
function ppfCalc(){const p=S.ppf;const fy0=fyOf(mkOf(p.asOf)),fyN=fyOf(CURM);let bal=p.bal0;const hist=[];
 const contribIn=fy=>sum(S.txns.filter(t=>t.to=='ppf'&&fyOf(mkOf(t.date))==fy),t=>t.amt);
 for(let fy=fy0;fy<=fyN;fy++){const c=contribIn(fy),it=bal*p.rate/100;if(fy<fyN){hist.push({fy,open:bal,contrib:c,int:it,close:bal+c+it});bal+=c+it}else{const mo=mdiff(fy+'-04',CURM)+1;hist.push({fy,open:bal,contrib:c,int:it*mo/12,close:bal+c,accr:true});bal+=c;return{bal,accr:it*mo/12,hist,fyc:c}}}
 return{bal,accr:0,hist,fyc:0}}
function ppfBal(){const p=S.ppf;if(p.manual)return p.manual.bal+sum(S.txns.filter(t=>t.to=='ppf'&&t.date>p.manual.d),t=>t.amt);return ppfCalc().bal}
function epfCalc(){const e=S.epf;let bal=e.bal0;const hist=[];const fy0=fyOf(mkOf(e.asOf)),fyN=fyOf(CURM);
 for(let fy=fy0;fy<=fyN;fy++){const recs=S.sal.filter(s=>fyOf(s.m)==fy);let emp=0,er=0,w=0;recs.forEach(s=>{const a=s.pf,b=Math.round(s.basic*.0367);emp+=a;er+=b;w+=(a+b)*(mdiff(s.m,(fy+1)+'-03')+0)/12});
  const it=(bal*1+w)*e.rate/100;if(fy<fyN){hist.push({fy,open:bal,emp,er,int:it,close:bal+emp+er+it});bal+=emp+er+it}else{hist.push({fy,open:bal,emp,er,int:0,close:bal+emp+er,accr:true});bal+=emp+er}}
 const last=S.sal[S.sal.length-1]||{pf:0,basic:0};return{bal,hist,monthly:{emp:last.pf,er:Math.round(last.basic*.0367),eps:Math.min(1250,Math.round(last.basic*.0833))}}}
function epfBal(){const e=S.epf;if(e.manual){const after=S.sal.filter(s=>s.m>mkOf(e.manual.d));return e.manual.bal+sum(after,s=>s.pf+Math.round(s.basic*.0367))}return epfCalc().bal}
function loanPays(l,at){return S.txns.filter(t=>t.loan==l.id&&(!at||t.date<=at)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
function loanInfo(l,at=TD){const r=l.rate/1200,e=l.emi||emiOf(l.P,l.rate,l.n);let b=l.P,intPaid=0,prinPaid=0,emis=0,pre=0;const hist=[];
 for(const t of loanPays(l,at)){if(t.cat=='Loan principal'){const p=Math.min(b,t.amt),ii=t.int||0;b-=p;intPaid+=ii;prinPaid+=p;emis++;hist.push({i:emis,date:t.date,emi:p+ii,int:ii,prin:p,bal:b,past:1});continue}if(t.cat=='Loan prepayment'){const p=Math.min(b,t.amt);b-=p;prinPaid+=p;pre+=p;hist.push({i:'P',date:t.date,emi:t.amt,int:0,prin:p,bal:b,past:1,pre:1});continue}const it=b*r,ip=Math.min(it,t.amt),p=Math.min(b,Math.max(0,t.amt-it));b-=p;intPaid+=ip;prinPaid+=p;emis++;hist.push({i:emis,date:t.date,emi:t.amt,int:ip,prin:p,bal:b,past:1})}
 const fm=mkOf(l.first),dd=+l.first.slice(8);const proj=[];let bb=b,k=emis;while(bb>0.5&&proj.length<600){const it=bb*r,p=Math.min(bb,e-it);if(p<=0)break;bb-=p;proj.push({i:k+1,date:dayK(addM(fm,k),dd),emi:Math.round(p+it),int:it,prin:p,bal:Math.max(0,bb)});k++}
 const out=Math.max(0,b);const sc=[...hist,...proj];const nxt=proj[0];
 return{sc,hist,proj,paid:emis,pre,out,next:nxt,overdue:!!(nxt&&nxt.date<TD&&!at),intPaid,prinPaid,totInt:intPaid+sum(proj,x=>x.int),left:proj.length,pct:l.P?prinPaid/l.P*100:0,end:proj.length?proj[proj.length-1].date:(hist.length?hist[hist.length-1].date:l.first)}}
function salNet(s){return s.basic+s.hra+s.special+s.other-s.pf-s.tds-s.pt-(s.od||0)}
function salGross(s){return s.basic+s.hra+s.special+s.other}

/* ---------- net worth ---------- */
function nw(at){const d=at||TD;const parts=[],lp=[];
 S.accounts.forEach(a=>parts.push({k:'acct',id:a.id,name:a.name,grp:a.kind=='Cash'?'Cash':'Bank accounts',val:acctBal(a.id,at),ic:a.kind=='Cash'?'wallet':'landmark'}));
 let mf=0;FUNDDEF.forEach(f=>mf+=fundHold(f.id,at).val);parts.push({k:'mf',name:'Mutual funds',grp:'Investments',val:mf,ic:'chart-line'});
 const gr=at?S.goldRate.k24*(0.5+0.5*clamp(1-mdiff(mkOf(at),CURM)/70,0,1)):S.goldRate.k24;
 parts.push({k:'gold',name:'Gold',grp:'Investments',val:sum(S.gold.filter(g=>g.date<=d),g=>g.g*gr*g.karat/24),ic:'gem'});
 parts.push({k:'fd',name:'Fixed deposits',grp:'Investments',val:sum(S.fds,f=>f.start<=d&&fdMat(f)>=d?fdVal(f,d):0),ic:'piggy-bank'});
 if(!at){parts.push({k:'ppf',name:'PPF',grp:'Retirement',val:ppfBal(),ic:'shield-check'});parts.push({k:'epf',name:'EPF',grp:'Retirement',val:epfBal(),ic:'building-2'})}
 else{const ph=ppfCalc().hist,eh=epfCalc().hist,fy=fyOf(mkOf(at));const p=ph.find(h=>h.fy==fy),e=eh.find(h=>h.fy==fy);const fr=(mdiff(fy+'-04',mkOf(at))+1)/12;
  parts.push({k:'ppf',name:'PPF',grp:'Retirement',val:p?p.open+(p.close-p.open)*fr:0,ic:'shield-check'});parts.push({k:'epf',name:'EPF',grp:'Retirement',val:e?e.open+(e.close-e.open)*fr:0,ic:'building-2'})}
 S.stocks.filter(s=>!s.date||s.date<=d).forEach(s=>parts.push({k:'stock',id:s.id,name:s.name,grp:'Investments',val:s.qty*s.price,ic:'trending-up'}));
 S.otherAssets.filter(o=>!o.date||o.date<=d).forEach(o=>parts.push({k:'oa',id:o.id,name:o.name,grp:'Other assets',val:o.val,ic:'box',inv:!!o.inv}));
 S.cards.forEach(c=>lp.push({k:'card',id:c.id,name:c.name,grp:'Credit cards',val:Math.max(0,cardOut(c.id,at)),ic:'credit-card'}));
 S.loans.forEach(l=>{const begun=l.disb||addM(mkOf(l.first),-1)+l.first.slice(7);if(d>=begun)lp.push({k:'loan',id:l.id,name:l.name,grp:'Loans',val:loanInfo(l,d).out,ic:'landmark'})});
 S.otherLiabs.forEach(o=>lp.push({k:'ol',id:o.id,name:o.name,grp:'Other debts',val:o.val,ic:'file-minus'}));
 const A=sum(parts,p=>p.val),L=sum(lp,p=>p.val);return{parts,lp,A,L,net:A-L}}

/* ---------- aggregates (cached) ---------- */
function agg(){if(CACHE)return CACHE;const by={};const keys=[];for(let k=S.start;k<=CURM;k=addM(k,1)){keys.push(k);by[k]={k,inc:0,exp:0,cats:{},meth:{},n:0,max:null,days:{}}}
 for(const t of S.txns){const k=mkOf(t.date);const b=by[k];if(!b)continue;b.n++;if(t.type=='income')b.inc+=t.amt;else if(t.type=='expense'){b.exp+=t.amt;{const mc=mainOfTx(t);b.cats[mc]=(b.cats[mc]||0)+t.amt};b.meth[t.method]=(b.meth[t.method]||0)+t.amt;const dd=+t.date.slice(8);b.days[dd]=(b.days[dd]||0)+t.amt;if(!b.max||t.amt>b.max.amt)b.max=t}}
 keys.forEach(k=>{const b=by[k];const cs=capSave(invSavedIn(k+'-01',k+'-31'),debtSavedIn(k+'-01',k+'-31'),b.inc,b.exp);b.inv=cs.inv;b.debt=cs.debt;b.sav=cs.sav;b.kept=cs.kept;b.rate=b.inc?b.sav/b.inc*100:0});
 CACHE={by,keys};return CACHE}
/* Two savings views. Actual savings = what you hold now (all assets, not family money or repaid loans). Overall progress = actual savings + family savings + loan principal repaid (a tracking number, never part of net worth). */
function svInfo(){const N=nw(),cash=sum(N.parts.filter(p=>p.k=='acct'),p=>p.val),inv=sum(N.parts.filter(p=>p.grp=='Investments'||p.grp=='Retirement'||(p.k=='oa'&&p.inv)),p=>p.val),oth=sum(N.parts.filter(p=>p.k=='oa'&&!p.inv),p=>p.val);
 const fam=sum((S.given||[]).filter(g=>g.kind!='expense'&&g.date<=TD),g=>g.amt),debt=debtSavedIn('0000-01-01',TD),actual=N.A;return{cash,inv,oth,actual,fam,debt,progress:actual+fam+debt,net:N.net}}
function nwHist(){const c=agg();if(c.nwh)return c.nwh;c.nwh=c.keys.map(k=>{const n=k==CURM?nw():nw(dayK(k,31));return{k,v:n.net,A:n.A,L:n.L,inv:sum(n.parts.filter(p=>p.grp=='Investments'||p.grp=='Retirement'||(p.k=='oa'&&p.inv)),p=>p.val)}});return c.nwh}
function periodTx(from,to,f){return S.txns.filter(t=>t.date>=from&&t.date<=to&&(!f||f(t)))}
/* Saving = money you put aside: transfers into SIP/mutual funds, gold, FDs, PPF/EPF/NPS, stocks, plus Family 'saving' entries. Not income minus spending, never negative. */
function isSaveTx(t){return t.type=='transfer'&&/^(mf:|gold:|fd:|ppf|epf|nps|stock|etf)/.test(t.to||'')}
/* Money borrowed is not your saving: loan money received is a pool that the next investments use up first (oldest first); only the rest counts as saved from your own money. */
function ownSaves(){const ev=S.txns.filter(t=>t.type=='transfer'&&((t.acct||'').startsWith('loan:')&&!(t.to||'').startsWith('loan:')||isSaveTx(t))).sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time));let pool=0;const m=new Map();for(const t of ev){if(isSaveTx(t)){const b=Math.min(pool,t.amt);pool-=b;m.set(t,t.amt-b)}else pool+=t.amt}return m}
function invSavedIn(from,to){const own=ownSaves();return sum(S.txns.filter(t=>t.date>=from&&t.date<=to&&own.has(t)),t=>own.get(t))+sum((S.given||[]).filter(g=>g.kind!='expense'&&!g.nodate&&g.date>=from&&g.date<=to),g=>g.amt)}
/* Debt reduction saving = principal part of loan repayments (interest, fees and GST are neither spending nor saving) */
function debtSavedIn(from,to){let a=0;for(const l of S.loans||[])for(const h of loanInfo(l,to).hist)if(h.date>=from&&h.date<=to)a+=h.prin;return Math.round(a)}
/* Saved = income − spending (never below 0): money you kept in the bank counts, and so does money you put into FDs, funds, gold, loan principal or family. Those are only the places it went.
   You can't save more in a month than you earned and didn't spend. Money moved from older savings into an FD or fund is a change of form, not new saving, so it stays out of the month's "saved". */
function capSave(inv,debt,inc,exp){const cap=Math.max(0,inc-exp),i=Math.min(inv,cap),d=Math.min(debt,cap-i);return{inv:i,debt:d,sav:cap,kept:cap-i-d}}
function savedIn(from,to){return invSavedIn(from,to)+debtSavedIn(from,to)}
function sumUp(tx){const inc=sum(tx.filter(t=>t.type=='income'),t=>t.amt),exp=sum(tx.filter(t=>t.type=='expense'),t=>t.amt);const ds=tx.map(t=>t.date).sort(),cs=capSave(ds.length?invSavedIn(ds[0],ds[ds.length-1]):0,ds.length?debtSavedIn(ds[0],ds[ds.length-1]):0,inc,exp);return{inc,exp,inv:cs.inv,debt:cs.debt,kept:cs.kept,sav:cs.sav,rate:inc?cs.sav/inc*100:0}}

/* ---------- budget period & safe to spend ---------- */
function period(){const b=S.set.budDay||1;let s=dayK(CURM,b);if(TD<s)s=dayK(addM(CURM,-1),b);const e=addD(dayK(addM(mkOf(s),1),b),-1);return{s,e,days:ddiff(s,e)+1,left:ddiff(TD,e)+1}}
function upcoming(from,to){const ev=[];const within=d=>d>=from&&d<=to;
 for(let k=mkOf(from);k<=mkOf(to);k=addM(k,1)){
  S.recurring.forEach(r=>{const sm=r.startM||S.start,md=mdiff(sm,k);const ok=md>=0&&(r.freq=='Quarterly'?md%3==0:r.freq=='Yearly'?md%12==0:true);const d=dayK(k,r.day);if(ok&&within(d))ev.push({d,kind:r.type=='income'?'Income':'Bill',name:r.name,amt:r.amt,ic:(CATS[r.cat]||['repeat'])[0],cat:r.cat,paid:isRecPaid(r,k),inflow:r.type=='income',ref:r.id})});
  (S.reminders||[]).filter(x=>x.on!==false).forEach(x=>{let d=x.date;if(x.repeat=='Monthly')d=dayK(k,+x.date.slice(8));else if(x.repeat=='Yearly')d=k.slice(0,4)+x.date.slice(4);if(mkOf(d)==k&&within(d)&&d>=x.date.slice(0,x.repeat=='Once'?10:0))ev.push({d,kind:'Reminder',name:x.name,amt:x.amt||0,ic:'bell',ref:x.id})});
  S.sips.filter(s=>s.on).forEach(s=>{const d=dayK(k,s.day);if(within(d)&&d>=s.start)ev.push({d,kind:'SIP',name:'SIP · '+byId(FUNDDEF,s.fund).name,amt:s.amt,ic:'chart-line',paid:S.txns.some(t=>t.to=='mf:'+s.fund&&t.date==d),ref:s.id})});
  S.cards.forEach(c=>{const d=dayK(k,c.due);if(within(d)){const ci=cardInfo(c);const amt=d==ci.due?ci.stm:0;if(d>=TD&&amt>0)ev.push({d,kind:'Card bill',name:c.name+' bill',amt,ic:'credit-card',paid:false,ref:c.id})}});
  S.insurance.forEach(p=>{if(+k.slice(5)==p.month){const d=dayK(k,p.day);if(within(d))ev.push({d,kind:'Insurance',name:p.provider+' renewal',amt:p.premium,ic:'shield',paid:d<=TD,ref:p.id})}});
  S.fds.forEach(f=>{const d=fdMat(f);if(mkOf(d)==k&&within(d))ev.push({d,kind:'FD maturity',name:f.bank+' FD matures',amt:Math.round(fdVal(f,d)),ic:'piggy-bank',inflow:true,ref:f.id});const rd=addD(d,-7);if(f.remind&&mkOf(rd)==k&&within(rd))ev.push({d:rd,kind:'Reminder',name:f.bank+' FD matures in 7 days — renew or withdraw?',amt:0,ic:'piggy-bank',ref:f.id})});
  {const d=dayK(k,1);if(within(d))ev.push({d,kind:'Salary',name:'Salary credit',amt:lastSal(),ic:'briefcase',inflow:true,paid:S.sal.some(s=>s.m==k)||S.txns.some(t=>isSalTx(t)&&mkOf(t.date)==k)})}
  if(+k.slice(5)==3){const d=dayK(k,31);if(within(d))ev.push({d,kind:'PPF',name:'PPF deposit deadline for the year',amt:0,ic:'shield-check'})}
 }
  S.loans.forEach(l=>{const li=loanInfo(l);li.hist.filter(x=>within(x.date)&&!x.pre).forEach(x=>ev.push({d:x.date,kind:'EMI',name:l.name+' EMI',amt:x.emi,ic:'landmark',paid:true,ref:l.id}));li.proj.filter(x=>within(x.date)||(x==li.proj[0]&&x.date<from&&x.date<TD&&within(TD))).forEach(x=>ev.push({d:x.date<TD?TD:x.date,kind:'EMI',name:l.name+' EMI'+(x.date<TD?' (overdue)':''),amt:x.emi,ic:'landmark',paid:false,ref:l.id}))});
 return ev.sort((a,b)=>a.d.localeCompare(b.d))}
function isRecPaid(r,k){const k2=r.freq=='Quarterly'||r.freq=='Yearly'?k:k;return S.txns.some(t=>mkOf(t.date)==k2&&(r.key&&t.rec==r.key||t.recId==r.id||normMer(t.mer).startsWith(normMer(r.name).slice(0,6))))}
function isSalTx(t){return t.type=='income'&&(t.cat=='Salary'||!!t.sal||/\bsalary\b/i.test(t.mer||''))}
function lastSal(){const s=S.sal[S.sal.length-1];if(s)return salNet(s);const t=S.txns.find(isSalTx);return t?t.amt:0}
function safe(){const p=period();const tx=periodTx(p.s,p.e);const inc=sum(tx.filter(t=>t.type=='income'&&t.cat=='Salary'),t=>t.amt)||lastSal();
 const spent=sum(tx.filter(t=>t.type=='expense'),t=>t.amt);const today=sum(tx.filter(t=>t.type=='expense'&&t.date==TD),t=>t.amt);
 const up=upcoming(TD,p.e).filter(e=>!e.paid&&!e.inflow&&e.d>=TD&&['Bill','EMI','Insurance'].includes(e.kind));const sip=upcoming(TD,p.e).filter(e=>e.kind=='SIP'&&!e.paid);
 const commit=sum(up,e=>e.amt),sips=sum(sip,e=>e.amt),saveT=Math.round(inc*(S.set.saveRate||0)/100);
 const sipsDone=sum(tx.filter(t=>t.cat=='Investment'&&t.to&&t.to.startsWith('mf:')),t=>t.amt);
 const remaining=inc-spent-commit-sips-Math.max(0,saveT-sipsDone-sips);const daily=Math.max(0,remaining)/p.left;
 const budLeft=sum(S.budgets,b=>Math.max(0,budInfo(b).left));
 return{p,inc,spent,today,commit,sips,saveT,remaining,daily,safeToday:Math.max(0,daily-today),up,budLeft}}
function budInfo(b,pp){const p=pp||period();const spent=sum(periodTx(p.s,p.e,t=>t.type=='expense'&&mainOf(t.cat)==b.cat),t=>t.amt);let carry=0;
 if(b.cf){const ps=dayK(addM(mkOf(p.s),-1),S.set.budDay||1),pe=addD(p.s,-1);carry=Math.max(0,b.limit-sum(periodTx(ps,pe,t=>t.type=='expense'&&t.cat==b.cat),t=>t.amt))}
 const lim=b.limit+carry,pct=lim?spent/lim*100:0;return{spent,carry,lim,left:lim-spent,pct,lvl:pct>100?3:pct>=90?2:pct>=75?1:0}}

/* ---------- health score ---------- */
function health(atK){const c=agg();const k=atK||CURM;const ks=c.keys.filter(x=>x<=k&&x<CURM||x==k&&atK).slice(-12);const last12=c.keys.filter(x=>x<k).slice(-12);const L=last12.map(x=>c.by[x]);
 const inc=sum(L,b=>b.inc),exp=sum(L,b=>b.exp),sr=inc?(inc-exp)/inc*100:0;const avgExp=exp/(L.length||1);
 const liquid=sum(S.accounts,a=>acctBal(a.id,atK?dayK(k,31):undefined))+(atK?0:fdAll().val);const ef=avgExp?liquid/avgExp:0;
 const emi=sum(S.loans,l=>{const li=loanInfo(l,atK?dayK(k,28):TD);return li.out>0?l.emi:0}),netInc=inc/(L.length||1);const dti=netInc?emi/netInc*100:0;
 const pp=period();const bi=S.budgets.map(b=>budInfo(b));const within=bi.filter(b=>b.pct<=100).length;
 const savs=L.map(b=>b.sav).sort((a,b)=>a-b),med=savs[Math.floor(savs.length/2)]||0,mad=[...savs.map(s=>Math.abs(s-med))].sort((a,b)=>a-b)[Math.floor(savs.length/2)]||0,cv=med>0?mad/med:2;
 const N=nw();const inv=N.parts.filter(p=>p.grp!='Bank accounts'&&p.grp!='Cash'&&p.val>0);const tot=sum(inv,p=>p.val)||1,mx=inv.length?Math.max(...inv.map(p=>p.val))/tot:1;
 const gl=S.goals.map(goalInfo);const gp=gl.length?sum(gl,g=>Math.min(1,g.onTrack))/gl.length:0;
 const comp=[
  {k:'Savings rate',w:20,s:clamp(sr/30*100,0,100),v:P(sr,0),why:'Last 12 months: (income − expenses) ÷ income. 30% or more scores full marks.'},
  {k:'Emergency fund',w:20,s:clamp(ef/6*100,0,100),v:ef.toFixed(1)+' months',why:'Bank balances plus FDs ÷ average monthly expenses. Six months scores full marks.'},
  {k:'Debt-to-income',w:15,s:clamp(100-(dti-10)/(40)*100,0,100),v:P(dti,0)+' of income',why:'Monthly EMIs ÷ average monthly income. Under 10% scores full marks, 50% or more scores zero.'},
  {k:'Budget adherence',w:15,s:bi.length?within/bi.length*100:100,v:within+' of '+bi.length+' within limit',why:'Share of category budgets that are not over their limit this period.'},
  {k:'Cash flow stability',w:10,s:clamp(100-cv*100,0,100),v:'Typical swing '+Math.round(cv*100)+'%',why:'How much monthly savings swing around their typical (median) value. One-off months like a bonus count less. Steadier savings score higher.'},
  {k:'Diversification',w:10,s:clamp((inv.length/5)*60+(1-mx)*40/0.7,0,100),v:inv.length+' asset classes, largest '+Math.round(mx*100)+'%',why:'More asset classes and no single one above ~30% score higher.'},
  {k:'Goal progress',w:10,s:gp*100,v:Math.round(gp*100)+'% on track',why:'Current amount compared with where each goal should be by today, on a straight line from its start.'}];
 const score=Math.round(sum(comp,x=>x.s*x.w)/100);return{score,comp,sr,ef,dti,avgExp}}
function goalInfo(g){let cur=0;if(g.link=='mf')cur=mfAll().val;else if(g.link&&g.link.startsWith('acct:'))cur=acctBal(g.link.slice(5));cur+=sum(g.contribs,c=>c.amt);
 const left=Math.max(0,g.target-cur),mo=Math.max(1,mdiff(CURM,mkOf(g.date))),need=left/mo;const st=g.created||(g.contribs[0]?g.contribs[0].d:addM(CURM,-12)+'-01');const span=Math.max(1,ddiff(st,g.date)),el=clamp(ddiff(st,TD)/span,0.05,1);
 const rate=g.monthly||sum(g.contribs.filter(c=>ddiff(c.d,TD)<=183),c=>c.amt)/6;const estM=left<=0?0:rate>0?Math.ceil(left/rate):null;return{...g,cur,left,mo,need,rate,estM,est:estM==null?null:addM(CURM,estM),pct:g.target?Math.min(100,cur/g.target*100):0,onTrack:g.target?(cur/g.target)/el:0}}

/* ---------- rules / categorisation ---------- */
const KW={brother:'Family',sister:'Family',parents:'Family',father:'Family',mother:'Family',ammi:'Family',papa:'Family',grocer:'Groceries','vishal mart':'Groceries','reliance fresh':'Groceries','more supermarket':'Groceries',supermarket:'Groceries','mutual fund':'Financial',zerodha:'Financial',groww:'Financial','sip installment':'Financial',swiggy:'Food',zomato:'Food',coffee:'Food',cafe:'Food',chaayos:'Food',bigbasket:'Groceries',blinkit:'Groceries',zepto:'Groceries',dmart:'Groceries',instamart:'Groceries',uber:'Transportation',ola:'Transportation',rapido:'Transportation','namma metro':'Transportation','auto rickshaw':'Transportation',irctc:'Travel',indigo:'Travel',makemytrip:'Travel','indian oil':'Fuel',petrol:'Fuel',hpcl:'Fuel',shell:'Fuel',amazon:'Shopping',flipkart:'Shopping',myntra:'Shopping',decathlon:'Shopping',netflix:'Subscriptions',spotify:'Subscriptions',youtube:'Subscriptions',bescom:'Utilities',electricity:'Utilities',airtel:'Utilities',jio:'Utilities',fibernet:'Internet',apollo:'Healthcare',pharmacy:'Healthcare',pvr:'Entertainment',bookmyshow:'Entertainment',rent:'Rent',salary:'Salary',interest:'Interest',refund:'Refunds',cashback:'Cashback',atm:'Transfer',emi:'EMI',insurance:'Insurance',premium:'Insurance','cult.fit':'Personal care',salon:'Personal care',udemy:'Education',coursera:'Education',ikea:'Household',pepperfry:'Household'};
function autoSub(mer,cat){const m=String(mer||'').toLowerCase();const map=[[/swiggy|zomato|domino/,'Food delivery'],[/coffee|chai|tea stall|chaayos/,'Coffee and snacks'],[/meghana|restaurant|dining/,'Dining out'],[/bigbasket|dmart/,'Supermarket'],[/blinkit|zepto|instamart/,'Quick commerce'],[/vegetable/,'Vegetables'],[/uber|ola\b|rapido/,'Cab'],[/auto rickshaw/,'Auto'],[/metro/,'Metro'],[/parking/,'Parking'],[/indian oil|hp petrol|shell|petrol/,'Petrol'],[/myntra/,'Clothing'],[/croma/,'Electronics'],[/decathlon/,'Sports'],[/amazon|flipkart/,'Online'],[/bescom|electric/,'Electricity'],[/airtel|jio/,'Mobile recharge'],[/fibernet|broadband/,'Broadband'],[/apollo|pharmacy/,'Pharmacy'],[/practo|doctor/,'Doctor'],[/pvr|bookmyshow/,'Movies'],[/irctc/,'Trains'],[/indigo/,'Flights'],[/makemytrip/,'Hotels'],[/netflix|youtube|prime/,'Streaming'],[/spotify/,'Music'],[/star health/,'Health'],[/life/,'Life'],[/lombard|car insurance/,'Vehicle'],[/rent/,'House rent'],[/car loan/,'Car loan'],[/personal loan/,'Personal loan'],[/sip/,'SIP'],[/lump sum/,'Lump sum'],[/gold|tanishq/,'Gold'],[/fixed deposit/,'Fixed deposit'],[/ppf/,'PPF'],[/udemy|coursera/,'Online courses'],[/ammi|parents|family support/,'Parents'],[/ikea|pepperfry/,'Furniture'],[/urban company cleaning|renovation/,'Repairs'],[/cult/,'Gym'],[/salon|urban company/,'Salon'],[/tips/,'Tips'],[/salary/,'Monthly salary'],[/bonus/,'Annual bonus'],[/savings interest/,'Savings']];
 for(const[re,sub]of map)if(re.test(m)&&(!SUBS[cat]||SUBS[cat].includes(sub)))return sub;return''}
/* ---- Validation (shared by forms, import and restore) ---- */
const MAXAMT=1e10;
function defAcct(){const A=S.accounts||[];const pick=A.find(a=>a.id===S.set.defAcct);if(pick)return pick.id;return(A.find(a=>a.kind!='Cash'&&/\bsbi\b|state bank/i.test((a.name||'')+' '+(a.provider||'')))||A.find(a=>/salary/i.test(a.type||'')&&a.kind!='Cash')||A.find(a=>a.kind!='Cash')||A[0]||{id:'cash'}).id}
function validDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return false;const x=new Date(d+'T00:00:00Z');return !isNaN(x)&&x.toISOString().slice(0,10)==d&&+d.slice(0,4)>=1990&&+d.slice(0,4)<=2100}
function decOK(v,n=2){const m=String(v).trim().match(/^\d+(\.(\d+))?$/);return !!m&&(!m[2]||m[2].length<=n)}
function amtErr(v,label='Amount',o={}){const s=String(v).trim();if(s==='')return 'Enter '+label.toLowerCase()+'.';if(/^-/.test(s))return label+' can’t be negative.';if(!/^\d+(\.\d*)?$/.test(s))return label+' has invalid characters.';if(!decOK(s,o.dec??2))return label+' can have at most '+(o.dec??2)+' decimal places.';const n=+s;if(!isFinite(n))return label+' is not a valid number.';if(!o.zero&&n<=0)return label+' must be greater than zero.';if(n>(o.max||MAXAMT))return label+' looks too large.';return ''}
const TXTYPES=['expense','income','transfer'];
function txErr(t){if(!t||typeof t!='object')return 'not a record';if(!TXTYPES.includes(t.type))return 'invalid type';if(!(typeof t.amt=='number'&&isFinite(t.amt)&&t.amt>0&&t.amt<=MAXAMT))return 'amount must be above zero';if(!validDate(t.date))return 'invalid date';if(!String(t.mer||'').trim())return 'missing title';return ''}
/* ---- One duplicate detector for manual entries AND imports (same ledger, same rules) ----
   exact  = same reference/UTR; likely = same account, date, amount and similar caption;
   possible = same amount/type within 2 days and (same account or similar caption). Never auto-deletes. */
const DUPSTOP=/^(upi|paid|to|from|the|and|for|payment|transfer|neft|imps|ref|txn|via|bank|ltd|pvt)$/;
function dupTok(s){return new Set(String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2&&!DUPSTOP.test(w)&&!/^\d{6,}$/.test(w)))}
function capSim(a,b){const x=dupTok(a),y=dupTok(b);if(!x.size||!y.size)return normMer(a)&&normMer(a)==normMer(b)?1:0;let c=0;x.forEach(w=>{if(y.has(w))c++});return c/Math.min(x.size,y.size)}
function findDup(c,ignoreId){let best=null;const rk={exact:3,likely:2,possible:1};
 for(const t of S.txns){if(ignoreId&&t.id===ignoreId)continue;
  if(c.ref&&t.ref&&String(c.ref)===String(t.ref))return{lvl:'exact',tx:t};
  if(t.amt!==c.amt||t.type!==c.type)continue;const dd=Math.abs(ddiff(t.date,c.date));if(dd>2)continue;
  const sameAcct=t.acct==c.acct&&(t.to||'')==(c.to||''),sim=capSim(t.mer,c.mer);let lvl=null;
  if(dd==0&&sameAcct&&sim>=.5)lvl='likely';else if(sameAcct||sim>=.5)lvl='possible';
  if(lvl&&(!best||rk[lvl]>rk[best.lvl]))best={lvl,tx:t}}
 return best}
function sortTx(S){if(Array.isArray(S.txns))S.txns.sort((a,b)=>(b.date+(b.time||'00:00')).localeCompare(a.date+(a.time||'00:00')));return S}
function migrate(S){sortTx(S);if(!S.migSeed&&!DEMO_URL){S.migSeed=1;cleanSeed(S)}if(!S.mig10&&S.set&&S.set.dash){S.mig10=1;const keep=['spent','nw','top','recent'],all=[...new Set([...keep,...S.set.dash.order.filter(k=>k!='sv')])];S.set.dash.order=all;S.set.dash.off=all.filter(k=>!keep.includes(k))}if(!S.mig9&&S.set&&S.set.dash){S.mig9=1;S.set.dash.order=S.set.dash.order.filter(k=>k!='sv')}if(!S.mig8){S.mig8=1;(S.txns||[]).forEach(t=>{if(t.cat=='EMI'&&t.type=='expense'){const l=(S.loans||[]).find(x=>x.id==t.loan);if(l){t.type='transfer';t.to='loan:'+l.id}else{t.tags=t.tags||[];if(!t.tags.includes('Needs review'))t.tags.push('Needs review')}}})}if(S.set&&S.set.dash&&!S.mig7){S.mig7=1;S.set.dash.off=S.set.dash.off||[];['safe','insights','health','upcoming'].forEach(k=>{if(!S.set.dash.off.includes(k))S.set.dash.off.push(k)})}if(S.mig>=2){if(!S.mig6){S.mig6=1;mergeBudgets(S)}if(!S.mig3){S.set.view='phone';S.mig3=1}if(!S.mig5){S.mig5=1;if(!S.set.pinSet)S.set.lock=false}if(!S.mig4){S.mig4=1;if(S.set.pin&&S.set.pin!='1234'&&!S.set.pinH){S.set.pinSet=true;S.set.pinLen=String(S.set.pin).length}}return S}S.mig3=1;S.set.view='phone';
 const TRN=/uber|\bola\b|rapido|namma metro|auto rickshaw|parking/i;
 const mc=(c,m)=>c=='Electricity'?['Utilities','Electricity']:c=='Mobile recharge'?['Utilities','Mobile recharge']:c=='Gym'?['Personal care','Gym']:(c=='Travel'||c=='Miscellaneous')&&TRN.test(m||'')?['Transportation','']:/sent to ammi|family support/i.test(m||'')?['Family','Parents']:[c,''];
 S.txns.forEach(t=>{const[c,sb]=mc(t.cat,t.mer);t.cat=c;t.sub=t.sub||sb||autoSub(t.mer,c)});
 (S.rules||[]).forEach(r=>{r.cat=mc(r.cat,r.val)[0];r.op=r.op||'contains'});if(!S.rules.some(r=>/uber/i.test(r.val)))S.rules.push({id:'u-ub',field:'merchant',op:'contains',val:'Uber',cat:'Transportation',tag:'',on:true});
 S.rules.forEach(r=>{if(/uber/i.test(r.val))r.cat='Transportation'});
 (S.recurring||[]).forEach(r=>{const[c,sb]=mc(r.cat,r.name);r.cat=c;r.sub=r.sub||sb||autoSub(r.name,c);r.freq=r.freq||'Monthly';r.type=r.type||'expense';r.startM=r.startM||S.start});
 (S.budgets||[]).forEach(b=>{b.cat=mc(b.cat,'')[0]});
 S.accounts.forEach(a=>{a.type=a.type||(a.id=='hdfc'?'Salary account':a.kind=='Cash'?'Cash wallet':'Savings account');a.provider=a.provider||(a.kind=='Cash'?'':a.name)});
 S.cards.forEach(c=>{c.bill=c.bill||1});S.loans.forEach(l=>{if(!l.disb)l.disb=l.id=='car'?'2024-06-20':l.id=='pl'?'2026-01-07':addM(mkOf(l.first),-1)+l.first.slice(7)});
 if(DEMO_URL&&!S.empty){if(!S.stocks||!S.stocks.length)S.stocks=[{id:'k1',type:'Stock',name:'HDFC Bank Ltd',qty:20,avg:1510,price:1795,date:'2022-11-02'},{id:'k2',type:'Stock',name:'Infosys',qty:15,avg:1420,price:1580,date:'2023-03-10'},{id:'k3',type:'Stock',name:'Tata Motors',qty:25,avg:610,price:702,date:'2024-01-15'},{id:'k4',type:'ETF',name:'Nippon India Nifty BeES',qty:120,avg:212,price:279,date:'2023-08-01'}];S.stockAt=S.stockAt||TD+' 09:15';
  if(!S.otherAssets.some(o=>o.type=='NPS'))S.otherAssets.push({id:'nps',type:'NPS',name:'NPS Tier I',val:186400,cost:150000,inv:true,date:'2023-04-01'});
  const gm={o1:10000,o2:15000,o3:20000};S.goals.forEach(g=>{if(g.monthly==null)g.monthly=gm[g.id]||0});
  S.reminders=S.reminders||[{id:'x1',name:'Car PUC renewal',amt:150,date:addD(TD,18),repeat:'Yearly',on:true},{id:'x2',name:'Review monthly budget',amt:0,date:dayK(addM(CURM,1),1),repeat:'Monthly',on:true}]}
 S.reminders=S.reminders||[];S.fds.forEach(f=>{if(f.remind==null)f.remind=true});
 S.set.pin=S.set.pin||'1234';S.set.dash={order:['spent','nw','top','recent','month','safe','kpi','ive','savings','cats','alloc','goals','upcoming','recent','insights','health'],off:['month','safe','kpi','ive','savings','cats','alloc','goals','upcoming','insights','health']};S.mig7=1;S.mig9=1;S.mig10=1;
 S.mig4=1;S.mig5=1;S.mig6=1;S.mig=2;mergeBudgets(S);return S}
/* budgets are per main category; fold old fine-category budgets (e.g. Food + Groceries) into one */
function mergeBudgets(S){if(!Array.isArray(S.budgets))return;const o={};S.budgets.forEach(b=>{const m=mainOf(b.cat);if(o[m]){o[m].limit+=b.limit;o[m].cf=o[m].cf||b.cf}else o[m]={...b,cat:m}});S.budgets=Object.values(o)}

function suggestCat(mer,type){const m=String(mer||'').toLowerCase();{const lk=S.learn&&S.learn[normMer(mer)];if(lk&&(type=='income'?mainOf(lk.cat)=='Income':mainOf(lk.cat)!='Income'&&mainOf(lk.cat)!='Transfers'))return{cat:lk.cat,sub:'',by:'Your earlier correction'}}for(const r of S.rules)if(r.on&&ruleMatch(r,{mer,note:''}))return{cat:r.cat,sub:autoSub(mer,r.cat),by:'Rule: “'+r.val+'”',tag:r.tag};for(const k in KW)if(m.includes(k))return{cat:KW[k],sub:autoSub(mer,KW[k]),by:'Merchant match'};
 const prev=S.txns.find(t=>normMer(t.mer)==normMer(mer));if(prev)return{cat:prev.cat,sub:prev.sub||'',by:'Same as last time'};return{cat:type=='income'?'Other income':'Miscellaneous',by:'Needs review',review:true}}
function parseSMS(text){const s=text.replace(/\s+/g,' ');const am=s.match(/(?:Rs\.?|INR)\s?([\d,]+(?:\.\d+)?)/i)||s.match(/debited by\s?([\d,]+(?:\.\d+)?)/i);const amt=am?Math.round(parseFloat(am[1].replace(/,/g,''))):0;
 const type=/credited|received/i.test(s)?'income':'expense';const ref=(s.match(/(?:Ref(?:no)?|UPI Ref:?|UPI)\s?:?\s?(\d{12})/i)||[])[1]||'';
 let mer=(s.match(/ To ([A-Za-z0-9 &.'-]+?) On /i)||s.match(/trf to ([A-Za-z0-9 &.]+?) Ref/i)||s.match(/ on ([A-Z0-9 &.]+?)\. Avl/)||s.match(/Paid Rs\.?[\d,.]+ to (.+?) from/i)||s.match(/from VPA (\S+)/i)||[])[1]||'Unknown';
 mer=mer.trim().replace(/\b\w+/g,w=>w.length>3&&w==w.toUpperCase()?w[0]+w.slice(1).toLowerCase():w);
 const l4=(s.match(/(?:A\/c|A\/C|Card)\s?\*?X*(\d{4})/i)||[])[1];let acct=S.accounts.find(a=>a.last==l4)?.id||S.cards.find(c=>c.last==l4)?.id||'hdfc';
 const method=/card/i.test(s)&&S.cards.some(c=>c.id==acct)?'Credit card':/paytm/i.test(s)?'Paytm':/UPI|VPA/i.test(s)?'UPI':'Other';
 let date=TD;const d1=s.match(/(\d{2})[\/-](\d{2})[\/-](\d{2})\b/),d2=s.match(/(\d{2})([A-Za-z]{3})(\d{2})\b/),d3=s.match(/(\d{2})-([A-Za-z]{3})-(\d{2})/);
 if(d3)date='20'+d3[3]+'-'+pad(MN.indexOf(d3[2][0].toUpperCase()+d3[2].slice(1).toLowerCase())+1)+'-'+d3[1];else if(d1)date='20'+d1[3]+'-'+d1[2]+'-'+d1[1];else if(d2)date='20'+d2[3]+'-'+pad(MN.indexOf(d2[2][0].toUpperCase()+d2[2].slice(1).toLowerCase())+1)+'-'+d2[1];
 const sg=suggestCat(mer,type);return{amt,type,ref,mer,acct,method,date,cat:sg.cat,by:sg.by,ok:amt>0}}
function existsFp(fp){return S.txns.some(t=>t.fp==fp)}

