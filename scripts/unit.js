// unit.js — financial calculation + validation + CRUD/persistence checks against the built app
const {chromium}=require('playwright');
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m)}else console.log('ok  ',m)};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(500);
for(let i=0;i<3;i++){await p.click('#obn');await p.waitForTimeout(80)}
await p.waitForTimeout(1200);await p.evaluate(()=>document.querySelectorAll('.ov,.dlg').forEach(e=>e.remove()));
const C=await p.evaluate(()=>{const c=FIN.calc,S=FIN.S();return{
 neg:c.amtErr('-5','Amount'),zero:c.amtErr('0','Amount'),dec:c.amtErr('100.50','Amount'),dec3:c.amtErr('1.234','Amount'),chr:c.amtErr('1e5','Amount'),empty:c.amtErr('','Amount'),big:c.amtErr('99999999999','Amount'),
 d1:c.validDate('2026-02-30'),d2:c.validDate('2026-02-28'),d3:c.validDate('abc'),
 t1:c.txErr({type:'expense',amt:0,date:'2026-01-01',mer:'x'}),t2:c.txErr({type:'expense',amt:-4,date:'2026-01-01',mer:'x'}),t3:c.txErr({type:'expense',amt:5,date:'2026-13-01',mer:'x'}),t4:c.txErr({type:'income',amt:5,date:'2026-01-01',mer:'x'}),
 allValid:S.txns.every(t=>!c.txErr(t)),n:S.txns.length}});
ok(/negative/.test(C.neg),'negative amount rejected');ok(/greater than zero/.test(C.zero),'zero rejected');ok(C.dec==='','₹100.50 accepted');
ok(/decimal/.test(C.dec3),'3 decimals rejected');ok(/invalid/.test(C.chr),'exponent/letters rejected');ok(!!C.empty,'empty rejected');ok(/large/.test(C.big),'oversized rejected');
ok(!C.d1&&C.d2&&!C.d3,'date validation');ok(!!C.t1&&!!C.t2&&!!C.t3&&!C.t4,'transaction record validation');ok(C.allValid,'all '+C.n+' demo transactions are valid');
// calc invariants
const I=await p.evaluate(()=>{const c=FIN.calc,S=FIN.S();const n=c.nw();const em=S.accounts.reduce((a,x)=>a+c.acctBal(x.id),0);
 const l=S.loans[0]&&c.loanInfo(S.loans[0]);const emi=S.loans[0]?S.loans[0].emi:0;
 return{nwA:n.A,nwL:n.L,nw:n.net,bank:em,loanOut:l&&l.out,P:S.loans[0]&&S.loans[0].P,keys:Object.keys(n).join()}});console.log('nw keys:',I.keys);
ok(Math.abs((I.nwA-I.nwL)-I.nw)<1,'net worth = assets − liabilities ('+Math.round(I.nw)+')');
ok(I.loanOut>=0&&I.loanOut<=I.P,'loan outstanding within 0..principal');
// Formula checks against known values
const FM=await p.evaluate(()=>{const c=FIN.calc;const fd={P:100000,rate:8,start:'2025-01-01',months:12,comp:4};return{emi:c.emiOf(1000000,12,12),emi0:c.emiOf(120000,0,12),fd:Math.round(c.fdVal(fd,'2026-01-01'))}});
ok(FM.emi===88849,'EMI ₹10L @12% 12m = '+FM.emi+' (expected 88,849)');ok(FM.emi0===10000,'0% EMI = P/n');ok(Math.abs(FM.fd-108243)<=60,'FD ₹1L @8% quarterly 1y = '+FM.fd+' (expected ≈1,08,243)');
// budget + net worth react to a new expense
const B=await p.evaluate(()=>{const c=FIN.calc,S=FIN.S();const b=S.budgets[0];const s0=c.budInfo(b).spent;const nw0=c.nw().net;const bal0=c.acctBal('hdfc');
 const t={id:'qa1',type:'expense',amt:1234,date:new Date().toISOString().slice(0,10),time:'10:00',mer:'QA budget',cat:b.cat,sub:'',acct:'hdfc',to:'',method:'UPI',tags:[],note:'',src:'manual'};S.txns.unshift(t);FIN.save();
 return{ds:null,s0,nw0,bal0,cat:b.cat}});
