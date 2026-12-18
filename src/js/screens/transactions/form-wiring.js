/**
 * Transaction form behaviour
 *
 * Live behaviour of the open form: type switch, category picker, title suggestions, account
 * and method rules and amount errors.
 */

/** Switching Expense / Income / Transfer reloads the categories and shows or hides "To". */
function txWireTypeSwitch(sb, state) {
    const tt = sb.querySelector('#tt');
    tt.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tv]');
        if (!b) return;
        state.type = b.dataset.tv;
        tt.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x == b));
        sb.querySelector('#fc').innerHTML = catOpts(
            state.type,
            state.type == 'income' ? 'Income' : state.type == 'transfer' ? 'Transfer' : 'Food',
        );
        sb.querySelector('#ftol').style.display = state.type == 'transfer' ? '' : 'none';
        sb.querySelector('#fal').textContent = state.type == 'transfer' ? 'From' : 'Account';
        state.catTouched = false;
    });
}

/** Picking a category marks it as chosen by hand; "New category…" opens the category sheet. */
function txWireCategory(sb, state) {
    let lastCat = sb.querySelector('#fc').value;
    sb.querySelector('#fc').addEventListener('change', (e) => {
        const el = e.target;
        if (el.value == '__new') {
            el.value = lastCat;
            newCatSheet((name) => {
                el.innerHTML = catOpts('expense', name);
                el.value = name;
                lastCat = name;
                state.catTouched = true;
                delete el.dataset.eng;
                sb.querySelector('#fsug').textContent = '';
            });
            return;
        }
        lastCat = el.value;
        state.catTouched = true;
        delete el.dataset.eng;
    });
}

/** Typing a title suggests a category until one has been picked by hand. */
function txWireTitleSuggestion(sb, state) {
    sb.querySelector('#fm').addEventListener('input', (e) => {
        if (state.catTouched || state.type == 'transfer') return;
        const s = suggestCategory(e.target.value, state.type);
        if (e.target.value.length > 2 && !s.review) {
            const sel = sb.querySelector('#fc');
            const sm = state.type == 'income' ? 'Income' : mainCategoryOf(s.cat);
            if ([...sel.options].some((o) => o.value == sm)) {
                sel.value = sm;
                sel.dataset.eng = s.cat;
                sb.querySelector('#fsug').textContent = 'Suggested ' + sm + ' · ' + s.by;
            }
        } else sb.querySelector('#fsug').textContent = '';
    });
}

/** Choosing a card or the cash account sets the matching payment method. */
function txWireAccountMethod(sb) {
    sb.querySelector('#fac').addEventListener('change', (e) => {
        const c = appState.cards.some((card) => card.id == e.target.value);
        if (c) sb.querySelector('#fme').value = 'Credit card';
        else if (e.target.value == 'cash') sb.querySelector('#fme').value = 'Cash';
    });
}

/** Typing in the amount clears any error message. */
function txWireAmountError(sb) {
    sb.querySelector('#fa').addEventListener('input', () => showFormError(sb, ''));
}
