/**
 * Transaction form behaviour
 *
 * Live behaviour of the open form: type switch, category picker, title suggestions, account
 * and method rules and amount errors.
 */

/** Switching Expense / Income / Transfer reloads the categories and shows or hides "To". */
function txWireTypeSwitch(sheetBody, state) {
    const tt = sheetBody.querySelector('#tt');
    tt.addEventListener('click', (event) => {
        const b = event.target.closest('[data-tv]');
        if (!b) return;
        state.type = b.dataset.tv;
        tt.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x == b));
        sheetBody.querySelector('#fc').innerHTML = catOpts(
            state.type,
            state.type === 'income' ? 'Income' : state.type === 'transfer' ? 'Transfer' : 'Food',
        );
        sheetBody.querySelector('#ftol').style.display = state.type === 'transfer' ? '' : 'none';
        sheetBody.querySelector('#fal').textContent =
            state.type === 'transfer' ? 'From' : 'Account';
        state.catTouched = false;
    });
}

/** Picking a category marks it as chosen by hand; "New category…" opens the category sheet. */
function txWireCategory(sheetBody, state) {
    let lastCat = sheetBody.querySelector('#fc').value;
    sheetBody.querySelector('#fc').addEventListener('change', (event) => {
        const el = event.target;
        if (el.value === '__new') {
            el.value = lastCat;
            newCatSheet((name) => {
                el.innerHTML = catOpts('expense', name);
                el.value = name;
                lastCat = name;
                state.catTouched = true;
                delete el.dataset.eng;
                sheetBody.querySelector('#fsug').textContent = '';
            });
            return;
        }
        lastCat = el.value;
        state.catTouched = true;
        delete el.dataset.eng;
    });
}

/** Typing a title suggests a category until one has been picked by hand. */
function txWireTitleSuggestion(sheetBody, state) {
    sheetBody.querySelector('#fm').addEventListener('input', (event) => {
        if (state.catTouched || state.type === 'transfer') return;
        const s = suggestCategory(event.target.value, state.type);
        if (event.target.value.length > 2 && !s.review) {
            const sel = sheetBody.querySelector('#fc');
            const sm = state.type === 'income' ? 'Income' : mainCategoryOf(s.cat);
            if ([...sel.options].some((o) => o.value == sm)) {
                sel.value = sm;
                sel.dataset.eng = s.cat;
                sheetBody.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
            }
        } else sheetBody.querySelector('#fsug').textContent = '';
    });
}

/** Choosing a card or the cash account sets the matching payment method. */
function txWireAccountMethod(sheetBody) {
    sheetBody.querySelector('#fac').addEventListener('change', (event) => {
        const c = appState.cards.some((card) => card.id == event.target.value);
        if (c) sheetBody.querySelector('#fme').value = 'Credit card';
        else if (event.target.value === 'cash') sheetBody.querySelector('#fme').value = 'Cash';
    });
}

/** Typing in the amount clears any error message. */
function txWireAmountError(sheetBody) {
    sheetBody.querySelector('#fa').addEventListener('input', () => showFormError(sheetBody, ''));
}
