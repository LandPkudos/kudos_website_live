import { supabase } from './supabase-client.js';

const orderForm = document.querySelector('#order-form');
const checkout = document.querySelector('#checkout');
const summary = document.querySelector('#order-summary');
const savings = document.querySelector('#savings');
const payable = document.querySelector('#payable');
const note = document.querySelector('#price-note');
const dialog = document.querySelector('#order-dialog');
const storefront = dealerShop ? 'dealer' : 'retail';
function priceOrder(args) {
  return supabase.rpc('store_checkout',{...args,storefront});
}
const access = document.querySelector('#shop-check');
async function refreshStock() {
  const {data,error} = await supabase.rpc('website_stock');
  if (!error) updateStock(data);
}
void refreshStock();
window.addEventListener('focus',refreshStock);
let shopper;
let profileVersion = 0;
let reviewed;
let revision = 0;

function orderLines() {
  return cart.map(({key,qty}) => ({key,qty}));
}

async function quote() {
  const current = ++revision;
  checkout.disabled = true;
  payable.textContent = '…';
  savings.textContent = '';
  if (!cart.length) {
    payable.textContent = money(0);
    checkout.disabled = false;
    return;
  }
  const {data,error} = await priceOrder({lines:orderLines()});
  if (current !== revision) return;
  if (error && dealerShop && error.message.includes('dealer access')) {
    leaveDealer();
    return;
  }
  if (error) {
    savings.textContent = error.code === 'PGRST202' ? 'Pricing unavailable. Contact our team.' : error.message;
    payable.textContent = '—';
    checkout.disabled = false;
    return;
  }
  document.querySelector('#basket-total').textContent = money(data.subtotal);
  document.querySelectorAll('.basket-row [data-unit]').forEach(el => {
    el.textContent = money(Math.round(Number(el.dataset.unit)*(10000-Math.round(data.rate*100))/100)/100) + ' each';
  });
  if (data.rate) savings.textContent = (data.category || 'Retail') + ' · ' + data.rate + '% off · You save ' + money(data.subtotal-data.total);
  payable.textContent = money(data.total);
  checkout.disabled = false;
  return data;
}

function leaveDealer() {
  reviewed = null;
  document.body.setAttribute('data-locked','');
  dialog.close();
  location.replace('dealers.html');
}

async function refreshPricing() {
  const request = ++profileVersion;
  const {data:{session}} = await supabase.auth.getSession();
  if (request !== profileVersion) return;
  if (!session?.user) {
    if (dealerShop) return leaveDealer();
    return;
  }
  if (shopper && shopper !== session.user.id) {
    location.reload();
    return;
  }
  const {data,error} = await supabase.rpc('shop_profile');
  if (request !== profileVersion) return;
  if (error || !data) {
    if (dealerShop) {
      document.body.setAttribute('data-locked','');
      access.hidden = false;
      access.querySelector('p').textContent = 'Could not verify dealer access. Please refresh to try again.';
    } else note.textContent = 'Could not load retail offers. Please refresh.';
    return;
  }
  const approved = data.business?.status === 'approved' && data.business.rate != null;
  if (dealerShop && (!approved || !data.dealer_otp)) return leaveDealer();
  if (dealerShop) {
    const dealer = data.business;
    if (!shopper) loadCart('dealer-cart:' + session.user.id);
    fixedRate = Number(dealer.rate);
    document.querySelector('#dealer-label').textContent = dealer.company + ' · ' + dealer.sid;
    document.querySelector('#dealer-offer').textContent = dealer.category + ' · ' + fixedRate +
      '% off every product. Your fixed rate is included in the prices below.';
    note.textContent = 'Dealer prices · ' + fixedRate + '% off list prices. Retail offers do not apply.';
    drawCart();
    document.dispatchEvent(new Event('shop-pricing-change'));
    document.querySelector('#cart-open').disabled = false;
    access.hidden = true;
    document.body.removeAttribute('data-locked');
  } else {
    note.textContent = data.retail.filter(t => t.units || t.amount).map(t => t.rate + '% off ' +
      [t.units && t.units+' units',t.amount && money(t.amount)].filter(Boolean).join(' or ') + ' or more').join(' · ');
    if (approved) {
      const switchLink = document.querySelector('.store-link');
      switchLink.href = data.dealer_otp ? 'dealer-shop.html' : 'dealers.html';
      switchLink.textContent = 'Open dealer shop →';
    }
  }
  shopper = session.user.id;
  await quote();
}
document.addEventListener('cart-change',quote);
window.addEventListener('focus',refreshPricing);
window.addEventListener('pageshow',event => { if (event.persisted) void refreshPricing(); });
if (dealerShop) window.addEventListener('pagehide',() => document.body.setAttribute('data-locked',''));
supabase.auth.onAuthStateChange((event,session) => {
  if (event === 'SIGNED_OUT' || (shopper && session?.user.id !== shopper)) {
    profileVersion++;
    reviewed = null;
    if (dealerShop) leaveDealer();
    else if (!session) location.replace('account.html');
    else location.reload();
  }
});
await refreshPricing();

