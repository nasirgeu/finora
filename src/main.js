async function init(){S=load();let recovered=false;if(!S){const j=await idbGet();if(j){try{const o=JSON.parse(j);if(o&&o.v==1&&Array.isArray(o.txns)){S=o;recovered=true}}catch(e){}}}try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}const fresh=!S;if(!S)S=gen();S=migrate(S);applyTax();buildNav();shell();applyTheme();save();render('');
 if(!S.set.onboarded)onboard();else if(S.set.lock&&S.set.pinSet)lockNow();else setTimeout(()=>{bioAsk()||backupNudge()},1200);
 if(recovered)setTimeout(()=>toast('Restored your data from Finora’s safety copy',null,'database-backup'),1500);
 window.FIN={MISS,buildNav,sortTx,AN:()=>AN,cfo:cfoLocal,S:()=>S,go,goTab,SC,A,rr,tab,save,defAcct,findDup,pdfToRows,mergeState,restore,suggestCat,mainOf,mainOfTx,calc:{svInfo,cardInfo,cardOut,emiOf,fdVal,amtErr,txErr,validDate,decOK,acctBal,nw,agg,budInfo,loanInfo,mfAll,fdAll,goldAll,safe,period,fpOf,goalInfo}};}
init();
