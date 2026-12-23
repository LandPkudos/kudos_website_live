document.querySelectorAll(".product-menu").forEach((menu) => {
  const hover = window.matchMedia("(hover: hover)");
  const toggles = [...menu.querySelectorAll(".product-menu__toggle")];
  const setOpen = (button, open) => {
    const panel = button.nextElementSibling;
    button.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
    if (!open) {
      panel.querySelectorAll(".product-menu__toggle").forEach((child) => setOpen(child, false));
    }
  };
  toggles.forEach((button) => {
    const branch = button.parentElement;
    branch.addEventListener("pointerenter", (event) => {
      if (hover.matches && event.pointerType === "mouse") setOpen(button, true);
    });
    branch.addEventListener("pointerleave", (event) => {
      if (hover.matches && event.pointerType === "mouse") setOpen(button, false);
    });
    button.addEventListener("click", (event) => {
      const open = button.getAttribute("aria-expanded") === "true";
      setOpen(button, event.detail && hover.matches ? true : !open);
    });
  });
  menu.addEventListener("focusout", (event) => {
    if (!menu.contains(event.relatedTarget)) setOpen(toggles[0], false);
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const button = [...toggles].reverse().find((item) => item.getAttribute("aria-expanded") === "true");
    if (button) {
      setOpen(button, false);
      button.focus();
      event.stopPropagation();
    }
  });
  document.addEventListener("click", (event) => {
    if (!menu.contains(event.target)) setOpen(toggles[0], false);
  });
});