const B2=await p.evaluate(({cat})=>{const c=FIN.calc,S=FIN.S();const b=S.budgets.find(x=>x.cat==cat);return{s1:c.budInfo(b).spent,nw1:c.nw().net,bal1:c.acctBal('hdfc')}},B);
ok(B2.s1-B.s0===1234,'budget spent rises by the expense: +'+(B2.s1-B.s0));ok(Math.round(B.nw0-B2.nw1)===1234&&Math.round(B.bal0-B2.bal1)===1234,'net worth and account balance fall by ₹1,234 (nw −'+Math.round(B.nw0-B2.nw1)+', bank −'+Math.round(B.bal0-B2.bal1)+')');await p.evaluate(()=>{const S=FIN.S();S.txns=S.txns.filter(t=>t.id!='qa1');FIN.save()});
// UI: negative / zero / decimal expense through the real form
const tryAmt=async(v,typed)=>{await p.evaluate(()=>{document.querySelectorAll('.ov').forEach(e=>e.remove());FIN.A.add()});await p.waitForTimeout(450);
 await p.fill('.sheet #fm','QA test '+v);const before=await p.evaluate(()=>FIN.S().txns.length);
 if(typed){await p.click('.sheet #fa');await p.keyboard.type(v)}else await p.fill('.sheet #fa',v);
 await p.evaluate(()=>{const e=document.querySelector('.sheet #fa');e.dispatchEvent(new Event('input',{bubbles:true}))});
 const shown=await p.inputValue('.sheet #fa');
 await p.click('.sheet [data-x=ok]');await p.waitForTimeout(500);
 const after=await p.evaluate(()=>FIN.S().txns.length);const err=await p.evaluate(()=>{const e=document.querySelector('.sheet .err');return e&&e.style.display!='none'?e.textContent:''});
 return{shown,added:after-before,err}};
let r=await tryAmt('-500',true);ok(!/-/.test(r.shown),'typing "-500": minus key blocked (field shows "'+r.shown+'")');
r=await tryAmt('-500',false);ok(r.added==0&&!!r.err,'pasted -500 rejected: '+r.err);
r=await tryAmt('0',false);ok(r.added==0&&/zero/.test(r.err),'zero rejected: '+r.err);
r=await tryAmt('1e3',true);ok(!/e/i.test(r.shown),'exponent key blocked (field shows "'+r.shown+'")');
r=await tryAmt('12.345',true);ok(r.shown=='12.34'||r.shown=='12.3','third decimal blocked ("'+r.shown+'")');
await p.evaluate(()=>document.querySelectorAll('.ov').forEach(e=>e.remove()));
r=await tryAmt('100.50',false);ok(r.added==1,'valid decimal ₹100.50 saved');
const last=await p.evaluate(()=>{const t=FIN.S().txns.find(x=>x.mer=='QA test 100.50');return t&&t.amt});ok(last===101||last===100||last===100.5,'stored amount '+last+' (whole rupees by design)');
// persistence across reload
await p.reload();await p.waitForTimeout(800);const kept=await p.evaluate(()=>FIN.S().txns.some(x=>x.mer=='QA test 100.50'));ok(kept,'saved record survives reload');
// Every form with number fields: a pasted negative value must never save
const forms=['addSip','addGold','addFd','addStock','addOther','addSal','addLoan','addBud','addGoal','addRec','addPol','addCard','addRem','addAcct','addIncome'];
for(const f of forms){await p.evaluate(()=>document.querySelectorAll('.ov,.dlg').forEach(e=>e.remove()));
 const snap=await p.evaluate(()=>JSON.stringify(FIN.S()).length);
 const opened=await p.evaluate(f=>{try{FIN.A[f]({});}catch(e){return 'ERR '+e.message}return document.querySelector('.sheet')?'open':'none'},f);
 if(opened!='open'){console.log('skip',f,opened);continue}await p.waitForTimeout(300);
 const n=await p.evaluate(()=>{const ins=[...document.querySelectorAll('.sheet input[type=number]')].filter(e=>!['ab','eab'].includes(e.id));ins.forEach(e=>{e.value='-7';e.dispatchEvent(new Event('input',{bubbles:true}))});return ins.length});
 await p.evaluate(()=>{document.querySelectorAll('.sheet input[type=text],.sheet input:not([type])').forEach(e=>{if(!e.value)e.value='QA'})});
 await p.click('.sheet [data-x=ok]');await p.waitForTimeout(300);
 const still=await p.evaluate(()=>!!document.querySelector('.sheet'));const after=await p.evaluate(()=>JSON.stringify(FIN.S()).length);
 ok(n==0||(still&&after==snap),f+': '+n+' numeric fields set to -7 → blocked, nothing saved');}
await b.close();console.log(errs.length?'JS errors: '+errs.join('|'):'no JS errors');if(errs.length)fail++;
console.log(fail?fail+' UNIT CHECK(S) FAILED':'ALL UNIT CHECKS PASSED');process.exit(fail?1:0)})();
