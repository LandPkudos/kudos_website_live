// Both storefronts use the same filters, basket and delivery form.
const controls = document.createElement('template');
controls.innerHTML = `<section class="wrap collection-body shop-layout" id="shop">
      <details class="shop-filters" open>
        <summary>Filters</summary>
        <div class="filter-fields">
          <label>Size
            <input type="search" id="size-filter" list="shop-sizes" placeholder="e.g. 6 in or 96 mm" autocomplete="off">
            <datalist id="shop-sizes"></datalist>
          </label>
          <label>Color / finish<select id="finish-filter"><option value="">All colors and finishes</option></select></label>
          <label>Material<select id="material-filter"><option value="">All materials</option></select></label>
          <fieldset class="price-range">
            <legend>Price per piece (₹)</legend>
            <input aria-label="Minimum price in rupees" type="number" id="min-price" min="0" step="0.01" placeholder="Min">
            <input aria-label="Maximum price in rupees" type="number" id="max-price" min="0" step="0.01" placeholder="Max">
          </fieldset>
          <div class="filter-actions">
            <button type="button" class="reset-filters">Clear filters</button>
            <button type="button" class="view-results">View products</button>
          </div>
        </div>
        <details class="category-panel" open>
          <summary>Category</summary>
          <fieldset id="category-filter" aria-label="Filter by category"></fieldset>
        </details>
      </details>
      <div class="shop-results">
        <p id="price-note" role="status" style="margin-bottom:16px"></p>
        <div class="shop-tools">
          <strong id="result-count" role="status"></strong>
          <div class="shop-downloads">
            <button type="button" id="export-products">Download results (CSV) ↓</button>
            <a href="catalog.html#downloads">Catalog &amp; price list ↓</a>
          </div>
        </div>
        <p id="shop-empty" hidden>No products match these filters. Try another size or widen the price range.</p>
        <div class="shop-grid" id="shop-grid"></div>
      </div>
    </section>

<aside class="basket" id="basket" aria-label="Shopping cart" aria-hidden="true"><div class="basket-head"><div><p class="kicker">Your selection</p><h2>Cart</h2></div><button type="button" id="cart-close" aria-label="Close cart">×</button></div><div class="basket-lines" id="basket-lines"></div><div class="basket-foot"><p>Items <strong id="basket-count">0</strong></p><p>Subtotal <strong id="basket-total">₹0</strong></p><p id="savings" role="status"></p><p>Total <strong id="payable"></strong></p><button type="button" class="button button--dark" id="checkout">Continue to order</button></div></aside><div class="basket-shade" id="basket-shade" hidden></div>
<dialog class="order-dialog" id="order-dialog"><form class="order-form" id="order-form"><button type="button" id="order-close" style="justify-self:end">Close</button><p class="kicker">Order request</p><h2>Customer details</h2><label>Name<input name="name" required autocomplete="name"></label><label>Phone<input name="phone" required type="tel" autocomplete="tel"></label><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Delivery address<textarea name="address" required autocomplete="street-address"></textarea></label><p id="order-summary"></p><button class="button button--dark" type="submit">Place order request</button><p id="order-error" role="alert"></p></form><div class="order-success hidden" id="order-success"><h2>Order request saved</h2><p id="success-copy"></p><button class="button button--dark" id="success-close" type="button">Continue shopping</button></div></dialog>
`;
if (document.body.dataset.shop === 'dealer') {
  controls.content.querySelector('#basket h2').textContent = 'Dealer cart';
  controls.content.querySelector('#order-form h2').textContent = 'Dealer delivery details';
}
const main = document.querySelector('main');
main.append(controls.content.querySelector('#shop'));
main.after(controls.content);
