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
  filter.add(new Option("Cabinet Hardware", "group:cabinet"));
  filter.add(new Option("Main Door Hardware", "group:main-door"));
  const apply = () => {
    const selected = filter.value;
    let count = 0;
    document.querySelectorAll(".shop-card").forEach((card) => {
      const show = selected === "all" ||
        (selected === "group:cabinet" ? cabinet.has(card.dataset.group) :
          selected === "group:main-door" ? mainDoor.has(card.dataset.group) : card.dataset.group === selected);
      card.classList.toggle("hidden", !show);
      if (show) count++;
    });
    document.querySelector("#result-count").textContent = count + " listed products";
  };
  filter.onchange = apply;
  const group = new URLSearchParams(window.location.search).get("group");
  if (group === "cabinet" || group === "main-door") filter.value = "group:" + group;
  apply();
})();
