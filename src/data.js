'use strict';
/* ---------- dates & helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
const NOW=new Date();
const TODAY=new Date(NOW.getFullYear(),NOW.getMonth(),NOW.getDate());
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const a=String(s).split('-').map(Number);return new Date(a[0],(a[1]||1)-1,a[2]||1)};
const mk=d=>d.getFullYear()+'-'+pad(d.getMonth()+1);
const mkOf=s=>s.slice(0,7);
const TD=ymd(TODAY),CURM=mk(TODAY);
const addM=(k,n)=>{const[y,m]=k.split('-').map(Number);return mk(new Date(y,m-1+n,1))};
const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MFULL=['January','February','March','April','May','June','July','August','September','October','November','December'];
const mlab=k=>{const[y,m]=k.split('-').map(Number);return MN[m-1]+' '+y};
const mlong=k=>{const[y,m]=k.split('-').map(Number);return MFULL[m-1]+' '+y};
const dlab=s=>{const d=pd(s);return d.getDate()+' '+MN[d.getMonth()]+' '+d.getFullYear()};
const dshort=s=>{const d=pd(s);return d.getDate()+' '+MN[d.getMonth()]};
const dimk=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()};
const dayK=(k,d)=>k+'-'+pad(Math.min(Math.max(1,d),dimk(k)));
const mdiff=(a,b)=>{const[y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);return(y2-y1)*12+m2-m1};
const fyOf=k=>{const[y,m]=k.split('-').map(Number);return m>=(S&&S.set?S.set.fyStart:4)?y:y-1};
const fyLab=y=>(S&&S.set&&S.set.fyStart==1)?'CY '+y:'FY '+y+'-'+String(y+1).slice(2);
const ddiff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const relDay=s=>{const n=ddiff(TD,s);return n==0?'Today':n==-1?'Yesterday':n==1?'Tomorrow':dshort(s)};
function rng(s){return()=>{s=(s*16807)%2147483647;return(s-1)/2147483646}}
function hash(str){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return(4294967296*(2097151&h2)+(h1>>>0)).toString(16)}
const sum=(a,f=x=>x)=>a.reduce((s,x)=>s+(+f(x)||0),0);
const uid=p=>p+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36);
const byId=(a,id)=>a.find(x=>x.id==id);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

/* ---------- reference data ---------- */
const CATS={
 Rent:['house','#6E5BD6'],Food:['utensils','#E0673A'],Groceries:['shopping-basket','#3E9B5B'],Travel:['car','#2C8FBF'],Fuel:['fuel','#C2872B'],Shopping:['shopping-bag','#D14D86'],Electricity:['zap','#D9A100'],Internet:['wifi','#3A7BD5'],'Mobile recharge':['smartphone','#5F6BD8'],Healthcare:['heart-pulse','#D9443B'],Gym:['dumbbell','#1F9A8A'],Entertainment:['clapperboard','#A25BD0'],Insurance:['shield','#4C7A9A'],EMI:['landmark','#8C6A3B'],Investment:['trending-up','#635BFF'],Education:['graduation-cap','#3B6FB6'],Household:['sofa','#8A7F6E'],'Personal care':['sparkles','#C76B9E'],Subscriptions:['repeat','#7A62C9'],Miscellaneous:['ellipsis','#8E8E93'],
 Salary:['briefcase','#178A4A'],Bonus:['gift','#178A4A'],Freelance:['laptop','#178A4A'],Interest:['percent','#178A4A'],Dividends:['coins','#178A4A'],Cashback:['badge-percent','#178A4A'],Refunds:['undo-2','#178A4A'],'Other income':['circle-plus','#178A4A'],
 Transfer:['arrow-left-right','#8E8E93'],'Card payment':['credit-card','#8E8E93'],'Loan prepayment':['hand-coins','#8E8E93'],
 'Food & Dining':['utensils','#E0673A'],Transport:['car','#2C8FBF'],Bills:['plug-zap','#D9A100'],Housing:['house','#6E5BD6'],'Family & Personal':['users','#C2872B'],Health:['heart-pulse','#D9443B'],Financial:['landmark','#8C6A3B'],Other:['ellipsis','#8E8E93'],Income:['briefcase','#178A4A'],Transfers:['arrow-left-right','#8E8E93'],Transportation:['bus','#2C8FBF'],Utilities:['plug-zap','#D9A100'],Family:['users','#C2872B'],'Variable pay':['chart-no-axes-combined','#178A4A'],'Rental income':['key-round','#178A4A']};
