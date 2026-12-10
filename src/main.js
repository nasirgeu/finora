function init(){S=load();const fresh=!S;if(!S)S=gen();S=migrate(S);applyTax();buildNav();shell();applyTheme();save();render('');
 if(!S.set.onboarded)onboard();else if(ensurePass());else if(S.set.lock)lockNow();else setTimeout(()=>{bioAsk()||backupNudge()},1200);
 window.FIN={MISS,S:()=>S,go,goTab,SC,A,rr,tab};}
init();
