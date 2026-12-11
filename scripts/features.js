// features.js — custom funds, loan charges, match-to-real-balance. Prints ALL FEATURE CHECKS PASSED
const {chromium}=require('playwright');let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));
await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(500);
for(let i=0;i<3;i++){await p.click('#obn').catch(()=>{});await p.waitForTimeout(80)}
await p.evaluate(()=>{FIN.goTab('inv','mf',{})});await p.waitForTimeout(100);
const n0=await p.evaluate(()=>FIN.calc.mfAll().fs.length);
await p.click('[data-act=addFund]');await p.waitForTimeout(200);
await p.click('.sheet [data-ok], .sb ~ * button, .sheet button:has-text("Save")').catch(()=>{});
const bad1=await p.evaluate(()=>document.querySelector('.err')?.textContent||'');ok(/fund name/i.test(bad1),'empty fund form shows an error ('+bad1+')');
await p.fill('#cfn','Test Small Cap');await p.fill('#cfu','100');await p.fill('#cfi','10000');await p.fill('#cfv','110.5');
await p.click('.sheet button:has-text("Save")');await p.waitForTimeout(200);
const r=await p.evaluate(()=>{const m=FIN.calc.mfAll();const f=m.fs.find(x=>x.name=='Test Small Cap');return{n:m.fs.length,val:f&&Math.round(f.val),inv:f&&f.inv,nw:FIN.calc.nw().total??null}});
ok(r.n==n0+1&&r.val==11050&&r.inv==10000,'custom fund held: value 11,050 on 10,000 invested '+JSON.stringify(r));
await p.reload();await p.waitForTimeout(600);
ok(await p.evaluate(()=>FIN.calc.mfAll().fs.some(x=>x.name=='Test Small Cap')),'custom fund survives reload');
await p.evaluate(()=>{const S=FIN.S();S.accounts.push({id:'tb',name:'T Bank',kind:'Bank',type:'Savings',provider:'',sub:'',last:'',open:1000});FIN.save()});
const gap=await p.evaluate(()=>{const a=FIN.S().accounts.find(x=>x.id=='tb');FIN.A.matchBal({id:'tb'});return FIN.calc.acctBal('tb')});
await p.fill('#mbv','5000');await p.click('.sheet button:has-text("Adjust")');await p.waitForTimeout(150);
ok(await p.evaluate(()=>FIN.calc.acctBal('tb'))==5000,'match to real balance sets balance to 5,000 (was '+gap+')');
await p.evaluate(()=>{const S=FIN.S();S.loans.push({id:'lt',name:'T loan',lender:'X',type:'Personal',P:100000,rate:11,n:12,emi:9000,first:'2026-12-01',disb:'2026-11-01',acct:'tb'});FIN.save();FIN.A.loanCharge({id:'lt'})});await p.waitForTimeout(150);
await p.fill('#lca','1500');await p.click('.sheet button:has-text("Save")');await p.waitForTimeout(150);
const lc=await p.evaluate(()=>FIN.S().txns.filter(t=>/T loan/.test(t.mer)&&t.type=='expense'&&t.amt==1500&&!t.loan).length);
ok(lc==1,'loan charge saved as spending, not as an EMI');
ok(errs.length==0,'no JS errors '+errs.join('|'));
await b.close();console.log(bad?'FEATURE CHECKS FAILED':'ALL FEATURE CHECKS PASSED');process.exit(bad?1:0)})();
