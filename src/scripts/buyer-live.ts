import { buyerApi, watchStock, type CartItem, type LiveOrder } from '../api/buyer';
import { errorMessage } from '../api/client';
import { showError } from './request';
import type { BackendListing } from '../api/partner-data';
import { requireRole } from './account-ui';
import { peso } from '../data/types';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = ''): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls)
        node.className = cls;
    return node;
};
const link = (label: string, href: string) => { const a = el('a', label, 'btn'); a.href = href; return a; };
const btn = (label: string, action: () => void | Promise<void>, primary = false) => {
    const button = el('button', label, `btn${primary ? ' btn-primary' : ''}`);
    button.type = 'button';
    button.onclick = async () => { button.disabled = true; try {
        await action();
    }
    catch (e) {
        showError(errorMessage(e));
    }
    finally {
        button.disabled = false;
    } };
    return button;
};
const money = (value: string | number | null | undefined) => peso(Number(value ?? 0));
const date = (value: string) => new Date(value).toLocaleString('en-PH');
const detailHref = (id: string) => `/buyer/detail?id=${encodeURIComponent(id)}`;
function photo(item: BackendListing) { const image = el('img'); image.alt = item.name; image.loading = 'lazy'; image.src = item.imageUrl && /^https?:\/\//i.test(item.imageUrl) ? item.imageUrl : `/photos/480/${/^[a-z-]+$/.test(item.art ?? '') ? item.art : 'mystery'}.jpg`; return image; }
function card(item: BackendListing) {
    const node = el('article', '', 'panel live-card');
    node.dataset.stockId = item.id;
    const price = el('p', '', 'live-price');
    price.append(el('del', money(item.originalPrice)), el('span', `${money(item.discountedPrice)} · ${Math.round(100 * (1 - Number(item.discountedPrice) / Math.max(Number(item.originalPrice), 0.01)))}% off`));
    node.append(photo(item), el('h2', item.name), el('p', item.shopName, 'muted'), price, el('p', `${item.quantity} in stock`, 'small'), el('p', `Expires ${date(item.expiresAt)}`, 'small'), el('p', item.pickupLocation, 'small'), el('p', `${item.allowsPickup ? 'Pickup' : ''}${item.allowsPickup && item.allowsDelivery ? ' / ' : ''}${item.allowsDelivery ? `Delivery (${money(item.deliveryFee)})` : ''}`, 'small'));
    node.children[4]?.setAttribute('data-stock-label', '');
    if (Number(item.originalPrice) > Number(item.discountedPrice))
        node.append(el('p', `You save ${money(Number(item.originalPrice) - Number(item.discountedPrice))} each`, 'small'));
    return node;
}
function input(type: string, name: string, value = '') { const node = el('input', '', 'input'); node.type = type; node.name = name; node.value = value; return node; }
function select(name: string, choices: [
    string,
    string
][]) { const node = el('select', '', 'input'); node.name = name; choices.forEach(([value, label]) => { const option = el('option', label); option.value = value; node.append(option); }); return node; }
function field(label: string, control: HTMLElement) { const node = el('label', label); node.append(control); return node; }
export async function initBuyer(): Promise<void> {
    const root = document.querySelector<HTMLElement>('[data-live-buyer]');
    if (!root)
        return;
    const status = root.querySelector<HTMLElement>('[data-live-status]')!;
    const content = root.querySelector<HTMLElement>('[data-live-content]')!;
    const screen = root.dataset.liveBuyer;
    const message = (text: string) => { status.textContent = text; status.hidden = !text; };
    try {
        const account = await requireRole('buyer');
        const key = (name: string) => `hapag:${account.id}:${name}`;
        const load = <T>(name: string, fallback: T): T => { try {
            return JSON.parse(localStorage.getItem(key(name)) ?? 'null') ?? fallback;
        }
        catch {
            return fallback;
        } };
        const store = (name: string, value: unknown) => localStorage.setItem(key(name), JSON.stringify(value));
        const cart = () => load<CartItem[]>('cart', []).filter(line => typeof line.listingId === 'string' && Number.isInteger(line.quantity) && line.quantity > 0);
        const add = (item: BackendListing, quantity: number) => {
            const lines = cart();
            const existing = lines.find(line => line.listingId === item.id);
            const total = (existing?.quantity ?? 0) + quantity;
            if (item.channel !== 'marketplace' || item.status !== 'active' || Date.parse(item.expiresAt) <= Date.now() || total > item.quantity || total > 100)
                throw new Error('Not enough available stock.');
            if (existing)
                existing.quantity = total;
            else {
                if (lines.length >= 20)
                    throw new Error('Cart can contain up to 20 different listings.');
                lines.push({ listingId: item.id, quantity });
            }
            store('cart', lines);
            document.dispatchEvent(new Event('hapag-cart-change'));
            message(`${item.name} added to cart.`);
        };
        if (screen === 'shop' || screen === 'wishlist' || screen === 'compare' || screen === 'detail') {
            let saved = new Set((await buyerApi.saved()).map(item => item.id));
            const grid = el('div', '', `live-grid${screen === 'compare' ? ' live-compare' : ''}`);
            const renderItem = (item: BackendListing, comparePick = false) => {
                const node = card(item);
                const actions = el('div', '', 'live-actions');
                const details = link('Details', detailHref(item.id));
                const save = btn(saved.has(item.id) ? 'Remove saved' : 'Save', async () => {
                    const next = !saved.has(item.id);
                    await buyerApi.save(item.id, next);
                    if (next)
                        saved.add(item.id);
                    else
                        saved.delete(item.id);
                    document.querySelectorAll<HTMLButtonElement>(`[data-save-id="${CSS.escape(item.id)}"]`).forEach(button => { button.textContent = next ? 'Remove saved' : 'Save'; button.setAttribute('aria-pressed', String(next)); });
                    if (screen === 'wishlist' && !next)
                        node.remove();
                });
                save.dataset.saveId = item.id;
                save.setAttribute('aria-pressed', String(saved.has(item.id)));
                const addButton = btn('Add to cart', () => add(item, 1), true);
                addButton.disabled = item.status !== 'active' || item.quantity < 1;
                addButton.dataset.addStock = '';
                actions.append(details, save, addButton);
                node.append(actions);
                if (comparePick) {
                    const box = input('checkbox', 'compare', item.id);
                    box.className = '';
                    box.addEventListener('change', () => { const picked = grid.querySelectorAll('input:checked'); if (picked.length > 3) {
                        box.checked = false;
                        message('Choose up to three listings.');
                    } });
                    node.append(field('Compare', box));
                }
                return node;
            };
            if (screen === 'shop') {
                const form = el('form', '', 'live-toolbar');
                const search = input('search', 'q');
                search.placeholder = 'Search food…';
                search.maxLength = 100;
                const recent = el('datalist');
                recent.id = 'recent-searches';
                search.setAttribute('list', recent.id);
                const updateRecent = () => recent.replaceChildren(...load<string[]>('searches', []).map(term => { const option = el('option'); option.value = term; return option; }));
                updateRecent();
                const category = select('category', [['', 'All'], ['bread', 'Bread'], ['pastries', 'Pastries'], ['savory', 'Savory'], ['cakes', 'Cakes'], ['fruit-cups', 'Fruit cups'], ['groceries', 'Groceries'], ['other', 'Other']]);
                const sort = select('sort', [['newest', 'Newest'], ['price-asc', 'Lowest price'], ['price-desc', 'Highest price'], ['discount', 'Biggest discount'], ['expiring', 'Expiring soon'], ['relevance', 'Relevance']]);
                const min = input('number', 'minPrice'); min.placeholder='₱0';
                min.min = '0';
                min.step = '0.01';
                const max = input('number', 'maxPrice'); max.placeholder='Any price';
                max.min = '0';
                max.step = '0.01';
                const discount = input('number', 'minDiscount'); discount.placeholder='0%';
                discount.min = '0';
                discount.max = '100';
                const expires = input('datetime-local', 'expiresBefore');
                const submit = el('button', 'Search', 'btn btn-primary');
                submit.type = 'submit';
                form.append(field('Search', search), recent, field('Category', category), field('Sort', sort), field('Minimum price', min), field('Maximum price', max), field('Minimum discount (%)', discount), field('Expires before', expires), submit);
                const reset=el('button','Clear filters','btn'); reset.type='button'; form.append(reset);
                const featured = el('div', '', 'live-grid');
                const recommendationSection = el('section');
                recommendationSection.hidden=true; recommendationSection.append(el('h2', 'Picked for you'), featured);
                const shelvesHeading = el('h2', 'Fresh from today’s shelves');
                content.append(form, recommendationSection, shelvesHeading, grid);
                const cartRail = document.querySelector<HTMLElement>('[data-live-cart-rail]');
                const railCount = el('p');
                const railDetails = el('div', '', 'live-actions');
                const showCart = () => { const count = cart().reduce((sum, line) => sum + line.quantity, 0); railCount.textContent = `${count} item(s) in your cart`; };
                if (cartRail) {
                    cartRail.append(railCount, link('View cart', '/buyer/cart'), el('h2', 'Selected listing'), railDetails);
                    showCart();
                    document.addEventListener('hapag-cart-change', showCart);
                }
                const showSelected = (item: BackendListing) => { const qty = input('number', 'quantity', '1'); qty.min = '1'; qty.max = String(Math.min(100, item.quantity)); qty.required = true; const addSelected = btn('Add to cart', () => { if (qty.reportValidity())
                    add(item, Number(qty.value)); }, true); addSelected.disabled = item.status !== 'active' || item.quantity < 1; railDetails.replaceChildren(el('p', item.name), el('p', item.pickupLocation), el('p', `Expires ${date(item.expiresAt)}`), el('p', money(item.discountedPrice)), field('Quantity', qty), addSelected, link('View details', detailHref(item.id))); };
                let activeSelection: BackendListing | undefined;
                let recommendations: BackendListing[] = [];
                grid.addEventListener('click', event => { const target = event.target as HTMLElement; if (target.closest('button,a,input,label'))
                    return; const id = target.closest<HTMLElement>('[data-stock-id]')?.dataset.stockId; const item = visible.find(x => x.id === id); if (item) {
                    activeSelection = item;
                    showSelected(item);
                } });
                void buyerApi.recommendations().then(items => { recommendations = items; featured.replaceChildren(...items.map(item => renderItem(item))); recommendationSection.hidden = !items.length; }).catch(() => { recommendationSection.hidden = true; });
                let sequence = 0;
                let visible: BackendListing[] = [];
                const refresh = async () => {
                    const n = ++sequence;
                    message('Loading listings…');
                    const query = new URLSearchParams();
                    new FormData(form).forEach((v, k) => { if (String(v).trim())
                        query.set(k, k === 'expiresBefore' ? new Date(String(v)).toISOString() : String(v).trim()); });
                    try {
                        const items = await buyerApi.browse(query);
                        if (n !== sequence)
                            return;
                        visible = items;
                        grid.replaceChildren(...items.map(item => renderItem(item)));
                        activeSelection = items[0];
                        if (activeSelection)
                            showSelected(activeSelection);
                        else
                            railDetails.replaceChildren(el('p', 'Select an available listing.'));
                        if (!Array.from(query.keys()).some(key => key !== 'sort')) {
                            try {
                                localStorage.setItem('hapag-public-shop', JSON.stringify({ at: Date.now(), items: items.slice(0, 100).map(({ name, shopName, discountedPrice, expiresAt }) => ({ name, shopName, discountedPrice, expiresAt })) }));
                            }
                            catch { /* storage unavailable */ }
                        }
                        message('');
                        if(!items.length) { const empty=el('div','','panel live-empty'); const filtered=Array.from(query.keys()).some(key=>key!=='sort'); empty.append(el('h2',filtered?'No matching listings':'No food available right now'),el('p',filtered?'Try a different search or clear your filters.':'New listings will appear here when local sellers add available food.','muted')); empty.append(btn(filtered?'Clear filters':'Refresh listings',()=>{if(filtered){form.reset();max.setCustomValidity('');}return refresh();})); grid.append(empty); }
                    }
                    catch (e) {
                        if (n === sequence)
                            message(errorMessage(e));
                    }
                };
                reset.onclick=()=>{form.reset();max.setCustomValidity('');void refresh();};
                form.addEventListener('input', () => max.setCustomValidity(min.value && max.value && Number(min.value) > Number(max.value) ? 'Maximum must be at least the minimum.' : ''));
                form.onsubmit = e => { e.preventDefault(); if (min.value && max.value && Number(min.value) > Number(max.value)) {
                    message('Minimum price cannot exceed maximum price.');
                    return;
                } const term = search.value.trim(); if (term) {
                    store('searches', [term, ...load<string[]>('searches', []).filter(x => x.toLowerCase() !== term.toLowerCase())].slice(0, 10));
                    updateRecent();
                } void refresh(); };
                watchStock(event => {
                    [...visible, ...recommendations].filter(item => item.id === event.listingId).forEach(item => { item.quantity = event.quantity; item.status = event.status; });
                    [grid, featured].forEach(section => {
                        const node = section.querySelector<HTMLElement>(`[data-stock-id="${CSS.escape(event.listingId)}"]`);
                        const label = node?.querySelector('[data-stock-label]');
                        if (label)
                            label.textContent = `${event.quantity} in stock`;
                        const button = node?.querySelector<HTMLButtonElement>('[data-add-stock]');
                        if (button)
                            button.disabled = event.quantity <= 0 || event.status !== 'active';
                    });
                    if (activeSelection?.id === event.listingId)
                        showSelected(activeSelection);
                });
                await refresh();
                return;
            }
            if (screen === 'wishlist') {
                const compare = btn('Compare selected', () => { const ids = Array.from(grid.querySelectorAll<HTMLInputElement>('input:checked')).map(x => x.value); if (ids.length < 2)
                    throw new Error('Choose two or three items.'); store('compare', ids); location.assign('/buyer/compare'); }, true);
                content.append(compare, grid);
                const items = await buyerApi.saved();
                grid.replaceChildren(...items.map(x => renderItem(x, true)));
                message(items.length ? '' : 'Nothing saved yet.');
                return;
            }
            if (screen === 'compare') {
                const ids = load<string[]>('compare', []).slice(0, 3);
                const items = (await buyerApi.saved()).filter(x => ids.includes(x.id));
                content.append(link('Back to wishlist', '/buyer/wishlist'), grid);
                grid.replaceChildren(...items.map(x => renderItem(x)));
                message(items.length ? '' : 'Choose listings from your wishlist first.');
                return;
            }
            const id = new URLSearchParams(location.search).get('id');
            if (!id)
                throw new Error('Choose a listing from the Shop.');
            const item = await buyerApi.listing(id);
            const node = renderItem(item);
            const quantity = input('number', 'quantity', '1');
            quantity.min = '1';
            quantity.max = String(Math.min(100, item.quantity));
            quantity.required = true;
            const buy = btn('Add selected quantity', () => { if (!quantity.reportValidity())
                return; add(item, Number(quantity.value)); }, true);
            buy.disabled = item.quantity < 1 || item.status !== 'active';
            node.append(el('p', item.description), field('Quantity', quantity), buy);
            content.append(link('Back to shop', '/buyer/shop'), node);
            watchStock(event => { if (event.listingId !== item.id)
                return; item.quantity = event.quantity; item.status = event.status; quantity.max = String(Math.min(100, event.quantity)); buy.disabled = event.quantity < 1 || event.status !== 'active'; const label = node.querySelector('[data-stock-label]'); if (label)
                label.textContent = `${event.quantity} in stock`; const button = node.querySelector<HTMLButtonElement>('[data-add-stock]'); if (button)
                button.disabled = buy.disabled; });
            const reviews = await buyerApi.reviews(id);
            content.append(el('h2', `Reviews · ${reviews.sellerAverage ?? 'Not rated'} (${reviews.sellerReviewCount})`));
            reviews.items.forEach(review => content.append(el('p', `${review.author} · ${review.rating}/5 — ${review.comment ?? ''}`, 'panel live-card')));
            message('');
            return;
        }
        if (screen === 'cart' || screen === 'checkout') {
            const lines = cart();
            if (!lines.length) {
                message('Your cart is empty.');
                content.append(link('Browse shop', '/buyer/shop'));
                return;
            }
            const results = await Promise.allSettled(lines.map(line => buyerApi.listing(line.listingId)));
            const items = lines.map((line, i) => ({ line, item: results[i]?.status === 'fulfilled' ? results[i].value : undefined }));
            if (screen === 'cart') {
                const total = el('h2');
                const savings = el('p');
                const refresh = () => { const qty = (id: string) => cart().find(y => y.listingId === id)?.quantity ?? 0; total.textContent = `Subtotal: ${money(items.reduce((sum, x) => sum + Number(x.item?.discountedPrice ?? 0) * qty(x.line.listingId), 0))}`; savings.textContent = `You save ${money(items.reduce((sum, x) => sum + (Number(x.item?.originalPrice ?? 0) - Number(x.item?.discountedPrice ?? 0)) * qty(x.line.listingId), 0))}. Delivery fees are calculated at checkout.`; };
                items.forEach(({ line, item }) => { const row = el('article', '', 'panel live-card'); row.append(el('h2', item?.name ?? 'Unavailable listing')); if (item) {
                    const qty = input('number', 'quantity', String(line.quantity));
                    qty.min = '1';
                    qty.max = String(Math.min(100, item.quantity));
                    qty.required = true;
                    qty.onchange = () => { if (!qty.reportValidity())
                        return; store('cart', cart().map(x => x.listingId === line.listingId ? { ...x, quantity: Number(qty.value) } : x)); refresh(); };
                    row.append(el('p', `${money(item.discountedPrice)} each · ${item.quantity} left`), el('p', item.allowsDelivery ? `Delivery available · ${money(item.deliveryFee)} per order` : 'Pickup only', 'small'), field('Quantity', qty));
                } row.append(btn('Remove', () => { store('cart', cart().filter(x => x.listingId !== line.listingId)); row.remove(); refresh(); })); content.append(row); });
                content.append(total, savings, link('Continue to checkout', '/buyer/checkout'));
                refresh();
                message('');
                return;
            }
            if (items.some(({ line, item }) => !item || item.status !== 'active' || Date.parse(item.expiresAt) <= Date.now() || line.quantity > item.quantity)) {
                message('Some items are no longer available at the selected quantity. Update your cart.');
                content.append(link('Back to cart', '/buyer/cart'));
                return;
            }
            const pickup = items.every(x => x.item?.allowsPickup);
            const delivery = items.every(x => x.item?.allowsDelivery);
            if (!pickup && !delivery) {
                message('These items have no common fulfillment option. Separate your cart into different orders.');
                content.append(link('Back to cart', '/buyer/cart'));
                return;
            }
            const form = el('form', '', 'panel live-card live-form');
            const fulfillment = select('fulfillment', [...(pickup ? [['pickup', 'Pickup'] as [
                        string,
                        string
                    ]] : []), ...(delivery ? [['delivery', 'Delivery'] as [
                        string,
                        string
                    ]] : [])]);
            const address = input('text', 'address');
            address.minLength = 5;
            address.maxLength = 255;
            address.autocomplete = 'street-address';
            const addressField = field('Delivery address', address);
            const payment = select('payment', []);
            const summary = el('p');
            const total = items.reduce((sum, x) => sum + Number(x.item!.discountedPrice) * x.line.quantity, 0);
            const fee = items.reduce((sum, x) => sum + Number(x.item!.deliveryFee ?? 0), 0);
            const update = () => { const isDelivery = fulfillment.value === 'delivery'; addressField.hidden = !isDelivery; address.required = isDelivery; address.disabled = !isDelivery; payment.replaceChildren(...select('payment', [[isDelivery ? 'cash-on-delivery' : 'pay-on-pickup', isDelivery ? 'Cash on delivery' : 'Pay on pickup'], ['gcash-simulated', 'GCash (simulation)'], ['card-simulated', 'Card (simulation)']]).children); summary.textContent = `Food: ${money(total)} · Delivery: ${money(isDelivery ? fee : 0)} · Total: ${money(total + (isDelivery ? fee : 0))}`; };
            fulfillment.onchange = update;
            address.addEventListener('input', () => address.setCustomValidity(fulfillment.value === 'delivery' && address.value.trim().length < 5 ? 'Enter a complete delivery address.' : ''));
            const submit = el('button', 'Place order', 'btn btn-primary');
            submit.type = 'submit';
            form.append(field('Fulfillment', fulfillment), addressField, field('Payment method', payment), summary, el('p', 'Simulated payment only. No real card or wallet details are collected.', 'hint'), submit);
            content.append(link('Back to cart', '/buyer/cart'), form);
            update();
            message('');
            form.onsubmit = async (e) => { e.preventDefault(); if (fulfillment.value === 'delivery' && address.value.trim().length < 5) {
                message('Enter a complete delivery address.');
                address.focus();
                return;
            } submit.disabled = true; try {
                await buyerApi.checkout({ items: lines, fulfillmentType: fulfillment.value === 'delivery' ? 'delivery' : 'pickup', deliveryAddress: fulfillment.value === 'delivery' ? address.value.trim() : undefined, paymentMethod: payment.value });
                try {
                    store('cart', []);
                }
                catch { /* order already placed; avoid retrying */ }
                location.assign('/buyer/pending');
            }
            catch (error) {
                message(errorMessage(error));
                submit.disabled = false;
            } };
            return;
        }
        if (screen === 'pending' || screen === 'history') {
            const terminal = (order: LiveOrder) => ['picked-up', 'delivered', 'cancelled'].includes(order.status);
            const refresh = async () => {
                const orders = (await buyerApi.orders()).filter(x => screen === 'history' ? terminal(x) : !terminal(x));
                content.replaceChildren();
                message(orders.length ? '' : 'No orders yet.');
                orders.forEach(order => {
                    const row = el('article', '', 'panel live-card');
                    row.append(el('h2', order.foodName), el('p', `${order.shopName} · ${order.quantity} item(s) · ${money(Number(order.total) + Number(order.deliveryFee ?? 0))}`), el('p', `Status: ${order.deliveryStatus ?? order.status} · Payment: ${order.paymentStatus ?? 'Not recorded'}`), el('p', order.fulfillmentType === 'delivery' ? `Delivery to ${order.deliveryAddress ?? ''}` : `Pickup at ${order.pickupLocation} · Code: ${order.pickupCode}`));
                    const actions = el('div', '', 'live-actions');
                    actions.append(btn('Receipt', async () => { const blob = await buyerApi.receipt(order.id); const url = URL.createObjectURL(blob); const a = el('a'); a.href = url; a.download = `receipt-${order.id}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000); }));
                    if (!terminal(order))
                        actions.append(btn('Cancel order', async () => { if (!confirm('Cancel this reservation?'))
                            return; await buyerApi.cancel(order.id); await refresh(); }));
                    if ((order.status === 'picked-up' || order.status === 'delivered') && load<string[]>('reviewed', []).includes(order.id)) {
                        row.append(el('p', 'Review submitted.'));
                    }
                    else if (order.status === 'picked-up' || order.status === 'delivered') {
                        const form = el('form', '', 'live-form');
                        const rating = select('rating', [['5', '5 stars'], ['4', '4 stars'], ['3', '3 stars'], ['2', '2 stars'], ['1', '1 star']]);
                        const comment = el('textarea', '', 'input');
                        comment.maxLength = 1000;
                        const submit = el('button', 'Submit review', 'btn');
                        submit.type = 'submit';
                        form.append(field('Rating', rating), field('Comment (optional)', comment), submit);
                        form.onsubmit = async (e) => { e.preventDefault(); submit.disabled = true; try {
                            await buyerApi.review(order.id, Number(rating.value), comment.value);
                            store('reviewed', [...new Set([...load<string[]>('reviewed', []), order.id])]);
                            form.replaceChildren(el('p', 'Review submitted.'));
                        }
                        catch (error) {
                            message(errorMessage(error));
                            submit.disabled = false;
                        } };
                        row.append(form);
                    }
                    row.append(actions);
                    content.append(row);
                });
            };
            await refresh();
            if (screen === 'pending') {
                window.setInterval(() => { if (document.visibilityState === 'visible')
                    void refresh().catch(e => message(errorMessage(e))); }, 30000);
            }
            return;
        }
        if (screen === 'notifications') {
            await renderNotifications(content, message);
            return;
        }
        message('');
    }
    catch (error) {
        message(errorMessage(error));
    }
}
export async function renderNotifications(content: HTMLElement, message: (text: string) => void): Promise<void> {
    const refresh = async () => { const items = await buyerApi.notifications(); const unread=items.filter(x=>!x.readAt).length; document.querySelectorAll<HTMLElement>('[data-live-unread]').forEach(node=>{node.hidden=!unread;node.textContent=String(unread);node.setAttribute('aria-label',`${unread} unread`);}); content.replaceChildren(btn('Mark all as read', async () => { await buyerApi.readAll(); await refresh(); })); message(items.length ? '' : 'No notifications yet.'); items.forEach(item => { const row = el('article', '', 'panel live-card'); row.append(el('h2', item.title), el('p', item.body), el('p', `${date(item.createdAt)} · ${item.readAt ? 'Read' : 'Unread'}`, 'muted')); if (item.link?.startsWith('/') && !item.link.startsWith('//') && !item.link.includes('\\'))
        row.append(link('View', item.link)); if (!item.readAt)
        row.append(btn('Mark read', async () => { await buyerApi.read(item.id); await refresh(); })); content.append(row); }); };
    await refresh();
}
