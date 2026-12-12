/**
 * Test hooks
 *
 * window.FIN is the only thing the app puts on window. The automated tests in scripts/ drive
 * the real UI through it. It exposes no new behaviour: only references to existing functions.
 */

function exposeTestHooks() {
  window.FIN = {
    isDemo,
    MISS,
    buildNav,
    sortTx,
    AN: () => AN,
    cfo: cfoLocal,
    S: () => S,
    go,
    goTab,
    SC,
    A,
    rr,
    tab,
    save,
    defAcct,
    findDup,
    pdfToRows,
    mergeState,
    restore,
    suggestCat,
    mainOf,
    mainOfTx,
    calc: {
      svInfo,
      cardInfo,
      cardOut,
      emiOf,
      fdVal,
      amtErr,
      txErr,
      validDate,
      decOK,
      acctBal,
      nw,
      agg,
      budInfo,
      loanInfo,
      mfAll,
      fdAll,
      goldAll,
      safe,
      period,
      fpOf,
      goalInfo,
    },
  };
}
