const dealerShop = document.body.dataset.shop === 'dealer';
let cartKey = dealerShop ? null : 'kudos-order-cart';
let cart = [];
function loadCart(key) {
  cartKey = key;
  try {
    const saved=JSON.parse(localStorage.getItem(key) || '[]');
    cart=Array.isArray(saved) ? saved : [];
  } catch { cart=[]; }
}
if (!dealerShop) loadCart(cartKey);
const grid=document.querySelector('#shop-grid');
let websiteStock = null;
function updateStock(stock) {
  websiteStock = stock;
  for (const variant of shopVariants.values()) variant.update();
}
function syncCartButtons(buttons = document.querySelectorAll('.add-item')){
  buttons.forEach(button=>{
    const added=cart.some(item=>item.key===button.dataset.cartKey);
    const unavailable=websiteStock!==null && !(websiteStock[button.dataset.cartKey]>0);
    button.disabled=unavailable && !added;
    if (button.disabled) {
      button.textContent='Out of stock';
      button.setAttribute('aria-label','Selected size and finish out of stock');
      return;
    }
    button.textContent=added?'Added to cart':'Add to cart';
    button.setAttribute('aria-label',added?'Already added to cart, view cart':'Add selected size to cart');
  });
}
let fixedRate = 0;
function unitPrice(price) {
  return Math.round(price * (10000 - Math.round(fixedRate * 100)) / 100) / 100;
}
function showUnitPrice(card, price) {
  const output = card.querySelector('.shop-price');
  output.dataset.list = price;
  output.textContent = money(unitPrice(price)) + ' / pc';
  if (fixedRate) {
    const original = document.createElement('s');
    original.textContent = money(price);
    output.append(' ',original);
  }
}
const shopVariants = new Map();
function drawProducts(){
  shopVariants.clear();
  grid.innerHTML='';
  products.forEach(p=>{
    const card=document.createElement('article');
    card.className='shop-card';
    const pic=document.createElement('img');
    pic.className='shop-image';pic.src='assets/shop/'+p[0]+'.jpg';pic.alt='Product '+p[0];pic.loading='lazy';
    card.dataset.group=p[1];
    card.dataset.code=p[0];
    card.innerHTML=`<p class="shop-category"></p><h3></h3><p class="shop-code"></p><p class="shop-desc"></p><label>Size<select class="variant-select size-select"></select></label><label>Finish / color<select class="variant-select color-select"></select></label><p class="shop-price"></p><button class="button button--dark add-item" type="button">Add to cart</button>`;
    card.prepend(pic);
    card.querySelector('.shop-category').textContent=p[1];
    const sku=skuOf(p[0]);
    card.querySelector('h3').textContent=p[1]+' '+sku;
    card.querySelector('.shop-code').textContent='Product code '+p[0];
    card.querySelector('.shop-desc').textContent=p[2];
    const size=card.querySelector('.size-select'),color=card.querySelector('.color-select'),button=card.querySelector('.add-item');
    p[4].forEach((v,j)=>size.add(new Option(v[0],j)));
    const colors=p[3].includes(', ')?p[3].split(', '):[p[3]];
    colors.forEach(c=>color.add(new Option(c,c)));
    const selectionKey=()=>p[0]+'|'+p[4][Number(size.value)][0]+'|'+color.value;
    const stock=document.createElement('small');
    stock.setAttribute('aria-live','polite');
    button.before(stock);
    const update=()=>{
      showUnitPrice(card,p[4][Number(size.value)][1]);
      button.dataset.cartKey=selectionKey();
      const available=websiteStock?.[button.dataset.cartKey] ?? 0;
      stock.hidden=websiteStock===null;
      stock.textContent=websiteStock===null?'':available>0?available+' available':'Currently unavailable';
      syncCartButtons([button]);
    };
    size.addEventListener('change',update);
    color.addEventListener('change',update);
    button.addEventListener('click',()=>{
      const key=selectionKey();
      if(cart.some(x=>x.key===key)){openCart();return}
      const v=p[4][Number(size.value)];
      cart.push({key,code:sku,name:p[1]+' '+sku,group:p[1],description:p[2],size:v[0],color:color.value,price:v[1],qty:1});
      persist();
    });
    shopVariants.set(card, {sizes:p[4], colors, size, color, update});
    grid.append(card);
    update();
  });
}
function persist(){if (!cartKey) return;localStorage.setItem(cartKey,JSON.stringify(cart));drawCart();document.dispatchEvent(new Event('cart-change'))}
function drawCart(){syncCartButtons();let count=cart.reduce((a,x)=>a+x.qty,0),total=cart.reduce((a,x)=>a+x.price*x.qty,0);document.querySelector('#cart-count').textContent=count;document.querySelector('#basket-count').textContent=count;document.querySelector('#basket-total').textContent=money(total);const root=document.querySelector('#basket-lines');root.innerHTML='';if(!cart.length){root.textContent='Your cart is empty.';return}cart.forEach((x,i)=>{const row=document.createElement('div');row.className='basket-row';const info=document.createElement('div');info.innerHTML=`<strong></strong><small></small><small></small><small></small>`;info.children[0].textContent=x.name+' · '+x.code;info.children[1].textContent=x.size+' · '+x.color;info.children[2].dataset.unit=x.price; info.children[2].textContent=money(unitPrice(x.price))+' each';info.children[3].textContent='Quantity: '+x.qty;const ops=document.createElement('div');ops.innerHTML=`<button data-step="-1" aria-label="Decrease quantity">−</button> <button data-step="1" aria-label="Increase quantity">+</button> <button data-remove="1">Remove</button>`;ops.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{x.qty+=Number(b.dataset.step);if(x.qty<1)cart.splice(i,1);persist()});ops.querySelector('[data-remove]').onclick=()=>{cart.splice(i,1);persist()};row.append(info,ops);root.append(row)})}
function notify(t){const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.append(el);setTimeout(()=>el.remove(),1800)}
function openCart(){document.dispatchEvent(new Event('cart-change'));document.querySelector('#basket').classList.add('open');document.querySelector('#basket').setAttribute('aria-hidden','false');document.querySelector('#basket-shade').hidden=false}function closeCart(){document.querySelector('#basket').classList.remove('open');document.querySelector('#basket').setAttribute('aria-hidden','true');document.querySelector('#basket-shade').hidden=true}
document.querySelector('#cart-open').onclick=openCart;document.querySelector('#cart-close').onclick=closeCart;document.querySelector('#basket-shade').onclick=closeCart;
drawProducts();
drawCart();

document.querySelector('#order-close').onclick=()=>document.querySelector('#order-dialog').close();
document.querySelector('#success-close').onclick=()=>{document.querySelector('#order-dialog').close();location.reload()};
