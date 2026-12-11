// iphone.js — iPhone 15 Home Screen layout: onboarding fits (Continue and Skip fully visible above the bottom edge), shell fills the screen, no horizontal scroll. Prints ALL IPHONE CHECKS PASSED
const {chromium}=require('playwright');let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();
for(const [w,h,label] of [[393,852,'iPhone 15'],[375,667,'small (SE)'],[430,932,'Pro Max']]){
 for(const short of [0,59]){
  const ctx=await b.newContext({viewport:{width:w,height:h-short},screen:{width:w,height:h},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  await ctx.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true})});
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(600);
  const r=await p.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const ph=q('.phone'),sk=q('#obs'),cn=q('#obn');return{ph:ph.height,skB:sk.bottom,cnB:cn.bottom,skT:sk.top,over:document.documentElement.scrollWidth>innerWidth,sa:document.body.classList.contains('sa'),ih:innerHeight}});
  const L=label+(short?' (window short by '+short+')':'');
  ok(r.sa,L+': Home Screen mode detected');
  ok(Math.abs(r.ph-h)<=1||!short&&Math.abs(r.ph-(h))<=1,L+': app shell is '+r.ph+' tall for a '+h+' screen');
  ok(r.cnB<=r.ph&&r.skT>=0&&r.skB<=r.ph-8,L+': Continue and Skip fully visible (Skip bottom '+Math.round(r.skB)+' of '+Math.round(r.ph)+')');
  ok(!r.over,L+': no horizontal scroll');ok(!errs.length,L+': no JS errors');
  await ctx.close()}}
await b.close();console.log(bad?'IPHONE CHECKS FAILED':'ALL IPHONE CHECKS PASSED');process.exit(bad?1:0)})();