/* ===== ONE simple category system: 11 expense mains + Income + Transfers =====
   Transactions keep an internal engine tag in t.cat (Salary, EMI, Investment, Loan prepayment…) that calculations rely on;
   users only ever see / pick the main category (mainOfTx). The details live in the caption (t.mer). */
const MAINCATS=['Food & Dining','Shopping','Transport','Bills','Housing','Family & Personal','Health','Gym','Financial','Entertainment','Other'];
const MAINMAP={Food:'Food & Dining',Groceries:'Food & Dining',Shopping:'Shopping',Transportation:'Transport',Travel:'Transport',Fuel:'Transport',Utilities:'Bills',Electricity:'Bills',Internet:'Bills','Mobile recharge':'Bills',Subscriptions:'Bills',Insurance:'Bills',Rent:'Housing',Household:'Housing',Family:'Family & Personal','Personal care':'Family & Personal',Education:'Family & Personal',Healthcare:'Health',Gym:'Gym',Entertainment:'Entertainment',EMI:'Financial',Investment:'Financial',Miscellaneous:'Other',
 Salary:'Income',Bonus:'Income','Variable pay':'Income',Freelance:'Income',Interest:'Income',Dividends:'Income','Rental income':'Income',Cashback:'Income',Refunds:'Income','Other income':'Income',Transfer:'Transfers','Card payment':'Transfers','Loan prepayment':'Transfers'};
const CANON={Gym:'Gym','Food & Dining':'Food',Shopping:'Shopping',Transport:'Transportation',Bills:'Utilities',Housing:'Household','Family & Personal':'Family',Health:'Healthcare',Financial:'Financial',Entertainment:'Entertainment',Other:'Miscellaneous'};
const BUILTIN_MAIN=MAINCATS.slice();
/* user-made categories (S.catsX) are extra expense mains, kept before 'Other' */
let CUSTOMSET=new Set(),CATS0=null;
function syncCats(){if(!CATS0)CATS0=Object.assign({},CATS);CUSTOMSET.forEach(n=>{if(CATS0[n])CATS[n]=CATS0[n];else delete CATS[n]});CUSTOMSET=new Set();for(let i=MAINCATS.length-1;i>=0;i--)if(!BUILTIN_MAIN.includes(MAINCATS[i]))MAINCATS.splice(i,1);const l=(typeof S!=='undefined'&&S&&S.catsX)||[];l.forEach(c=>{CUSTOMSET.add(c.name);if(!MAINCATS.includes(c.name))MAINCATS.splice(Math.max(0,MAINCATS.indexOf('Other')),0,c.name);CATS[c.name]=[c.icon||'tag',c.color||'#6E5BD6']})}
function mainOf(c){return CUSTOMSET.has(c)?c:MAINMAP[c]||(MAINCATS.includes(c)||c=='Income'||c=='Transfers'?c:'Other')}
function mainOfTx(t){return t.type=='transfer'?'Transfers':t.type=='income'?'Income':mainOf(t.cat)}
/* user picked main category m for transaction-type ty; keep the engine tag when it already belongs to m */
function catFromPick(ty,m,cur){if(ty=='transfer')return m;if(ty=='income')return cur&&mainOf(cur)=='Income'?cur:'Other income';return cur&&mainOf(cur)==m?cur:(CANON[m]||(MAINCATS.includes(m)&&!BUILTIN_MAIN.includes(m)?m:'Miscellaneous'))}
const EXPCATS_FINE=['Rent','Food','Groceries','Transportation','Fuel','Shopping','Utilities','Internet','Healthcare','Entertainment','Travel','Insurance','EMI','Investment','Education','Family','Household','Personal care','Subscriptions','Miscellaneous'];
const INCCATS_FINE=['Salary','Bonus','Variable pay','Freelance','Interest','Dividends','Rental income','Cashback','Refunds','Other income'];
const EXPCATS=MAINCATS,INCCATS=['Income'];
const TRCATS=['Transfer','Card payment','Investment','Loan prepayment'];
const METHODS=['UPI','Debit card','Credit card','Cash','Bank transfer','Paytm','Other'];
const FUNDDEF=[
 {id:'ppfas',name:'Parag Parikh Flexi Cap Fund',plan:'Direct · Growth',cat:'Flexi cap',amc:'PPFAS Mutual Fund',n0:42.1,mu:.15,sd:.035,col:'#635BFF'},
 {id:'uti',name:'UTI Nifty 50 Index Fund',plan:'Direct · Growth',cat:'Large cap index',amc:'UTI Mutual Fund',n0:104.6,mu:.11,sd:.04,col:'#3A7BD5'},
 {id:'mosl',name:'Motilal Oswal Midcap Fund',plan:'Direct · Growth',cat:'Mid cap',amc:'Motilal Oswal Mutual Fund',n0:37.8,mu:.2,sd:.055,col:'#E0673A'}];