checkout.onclick = async () => {
  if (dealerShop && document.body.hasAttribute('data-locked')) return;
  if (!cart.length) return notify('Your cart is empty');
  const {data:{session}} = await supabase.auth.getSession();
  if (!session?.user) {
    if (dealerShop) return leaveDealer();
    sessionStorage.setItem('kudos-pending-checkout','1');
    location.assign('account.html?returnTo=checkout');
    return;
  }
  const previous = payable.textContent;
  const price = await quote();
  if (!price) return notify('Please check the cart pricing.');
  if (previous !== money(price.total) && document.querySelector('#basket').classList.contains('open')) {
    savings.textContent += ' Prices updated. Check your total and continue again.';
    return;
  }
  reviewed = {lines:orderLines(), price};
  summary.textContent = 'Subtotal ' + money(price.subtotal) + ' · ' + price.rate + '% off · Total ' + money(price.total);
  const {data:profile} = await supabase.rpc('customer_profile',{customer_id:session.user.id});
  if (dealerShop && (profile?.status !== 'approved' || session.user.id !== shopper)) return leaveDealer();
  if (profile && shopper===session.user.id) {
    const fields = orderForm.elements;
    const defaults = {name:profile.name,phone:profile.phone,email:session.user.email,
      address:profile.delivery || (dealerShop ? [profile.street,profile.postal_code].filter(Boolean).join(', ') : '')};
    for (const [key,value] of Object.entries(defaults)) {
      const input = fields.namedItem(key);
      if (input && value && !input.value) input.value = value;
    }
  }
  dialog.showModal();
};
if (new URLSearchParams(location.search).get('checkout') === '1' && cart.length) {
  history.replaceState(null,'',location.pathname);
  await checkout.onclick();
}
if (orderForm) {
  orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const message = document.querySelector('#order-error');
    message.textContent = '';
    button.disabled = true;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (dealerShop && (!user || user.id !== shopper)) return leaveDealer();
      if (!user) {
        sessionStorage.setItem('kudos-pending-checkout', '1');
        window.location.assign('account.html?returnTo=checkout');
        return;
      }
      const customer = Object.fromEntries(new FormData(form));
      const {data,error} = await priceOrder({
        lines: reviewed.lines, customer, expected: reviewed.price
      });

      if (error) {
        void refreshStock();
        throw error;
      }

      document.querySelector('#success-copy').textContent =
        'Request ' + data.id + ' was saved. Total: ' + money(data.total) + '.';
      form.classList.add('hidden');
      document.querySelector('#order-success').classList.remove('hidden');
      cart = [];
      persist();
    } catch (error) {
      message.textContent = 'Could not save your request. Please try again. ' + error.message;
    } finally {
      button.disabled = false;
    }
  });
}
