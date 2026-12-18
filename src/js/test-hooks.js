/**
 * Test hooks
 *
 * window.FIN is the only thing the app puts on window. The automated tests in tests/ drive
 * the real UI through it. It exposes no new behaviour: only references to existing functions.
 */

function exposeTestHooks() {
    window.FIN = {
        isDemo,
        missingIcons: MISSING_ICONS,
        buildNav,
        sortTransactions,
        analytics: () => analyticsState,
        askFinora: aiAnswer,
        toast,
        readErrorLog,
        listSnapshots,
        takeStartupSnapshots,
        moveReceiptsToStorage,
        stateWithReceiptPhotos,
        state: () => appState,
        navigate,
        goToTab,
        screens,
        actions,
        rerender,
        switchTab,
        saveState,
        defaultAccountId,
        findDup,
        pdfToRows,
        mergeState,
        migrate,
        restore,
        suggestCategory,
        mainCategoryOf,
        mainCategoryOfTx,
        calc: {
            savingsInfo,
            cardInfo,
            cardOutstanding,
            computeEmi,
            fdValue,
            amountError,
            transactionError,
            isValidDate,
            hasValidDecimals,
            accountBalance,
            netWorth,
            monthlyAggregates,
            budgetInfo,
            loanInfo,
            mutualFundSummary,
            fdSummary,
            goldSummary,
            safeToSpend,
            budgetPeriod,
            fingerprintOf,
            goalInfo,
        },
    };
}