const SUBS={Rent:['House rent','Maintenance'],Food:['Food delivery','Dining out','Coffee and snacks'],Groceries:['Supermarket','Quick commerce','Vegetables'],Transportation:['Cab','Auto','Metro','Bus','Parking'],Fuel:['Petrol','Diesel','EV charging'],Shopping:['Online','Clothing','Electronics','Sports','Home'],Utilities:['Electricity','Mobile recharge','Water','Gas'],Internet:['Broadband'],Healthcare:['Pharmacy','Doctor','Tests'],Entertainment:['Movies','Events','Games'],Travel:['Flights','Trains','Hotels'],Insurance:['Health','Life','Vehicle'],EMI:['Car loan','Personal loan','Home loan'],Investment:['SIP','Lump sum','Gold','Fixed deposit','PPF'],Education:['Online courses','Books','Fees'],Family:['Parents','Gifts','Kids'],Household:['Furniture','Repairs','Services'],'Personal care':['Gym','Salon','Spa'],Subscriptions:['Streaming','Music','Software'],Miscellaneous:['Tips','Fees','Other'],Salary:['Monthly salary'],Bonus:['Annual bonus','Joining bonus'],Interest:['Savings','FD'],'Rental income':['Residential','Commercial']};
const ACCTYPES=['Salary account','Savings account','Cash wallet','Investment account','Current account'];
const GOLDTYPES=['24K gold','22K gold','18K gold','Digital gold','Jewellery'];

/* ---------- tax (rules table, versioned) ---------- */
const TAXRULES={fy:2025,ver:'FY 2025-26 (Union Budget 2025)',newStd:75000,oldStd:50000,
 newSlabs:[[400000,0],[800000,.05],[1200000,.10],[1600000,.15],[2000000,.20],[2400000,.25],[Infinity,.30]],newRebate:1200000,
 oldSlabs:[[250000,0],[500000,.05],[1000000,.20],[Infinity,.30]],oldRebate:500000,cess:.04,c80:150000,d80:25000,ltcgEx:125000,ltcg:.125,stcg:.20};
function slabTax(x,slabs){let t=0,prev=0;for(const[l,r]of slabs){if(x>prev)t+=(Math.min(x,l)-prev)*r;prev=l}return t}
function taxNew(gross){const ti=Math.max(0,gross-TAXRULES.newStd);if(ti<=TAXRULES.newRebate)return 0;return Math.round(slabTax(ti,TAXRULES.newSlabs)*(1+TAXRULES.cess))}
function taxOld(gross,ded){const ti=Math.max(0,gross-TAXRULES.oldStd-ded);if(ti<=TAXRULES.oldRebate)return 0;return Math.round(slabTax(ti,TAXRULES.oldSlabs)*(1+TAXRULES.cess))}

/* ---------- loan maths ---------- */
const emiOf=(P,rate,n)=>{const r=rate/1200;return r?Math.round(P*r*(1+r)**n/((1+r)**n-1)):Math.round(P/n)};
function sched(l){const r=l.rate/1200,e=l.emi||emiOf(l.P,l.rate,l.n);let b=l.P;const out=[];const fm=mkOf(l.first),dd=+l.first.slice(8);
 for(let i=0;i<l.n&&b>0.5;i++){const it=b*r;let pr=Math.min(b,e-it);b-=pr;out.push({i:i+1,date:dayK(addM(fm,i),dd),emi:Math.round(pr+it),int:it,prin:pr,bal:Math.max(0,b)})}return out}

