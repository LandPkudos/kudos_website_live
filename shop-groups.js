(() => {
  const filter = document.querySelector("#category-filter");
  if (!filter) return;
  const mainDoor = new Set(["Artistic Series Handles", "Teak Wood Series Handles"]);
  const cabinet = new Set([
    "Aluminium Edge Profile Handles", "Aluminium Long Handles", "Concealed Sliding Handle",
    "Wooden Knobs", "Knobs", "Kids Room Knobs", "Folding Handles", "Decorative Profile",
    "Cabinet Handles/Gola Profile", "Cabinet Magnets", "Right Angle Bracket",
    "Glass Bracket", "Glass Self", "Key Hole Cover", "Fitting/Furniture"
  ]);
  const size = document.querySelector('#size-filter');
  const finish = document.querySelector('#finish-filter');
  const material = document.querySelector('#material-filter');
  const minPrice = document.querySelector('#min-price');
  const maxPrice = document.querySelector('#max-price');
  const empty = document.querySelector('#shop-empty');
  const reset = document.querySelector('.reset-filters');
  const categories = new Map();
  const sizes = new Set();
  const finishes = new Set();
  const materials = new Set();
  const collator = new Intl.Collator('en-IN', { numeric: true });

  // A finish like antique brass or brushed steel does not identify the base material.
  function materialOf(card) {
    const description = card.dataset.group + ' ' + card.querySelector('.shop-desc').textContent;
    if (/\baluminium\b/i.test(description)) return 'Aluminium';
    if (/\bteak wood\b/i.test(description)) return 'Teak wood';
    if (/\bwood(en)?\b/i.test(description)) return 'Wood';
    if (/\bmetal\b/i.test(description)) return 'Metal (unspecified)';
    return 'Not specified';
  }

  function normalizeSize(value) {
    return value.toLowerCase().trim().replace(/inches|inch|″|"/g,'in')
      .replace(/(\d)\s*(mm|in|ft)\b/g,'$1 $2').replace(/[–—]/g,'-').replace(/\s+/g,' ');
  }

  function sizeLabels(value) {
    const labels = value.split(' / ');
    const first = value.match(/^(\d+(?:\.\d+)?)–\d+ mm/);
    if (first) labels.push(first[1]+' mm');
    const length = value.match(/^M\d+ × (\d+(?:\.\d+)? in)$/);
    if (length) labels.push(length[1]);
    for (const label of labels) sizes.add(label);
    const keys = new Set([value,...labels].map(normalizeSize));
    for (const label of labels) {
      const dimension = label.match(/^(\d+(?:\.\d+)?) (mm|in|ft)$/);
      if (dimension) keys.add(dimension[1]);
    }
    return keys;
  }

  const cards = [...shopVariants].map(([card,variant]) => {
    const category = card.dataset.group;
    const type = materialOf(card);
    categories.set(category, (categories.get(category) || 0) + 1);
    materials.add(type);
    variant.colors.forEach(color => finishes.add(color));
    return {card,variant,category,type,labels:variant.sizes.map(([value]) => sizeLabels(value))};
  });

  function addOptions(select, values) {
    for (const value of [...values].sort(collator.compare)) select.append(new Option(value,value));
  }
  addOptions(document.querySelector('#shop-sizes'),sizes);
  addOptions(material,materials);
  addOptions(finish,finishes);
  const colors = ['Black','Blue','Brown','Gold','Green','Grey','Orange','Red','Rose Gold','Silver','White','Yellow'];
  const families = document.createElement('optgroup');
  families.label = 'Color families';
  for (const name of colors) families.append(new Option('All '+name.toLowerCase()+' finishes','family:'+name));
  finish.insertBefore(families,finish.options[1]);

  const groups = new Map([
    ["group:cabinet", cabinet],
    ["group:main-door", mainDoor]
  ]);
  const requested = "group:" + new URLSearchParams(window.location.search).get("group");
  const initial = groups.has(requested) ? requested : "all";
  const panel = filter.closest(".shop-filters");
  const mobile = window.matchMedia("(max-width: 760px)");
  panel.open = !mobile.matches;
  mobile.addEventListener("change", event => { panel.open = !event.matches; });

  function addFilter(value, title, count) {
    const label = document.createElement("label");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "category";
    radio.value = value;
    radio.dataset.title = title;
    radio.checked = value === initial;
    const total = document.createElement("span");
    total.textContent = count;
    label.append(radio, title, total);
    filter.append(label);
  }

  addFilter("all", "All products", cards.length);
  for (const [value, members] of groups) {
    const count = cards.filter(entry => members.has(entry.category)).length;
    addFilter(value, value === "group:cabinet" ? "Cabinet Hardware" : "Main Door Hardware", count);
  }
  for (const [name, count] of categories) addFilter(name, name, count);

  function matchesFinish(value, selected) {
    if (!selected) return true;
    if (!selected.startsWith('family:')) return value === selected;
    const family = selected.slice(7);
    if (family === 'Gold' && value.includes('Rose Gold')) return false;
    return value.includes(family);
  }

  function restrictOptions(select, matches) {
    let first = -1;
    for (const option of select.options) {
      option.disabled = !matches(option);
      if (!option.disabled && first === -1) first = option.index;
    }
    if (first === -1) return false;
    if (!select.selectedOptions[0] || select.selectedOptions[0].disabled) select.selectedIndex = first;
    return true;
  }

  const result = document.querySelector('#result-count');
  const exportButton = document.querySelector('#export-products');
  function csvCell(value) {
    const safe = String(value).replace(/^(?=\s*[=+@-])/, "'").replaceAll('"','""');
    return '"' + safe + '"';
  }

  exportButton.addEventListener('click', () => {
    const rows = [['Product code','Category','Description','Material','Size','Matching finishes','List price (INR)',dealerShop ? 'Dealer price (INR)' : 'Retail unit price (INR)']];
    for (const {card,variant,category,type} of cards) {
      if (card.classList.contains('hidden')) continue;
      const colors = [...variant.color.options].filter(o => !o.disabled).map(o => o.value);
      for (const option of variant.size.options) {
        if (option.disabled) continue;
        const [label,price] = variant.sizes[option.index];
        rows.push([card.dataset.code,category,card.querySelector('.shop-desc').textContent,
          type,label,colors.join(', '),price,unitPrice(price).toFixed(2)]);
      }
    }
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    link.download = dealerShop ? 'Dealer-selection.csv' : 'Kudos-product-selection.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),30000);
  });
  const choices = [...filter.querySelectorAll('input')];
  function apply() {
    const selected = filter.querySelector(':checked');
    const group = groups.get(selected.value);
    const query = normalizeSize(size.value);
    const low = minPrice.valueAsNumber;
    const high = maxPrice.valueAsNumber;
    const invalid = low < 0 || high < 0 || low > high;
    const counts = new Map();
    let count = 0;
    for (const {card,variant,category,type,labels} of cards) {
      const matches = !invalid && (!material.value || type === material.value)
        && restrictOptions(variant.color, option => matchesFinish(option.value,finish.value))
        && restrictOptions(variant.size, option => {
          const index = option.index;
          if (query && !labels[index].has(query)) return false;
          const price = unitPrice(variant.sizes[index][1]);
          return (Number.isNaN(low) || price >= low) && (Number.isNaN(high) || price <= high);
        });
      if (matches) counts.set(category,(counts.get(category) || 0) + 1);
      const show = matches && (selected.value === 'all' || (group ? group.has(category) : selected.value === category));
      card.classList.toggle('hidden', !show);
      if (show) {
        variant.update();
        count++;
      }
    }
    for (const radio of choices) {
      const members = groups.get(radio.value);
      let total = counts.get(radio.value) || 0;
      if (radio.value === 'all') total = [...counts.values()].reduce((a,b) => a+b,0);
      if (members) total = [...members].reduce((sum,name) => sum+(counts.get(name)||0),0);
      radio.parentElement.querySelector('span').textContent = total;
    }
    result.textContent = count + (count === 1 ? ' product' : ' products');
    empty.hidden = count > 0;
    exportButton.disabled = count === 0;
    empty.textContent = invalid ? 'Enter a non-negative price range with the minimum at or below the maximum.'
      : 'No products match these filters. Try another size or widen the price range.';
    const active = [query,finish.value,material.value,minPrice.value || maxPrice.value,selected.value !== 'all'].filter(Boolean).length;
    panel.querySelector('summary').textContent = active ? 'Filters · ' + active : 'Filters';
    filter.closest('details').querySelector('summary').textContent = selected.value === 'all' ? 'Category' : selected.dataset.title;
  }

  function viewResults() {
    if (mobile.matches) panel.open = false;
    document.querySelector('#shop').scrollIntoView({ block:'start' });
  }
  document.querySelector('.view-results').addEventListener('click',viewResults);
  filter.addEventListener('change', () => {
    apply();
    viewResults();
  });
  for (const field of [size,finish,material,minPrice,maxPrice]) field.addEventListener('input',apply);
  reset.addEventListener('click', () => {
    for (const field of [size,finish,material,minPrice,maxPrice]) field.value = '';
    choices[0].checked = true;
    apply();
  });
  document.addEventListener('shop-pricing-change',apply);
  window.addEventListener('pageshow', event => { if (event.persisted) apply(); });
  apply();
})();
