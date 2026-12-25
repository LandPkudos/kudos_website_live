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
  const cards = [...document.querySelectorAll("#shop-grid .shop-card")];
  const categories = new Map();
  for (const card of cards) {
    const category = card.dataset.group;
    categories.set(category, (categories.get(category) || 0) + 1);
  }

  const groups = new Map([
    ["group:cabinet", cabinet],
    ["group:main-door", mainDoor]
  ]);
  const requested = "group:" + new URLSearchParams(window.location.search).get("group");
  const initial = groups.has(requested) ? requested : "all";
  const panel = filter.closest("details");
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
    const count = cards.filter(card => members.has(card.dataset.group)).length;
    addFilter(value, value === "group:cabinet" ? "Cabinet Hardware" : "Main Door Hardware", count);
  }
  for (const [name, count] of categories) addFilter(name, name, count);

  function apply(selected) {
    const group = groups.get(selected);
    let count = 0;
    for (const card of cards) {
      const category = card.dataset.group;
      const show = selected === "all" || (group ? group.has(category) : category === selected);
      card.classList.toggle("hidden", !show);
      if (show) count++;
    }
    document.querySelector("#result-count").textContent = count + (count === 1 ? " product" : " products");
    const title = filter.querySelector("input:checked").dataset.title;
    panel.querySelector("summary").textContent = selected === "all" ? "Category" : "Category · " + title;
  }

  filter.addEventListener("change", event => {
    apply(event.target.value);
    if (mobile.matches) panel.open = false;
    panel.scrollIntoView({ block: "start" });
  });
  apply(initial);
})();