/* ---------- demo data generator ---------- */
function gen(){
 const R=rng(97531),ri=(a,b)=>Math.round(a+R()*(b-a)),pick=a=>a[Math.floor(R()*a.length)];
 const refn=()=>String(Math.floor(5e11+R()*4.9e11));
 const fy0=TODAY.getMonth()>=3?TODAY.getFullYear():TODAY.getFullYear()-1;
 const START=(fy0-5)+'-04';
 const T=[];let n=0;
 const rt=()=>pad(ri(8,22))+':'+pad(ri(0,59));
 const add=(d,amt,type,cat,mer,method,acct,x={})=>{if(d>TD||amt<=0)return;T.push({id:'d'+(++n),date:d,time:x.time||rt(),amt:Math.round(amt),type,cat,mer,method,acct,to:x.to||'',note:x.note||'',tags:x.tags||[],ref:x.ref!==undefined?x.ref:((method=='UPI'||method=='Paytm')?refn():''),src:'demo',loan:x.loan||'',rec:x.rec||'',sal:x.sal||''})};
 const S={v:1,start:START,txns:[],sal:[],audit:[],files:[],dismissed:[],notifs:[],
  set:{theme:'system',fmt:'in',fyStart:4,budDay:1,lock:false,auto:1,hide:false,saveRate:20,notif:{sip:true,emi:true,bills:true,cash:true,budget:true,fd:true,card:true},onboarded:false,
   dash:{order:['nw','month','safe','ive','recent','upcoming','insights','health'],off:[]}}};
 S.accounts=[{id:'hdfc',name:'HDFC Bank',kind:'Bank',sub:'Savings ••4821 · salary account',last:'4821',target:261500},{id:'sbi',name:'SBI',kind:'Bank',sub:'Savings ••1093',last:'1093',target:86400},{id:'icici',name:'ICICI Bank',kind:'Bank',sub:'Savings ••7765 · emergency',last:'7765',target:225000},{id:'cash',name:'Cash wallet',kind:'Cash',sub:'Cash in hand',last:'',target:4800}];
 S.cards=[{id:'hdfccc',name:'HDFC Millennia',bank:'HDFC Bank',last:'5521',limit:200000,due:15,fee:1000,waive:100000,rate:.01,color:'#1b3a6b',benefits:'5% cashback on Amazon, Flipkart, Swiggy and 7 more partners; 1% on other spends; 8 lounge visits a year'},{id:'icicicc',name:'Amazon Pay ICICI',bank:'ICICI Bank',last:'0934',limit:150000,due:18,fee:0,waive:0,rate:.02,color:'#232f3e',benefits:'5% back on Amazon for Prime members, 2% on Amazon Pay partners, 1% elsewhere; no annual fee'}];
 S.loans=[{id:'car',name:'Car loan',lender:'HDFC Bank',type:'Car loan',P:700000,rate:9.2,n:60,first:'2024-07-05',acct:'hdfc',disb:'2024-06-20'},{id:'pl',name:'Personal loan',lender:'ICICI Bank',type:'Personal loan',P:200000,rate:12.5,n:24,first:'2026-02-07',acct:'hdfc',disb:'2026-01-07'}];
 S.loans.forEach(l=>l.emi=emiOf(l.P,l.rate,l.n));
 S.fds=[{id:'f1',bank:'SBI',P:150000,rate:7.1,start:'2024-03-15',months:36,comp:4,type:'Cumulative',acct:'sbi'},{id:'f2',bank:'HDFC Bank',P:100000,rate:7.25,start:'2025-01-10',months:30,comp:4,type:'Cumulative',acct:'hdfc'}];
 S.gold=[{id:'g1',type:'Jewellery',karat:22,g:20,price:96000,date:'2022-10-24',note:'Dhanteras necklace'},{id:'g2',type:'24K gold',karat:24,g:10,price:59500,date:'2023-11-10',note:'Coin, bank-sealed'},{id:'g3',type:'Digital gold',karat:24,g:5.5,price:47600,date:'2025-01-15',note:'Bought on Paytm Gold'}];
 S.goldRate={k24:12850,at:TD,src:'Sample rate (not live)'};
 S.ppf={bal0:120000,asOf:START+'-01',rate:7.1,opened:'2019-04-01',maturity:'2034-04-01',acct:'sbi',manual:null};
 S.epf={bal0:180000,asOf:START+'-01',rate:8.25,uan:'1009 •••• 4471',employer:'Northwind Technologies',manual:null};
 S.mf={nav:{},navAt:TD+' 09:02',lastCas:addM(CURM,-3)+'-12'};
 S.sips=[{id:'s1',fund:'ppfas',amt:8000,day:5,freq:'Monthly',start:START.slice(0,4)*1+1+'-04-05',acct:'hdfc',on:true},{id:'s2',fund:'uti',amt:7000,day:10,freq:'Monthly',start:'2023-01-10',acct:'hdfc',on:true}];
 S.stocks=[];S.otherAssets=[];S.otherLiabs=[];
 S.budgets=[{id:'b1',cat:'Rent',limit:22000,cf:false},{id:'b2',cat:'Food',limit:4500,cf:true},{id:'b3',cat:'Groceries',limit:9000,cf:false},{id:'b4',cat:'Shopping',limit:5000,cf:false},{id:'b5',cat:'Fuel',limit:5000,cf:false}];
 S.recurring=[{id:'r1',name:'House rent',cat:'Rent',amt:22000,day:1,method:'Bank transfer',acct:'hdfc',key:'rent'},{id:'r2',name:'Netflix',cat:'Subscriptions',amt:649,day:5,method:'Credit card',acct:'icicicc',key:'netflix'},{id:'r3',name:'ACT Fibernet',cat:'Internet',amt:1179,day:6,method:'Credit card',acct:'icicicc',key:'act'},{id:'r4',name:'Airtel Prepaid',cat:'Mobile recharge',amt:349,day:12,method:'Paytm',acct:'hdfc',key:'airtel'},{id:'r5',name:'cult.fit membership',cat:'Gym',amt:1800,day:3,method:'UPI',acct:'hdfc',key:'gym'}];
 S.rules=[['Airtel','Mobile recharge'],['Swiggy','Food'],['Zomato','Food'],['BigBasket','Groceries'],['Blinkit','Groceries'],['Uber','Travel'],['Indian Oil','Fuel'],['Netflix','Subscriptions'],['BESCOM','Electricity'],['Amazon','Shopping']].map((r,i)=>({id:'u'+i,field:'merchant',val:r[0],cat:r[1],tag:'',on:true}));
 S.insurance=[{id:'i1',type:'Health',name:'Family Health Optima',provider:'Star Health',policy:'P/171112/01/2026/004512',premium:18400,cover:1000000,renew:'',month:4,day:10,nominee:'Ayesha (spouse)',acct:'hdfc'},{id:'i2',type:'Term life',name:'Click 2 Protect',provider:'HDFC Life',policy:'TL-88231907',premium:12000,cover:10000000,month:7,day:2,nominee:'Ayesha (spouse)',acct:'hdfc'},{id:'i3',type:'Vehicle',name:'Private car package',provider:'ICICI Lombard',policy:'3001/MP/2219/04411',premium:14500,cover:620000,month:6,day:5,nominee:'—',acct:'icicicc'}];
 S.goals=[{id:'o1',name:'Emergency fund',ic:'umbrella',target:450000,date:'2027-06-30',link:'acct:icici',contribs:[]},{id:'o2',name:'House down payment',ic:'house',target:1500000,date:'2030-12-31',link:'mf',contribs:[]},{id:'o3',name:'Europe trip',ic:'plane',target:300000,date:'2027-09-30',link:'',contribs:[{d:'2026-03-01',amt:40000},{d:'2026-06-01',amt:40000},{d:'2026-09-01',amt:40000}]}];
 /* months */
 for(let k=START;k<=CURM;k=addM(k,1)){
  const m=+k.slice(5),fi=fyOf(k)-fy0+5,yrs=mdiff(START,k)/12,inf=1.06**yrs;
  const gross=Math.round(80000*1.1**fi/100)*100,basic=Math.round(gross*.4),hra=Math.round(gross*.2),other=Math.round(gross*.05),special=gross-basic-hra-other,pf=Math.round(basic*.12),tds=Math.round(taxNew(gross*12)/12);
  const sr={id:'sal'+k,m:k,basic,hra,special,other,pf,tds,pt:200,od:0,ctc:Math.round((gross+pf+basic*.0481)*12)};
  if(dayK(k,1)<=TD){S.sal.push(sr);add(dayK(k,1),gross-pf-tds-200,'income','Salary','Northwind Technologies · Salary','Bank transfer','hdfc',{ref:'',time:'09:12',sal:k})}
  if(m==3&&k>START)add(dayK(k,15),Math.round(gross*.9),'income','Bonus','Northwind Technologies · Annual bonus','Bank transfer','hdfc',{ref:''});
  const rent=k<'2023-04'?15000:k<'2025-04'?18000:22000;
  add(dayK(k,1),rent,'expense','Rent','House rent · Mr. Rao','Bank transfer','hdfc',{ref:'',time:'10:05',rec:'rent'});
  for(let i=0,c=ri(2,3);i<c;i++){const cc=R()<.35;add(dayK(k,ri(2,28)),ri(1400,4000)*inf,'expense','Groceries',pick(['BigBasket','Blinkit','DMart','Zepto']),cc?'Credit card':'UPI',cc?'hdfccc':'hdfc')}
  for(let i=0,c=ri(4,7);i<c;i++){const p=R()<.3;add(dayK(k,ri(1,28)),ri(160,900)*inf**.5,'expense','Food',pick(['Swiggy','Zomato','Chai Point','Third Wave Coffee',"Domino's",'Meghana Foods']),p?'Paytm':'UPI','hdfc')}
  const car=k>='2024-07';for(let i=0;i<2;i++)add(dayK(k,ri(3,27)),car?ri(1900,2900):ri(500,900),'expense','Fuel',pick(['Indian Oil','HP Petrol','Shell']),'Credit card','hdfccc');
  for(let i=0,c=ri(1,3);i<c;i++)add(dayK(k,ri(1,28)),ri(90,650),'expense','Travel',pick(['Uber','Ola','Rapido','Namma Metro']),'UPI','hdfc');
  if(R()<.22)add(dayK(k,ri(5,25)),ri(2500,9500),'expense','Travel',pick(['IRCTC','IndiGo','MakeMyTrip']),'Credit card','icicicc');
  add(dayK(k,8),(m>=3&&m<=6?ri(2000,2900):ri(900,1700))*inf**.4,'expense','Electricity','BESCOM','UPI','hdfc');
  add(dayK(k,6),1179,'expense','Internet','ACT Fibernet','Credit card','icicicc',{rec:'act'});
  add(dayK(k,12),k<'2024-07'?299:349,'expense','Mobile recharge','Airtel Prepaid','Paytm','hdfc',{rec:'airtel'});
  add(dayK(k,5),649,'expense','Subscriptions','Netflix','Credit card','icicicc',{rec:'netflix'});
  add(dayK(k,14),119,'expense','Subscriptions','Spotify','Credit card','icicicc');
  if(k>='2023-01')add(dayK(k,20),149,'expense','Subscriptions','YouTube Premium','Credit card','icicicc');
  if(m==8)add(dayK(k,18),1499,'expense','Subscriptions','Amazon Prime','Credit card','icicicc');
  if(k>='2022-07')add(dayK(k,3),k>='2025-01'?1800:1500,'expense','Gym','cult.fit','UPI','hdfc',{rec:'gym'});
  for(let i=0,c=ri(1,2)+(m==10||m==11?1:0);i<c;i++){const ic=R()<.7;add(dayK(k,ri(1,28)),ri(600,4200)*inf*(m==10||m==11?1.5:1),'expense','Shopping',pick(['Amazon','Myntra','Flipkart','Decathlon','Croma']),'Credit card',ic?'icicicc':'hdfccc')}
  for(let i=0,c=ri(0,2);i<c;i++)add(dayK(k,ri(1,28)),ri(300,1300),'expense','Entertainment',pick(['PVR INOX','BookMyShow']),'UPI','hdfc');
  if(R()<.3)add(dayK(k,ri(1,28)),ri(250,1800),'expense','Healthcare','Apollo Pharmacy','UPI','hdfc');
  if(R()<.1)add(dayK(k,ri(1,28)),600,'expense','Healthcare','Practo consultation','UPI','hdfc');
  if(R()<.45)add(dayK(k,ri(1,28)),ri(350,1500),'expense','Personal care',pick(['Urban Company','Naturals Salon']),'UPI','hdfc');
  if(R()<.3)add(dayK(k,ri(1,28)),ri(500,3200),'expense','Household',pick(['IKEA','Urban Company cleaning','Pepperfry']),'Debit card','hdfc');
  if(R()<.07)add(dayK(k,ri(1,28)),ri(499,3499),'expense','Education',pick(['Udemy','Coursera']),'Credit card','hdfccc');
  for(let i=0,c=ri(2,4);i<c;i++){const p=pick([['Auto rickshaw','Travel'],['Tea stall','Food'],['Parking','Miscellaneous'],['Vegetable vendor','Groceries'],['Tips','Miscellaneous']]);add(dayK(k,ri(1,28)),ri(30,400),'expense',p[1],p[0],'Cash','cash',{ref:''})}
  add(dayK(k,ri(1,9)),700,'transfer','Transfer','ATM withdrawal · HDFC','Debit card','hdfc',{to:'cash',ref:''});
  add(dayK(k,4),Math.round(10000*1.05**Math.floor(yrs)/500)*500,'expense','Miscellaneous','Sent to Ammi · family support','UPI','hdfc',{tags:['family']});
  add(dayK(k,2),5000,'transfer','Transfer','Transfer to ICICI · emergency','Bank transfer','hdfc',{to:'icici',ref:''});
  add(dayK(k,2),7500,'transfer','Transfer','Transfer to SBI','Bank transfer','hdfc',{to:'sbi',ref:''});
  if(m==4)add(dayK(k,10),Math.round(16800*1.06**Math.floor(yrs)),'expense','Insurance','Star Health premium','UPI','hdfc');
  if(m==7)add(dayK(k,2),12000,'expense','Insurance','HDFC Life premium','UPI','hdfc');
  if(m==6&&k>='2025-06')add(dayK(k,5),14500,'expense','Insurance','ICICI Lombard car insurance','Credit card','icicicc');
  if(k>=S.sips[0].start.slice(0,7))add(dayK(k,5),8000,'transfer','Investment','SIP · Parag Parikh Flexi Cap','Bank transfer','hdfc',{to:'mf:ppfas',ref:''});
  if(k>='2023-01')add(dayK(k,10),7000,'transfer','Investment','SIP · UTI Nifty 50 Index','Bank transfer','hdfc',{to:'mf:uti',ref:''});
  if(m==3&&k>START)add(dayK(k,25),50000,'transfer','Investment','PPF deposit','Bank transfer','sbi',{to:'ppf',ref:''});
  if([3,6,9,12].includes(m)){const d=dayK(k,31);add(d,ri(500,1300),'income','Interest','HDFC savings interest','Bank transfer','hdfc',{ref:''});add(d,ri(300,800),'income','Interest','SBI savings interest','Bank transfer','sbi',{ref:''});add(d,ri(1200,2400),'income','Interest','ICICI savings interest','Bank transfer','icici',{ref:''})}
  add(dayK(k,20),ri(80,350),'income','Cashback','HDFC Millennia cashback','Other','hdfccc',{ref:''});
  if(R()<.15)add(dayK(k,ri(1,28)),ri(300,2200),'income','Refunds','Amazon refund','Credit card','icicicc',{ref:''});
 }
 [['2023-06-18',25000],['2024-02-22',40000],['2025-09-12',35000]].forEach(([d,a])=>add(d,a,'income','Freelance','Freelance design project','Bank transfer','icici',{ref:''}));
 add('2023-08-14',50000,'transfer','Investment','Lump sum · Motilal Oswal Midcap','Bank transfer','icici',{to:'mf:mosl',ref:''});
 add('2024-11-20',25000,'transfer','Investment','Lump sum · Motilal Oswal Midcap','Bank transfer','icici',{to:'mf:mosl',ref:''});
 add('2022-10-24',96000,'transfer','Investment','Tanishq · gold necklace','Debit card','hdfc',{to:'gold:g1',ref:''});
 add('2023-11-10',59500,'transfer','Investment','SBI gold coin','Bank transfer','sbi',{to:'gold:g2',ref:''});
 add('2025-01-15',47600,'transfer','Investment','Paytm Gold · digital gold','Paytm','hdfc',{to:'gold:g3'});
 S.fds.forEach(f=>add(f.start,f.P,'transfer','Investment','Fixed deposit · '+f.bank,'Bank transfer',f.acct,{to:'fd:'+f.id,ref:''}));
 add('2024-06-20',200000,'transfer','Transfer','Maruti Suzuki · car down payment','Bank transfer','icici',{to:'asset:car',ref:'',note:'Vehicle is not counted in net worth'});
 add('2026-01-07',200000,'transfer','Transfer','Personal loan disbursal · ICICI','Bank transfer','loan:pl',{to:'hdfc',ref:''});
 add('2026-01-15',185000,'expense','Household','Home renovation · Livspace','Bank transfer','hdfc',{ref:'',note:'Paid using the personal loan'});
 S.loans.forEach(l=>sched(l).forEach(s=>add(s.date,s.emi,'expense','EMI',l.name+' EMI · '+l.lender,'Bank transfer',l.acct,{ref:'',loan:l.id,time:'07:30'})));
 // card bills: month k spends paid on due date of next month
 S.cards.forEach(c=>{const bym={};T.filter(t=>t.acct==c.id).forEach(t=>{const k=mkOf(t.date);bym[k]=(bym[k]||0)+(t.type=='expense'?t.amt:-t.amt)});Object.entries(bym).forEach(([k,v])=>{if(v>0)add(dayK(addM(k,1),c.due),v,'transfer','Card payment',c.name+' bill payment','Bank transfer','hdfc',{to:c.id,ref:''})})});
 T.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
 T.forEach(t=>t.fp=fpOf(t));
 S.txns=T;
 // opening balances so today's balance matches the target
 S.accounts.forEach(a=>{let f=0;T.forEach(t=>{if(t.acct==a.id)f+=t.type=='income'?t.amt:-t.amt;if(t.to==a.id)f+=t.amt});a.open=a.target-f;delete a.target});
 S.cards.forEach(c=>c.open=0);
 // NAVs
 S.navSeed=1357;
 // SMS inbox (simulated)
 const hd=T.find(t=>t.acct=='hdfc'&&t.method=='UPI'&&t.ref&&t.type=='expense');
 const y1=addD(TD,-1),y2=addD(TD,-2),f=s=>{const d=pd(s);return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+String(d.getFullYear()).slice(2)};
 const f2=s=>{const d=pd(s);return pad(d.getDate())+MN[d.getMonth()]+String(d.getFullYear()).slice(2)};
 const f3=s=>{const d=pd(s);return pad(d.getDate())+'-'+MN[d.getMonth()]+'-'+String(d.getFullYear()).slice(2)};
 S.inbox=[
  {id:'m1',from:'HDFCBK',at:TD+' 13:42',text:`Sent Rs.486.00 From HDFC Bank A/C *4821 To SWIGGY On ${f(TD)} Ref 634512987654 Not You? Call 18002586161/SMS BLOCK UPI to 7308080808`,st:'new'},
  {id:'m2',from:'SBIUPI',at:y1+' 19:05',text:`Dear UPI user A/C X1093 debited by 1240.0 on date ${f2(y1)} trf to BIGBASKET Refno 634498712345. If not u? call 1800111109. -SBI`,st:'new'},
  {id:'m3',from:'ICICIB',at:y1+' 21:17',text:`INR 2,499.00 spent using ICICI Bank Card XX0934 on ${f3(y1)} on AMAZON PAY IN. Avl Limit: INR 1,12,340.00. If not you, call 1800 2662/SMS BLOCK 0934 to 9215676766`,st:'new'},
  {id:'m4',from:'HDFCBK',at:y2+' 18:30',text:`Rs.1500.00 credited to HDFC Bank A/c XX4821 on ${f(y2).replace(/\//g,'-')} from VPA rahul.k@okaxis (UPI 634411223344)`,st:'new'},
  {id:'m5',from:'PAYTM',at:y2+' 08:10',text:`Paid Rs.120 to Third Wave Coffee from Paytm UPI. UPI Ref: 634377889911`,st:'new'}];
 if(hd)S.inbox.push({id:'m6',from:'HDFCBK',at:hd.date+' '+hd.time,text:`Sent Rs.${hd.amt}.00 From HDFC Bank A/C *4821 To ${hd.mer.toUpperCase()} On ${f(hd.date)} Ref ${hd.ref} Not You? Call 18002586161`,st:'new'});
 S.audit=[{at:TD+' 09:00',a:'Demo data created',d:T.length+' transactions across '+(mdiff(START,CURM)+1)+' months'}];
 return S;
}
function normMer(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,16)}
function fpOf(t){return t.ref?'ref:'+t.ref:'fp:'+hash([t.acct,t.date,t.amt,t.type,normMer(t.mer)].join('|'))}
