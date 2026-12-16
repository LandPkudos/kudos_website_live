const nav = document.querySelector("[data-nav]");
const menuToggle = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector("#mobile-menu");
const hero = document.querySelector(".hero");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cartDrawer = document.querySelector("#cart-drawer");
const cartBackdrop = document.querySelector(".cart-backdrop");
const cartButton = document.querySelector(".cart-button");
const mobileCartButton = document.querySelector(".mobile-cart-button");
const cartItemsElement = document.querySelector(".cart-items");
const invoiceDialog = document.querySelector("#invoice-dialog");
const productDialog = document.querySelector("#product-dialog");
let cart = JSON.parse(localStorage.getItem("kudos-cart") || "[]");
const priceList = {
  "1007": { price: "₹648", size: "64–76 mm" },
  "1014": { price: "₹244", size: "64–103 mm" },
  "1020": { price: "₹420", size: "64–93 mm" },
  "1027": { price: "₹4,878", size: "64–115 mm" },
  "1034": { price: "₹274", size: "96–117 mm" },
  "1037": { price: "₹276", size: "64–103 mm" },
  "1038": { price: "₹480", size: "96–111 mm" },
  "1041": { price: "₹316", size: "64–73 mm" },
  "1049": { price: "₹200", size: "64–73 mm" },
  "1056": { price: "₹1,036", size: "128–195 mm" },
  "1060": { price: "₹362", size: "64–125 mm" },
  "1063": { price: "₹446", size: "96–134 mm" },
  "1064": { price: "₹659", size: "96–140 mm" },
  "1067": { price: "₹472", size: "96–127 mm" }
};

const updateNav = () => {
  const onHero = window.scrollY < hero.offsetHeight - 76;
  nav.classList.toggle("is-solid", window.scrollY > 24);
  nav.classList.toggle("on-hero", onHero);
};

updateNav();
window.addEventListener("scroll", updateNav, { passive: true });

menuToggle.addEventListener("click", () => {
  const open = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!open));
  mobileMenu.hidden = open;
  document.body.classList.toggle("menu-open", !open);
});

mobileMenu.addEventListener("click", (event) => {
  if (!event.target.closest("a")) return;
  menuToggle.setAttribute("aria-expanded", "false");
  mobileMenu.hidden = true;
  document.body.classList.remove("menu-open");
});

const saveCart = () => {
  localStorage.setItem("kudos-cart", JSON.stringify(cart));
  renderCart();
};

const getProduct = (card) => {
  const name = card.querySelector("h3").textContent.trim();
  const is1100 = name.endsWith("1100");
  const code = name.match(/\d+$/)?.[0] || "—";
  const listedPrice = priceList[code];
  return {
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name,
    category: card.querySelector("p").textContent.trim(),
    image: card.querySelector("img").getAttribute("src"),
    code,
    material: is1100 ? "ZAMAK-5" : listedPrice ? "Premium alloy" : "Contact for material",
    size: is1100 ? "250–355 mm / 14 in" : listedPrice?.size || "Contact for dimensions",
    finish: is1100 ? "Antique Brass" : listedPrice ? "Antique Brass" : "Available in selected finishes",
    stock: "In stock",
    price: listedPrice?.price ? `${listedPrice.price} / pc` : "Price on request",
    quantity: 1
  };
};

const openProductDialog = (card) => {
  const product = getProduct(card);
  productDialog.querySelector("img").src = product.image;
  productDialog.querySelector("img").alt = product.name;
  productDialog.querySelector("h2").textContent = product.name;
  productDialog.querySelector(".product-dialog__description").textContent =
    `${product.category} designed for a refined, durable finish. Contact us for exact dimensions, available finishes and current pricing.`;
  productDialog.querySelector('[data-spec="code"]').textContent = product.code;
  productDialog.querySelector('[data-spec="material"]').textContent = product.material;
  productDialog.querySelector('[data-spec="size"]').textContent = product.size;
  productDialog.querySelector('[data-spec="finish"]').textContent = product.finish;
  productDialog.querySelector('[data-spec="stock"]').textContent = product.stock;
  productDialog.querySelector('[data-spec="price"]').textContent = product.price;
  productDialog.dataset.productId = product.id;
  productDialog.showModal();
};

const renderCart = () => {
  const count = cart.reduce((total, item) => total + item.quantity, 0);
  document.querySelectorAll(".cart-count").forEach((element) => {
    element.textContent = count;
    element.setAttribute("aria-label", `${count} items`);
  });
  document.querySelector(".cart-total-count").textContent = count;

  if (!cart.length) {
    cartItemsElement.innerHTML = '<p class="cart-empty">Your cart is empty. Add products from the collection.</p>';
    return;
  }

  cartItemsElement.innerHTML = cart.map((item) => `
    <article class="cart-item" data-id="${item.id}">
      <img src="${item.image}" alt="">
      <div><h3>${item.name}</h3><p>${item.category}</p>
        <div class="quantity-control">
          <button type="button" data-action="decrease" aria-label="Decrease ${item.name} quantity">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-action="increase" aria-label="Increase ${item.name} quantity">+</button>
        </div>
      </div>
      <button class="cart-remove" type="button" data-action="remove">Remove</button>
    </article>
  `).join("");
};

const openCart = () => {
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  cartButton.setAttribute("aria-expanded", "true");
  cartBackdrop.hidden = false;
  document.body.classList.add("menu-open");
};

const closeCart = () => {
  cartDrawer.classList.remove("open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartButton.setAttribute("aria-expanded", "false");
  cartBackdrop.hidden = true;
  document.body.classList.remove("menu-open");
};

document.querySelectorAll(".product-card").forEach((card) => {
  const actions = document.createElement("div");
  actions.className = "product-actions";
  const enquiry = card.querySelector(".product-link");
  const addButton = document.createElement("button");
  addButton.className = "add-to-cart";
  addButton.type = "button";
  addButton.textContent = "Add to cart";
  actions.append(enquiry, addButton);
  card.append(actions);

  card.querySelector(".product-image").addEventListener("click", (event) => {
    event.preventDefault();
    openProductDialog(card);
  });
  enquiry.addEventListener("click", (event) => {
    event.preventDefault();
    openProductDialog(card);
  });

  addButton.addEventListener("click", () => {
    const product = getProduct(card);
    const existing = cart.find((item) => item.id === product.id);
    if (existing) existing.quantity += 1;
    else cart.push(product);
    saveCart();
    openCart();
  });

});

cart = cart.map((item) => {
  const card = [...document.querySelectorAll(".product-card")]
    .find((productCard) => getProduct(productCard).id === item.id);
  if (!card) return item;
  return { ...getProduct(card), quantity: item.quantity };
});

const addDialogProductToCart = () => {
  const card = [...document.querySelectorAll(".product-card")]
    .find((item) => getProduct(item).id === productDialog.dataset.productId);
  if (!card) return;
  const product = getProduct(card);
  const existing = cart.find((item) => item.id === product.id);
  if (existing) existing.quantity += 1;
  else cart.push(product);
  saveCart();
  productDialog.close();
  openCart();
};

document.querySelector(".product-dialog__close").addEventListener("click", () => productDialog.close());
productDialog.addEventListener("click", (event) => {
  if (event.target === productDialog) productDialog.close();
});
document.querySelector(".product-dialog__cart").addEventListener("click", addDialogProductToCart);
document.querySelector(".product-dialog__quote").addEventListener("click", addDialogProductToCart);

cartButton.addEventListener("click", openCart);
mobileCartButton.addEventListener("click", () => {
  mobileMenu.hidden = true;
  menuToggle.setAttribute("aria-expanded", "false");
  openCart();
});
document.querySelector(".cart-close").addEventListener("click", closeCart);
cartBackdrop.addEventListener("click", closeCart);

cartItemsElement.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const itemElement = button.closest(".cart-item");
  const item = cart.find((entry) => entry.id === itemElement.dataset.id);
  if (!item) return;
  if (button.dataset.action === "increase") item.quantity += 1;
  if (button.dataset.action === "decrease") item.quantity -= 1;
  if (button.dataset.action === "remove" || item.quantity < 1) {
    cart = cart.filter((entry) => entry.id !== item.id);
  }
  saveCart();
});

document.querySelector(".cart-quote-button").addEventListener("click", () => {
  if (!cart.length) return;
  const now = new Date();
  document.querySelector("#invoice-number").textContent = `KB-${now.getFullYear()}-${String(now.getTime()).slice(-6)}`;
  document.querySelector("#invoice-date").textContent = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  document.querySelector(".invoice-table tbody").innerHTML = cart.map((item) => {
    const numericPrice = Number(item.price.replace(/[^\d]/g, ""));
    const amount = numericPrice ? `₹${(numericPrice * item.quantity).toLocaleString("en-IN")}` : "—";
    return `<tr><td>${item.name}</td><td>${item.code} · ${item.size} · ${item.finish}</td><td>${item.quantity}</td><td>${item.price}</td><td>${amount}</td></tr>`;
  }).join("");
  invoiceDialog.showModal();
});

document.querySelector(".invoice-close").addEventListener("click", () => invoiceDialog.close());
document.querySelector(".invoice-print").addEventListener("click", () => window.print());
renderCart();

const revealItems = document.querySelectorAll(".reveal");
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    entry.target.classList.toggle("visible", entry.isIntersecting);
  });
}, { threshold: .12 });

revealItems.forEach((item) => revealObserver.observe(item));

const textRevealItems = document.querySelectorAll(".text-reveal");
const textRevealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    entry.target.classList.toggle("visible", entry.isIntersecting);
  });
}, { threshold: .18 });

textRevealItems.forEach((item) => textRevealObserver.observe(item));

if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
  const cursorDot = document.createElement("span");
  const cursorRing = document.createElement("span");
  cursorDot.className = "cursor-dot";
  cursorRing.className = "cursor-ring";
  document.body.append(cursorDot, cursorRing);

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;

  window.addEventListener("pointermove", (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    cursorDot.style.transform = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%)`;
    cursorDot.classList.add("cursor-visible");
    cursorRing.classList.add("cursor-visible");
  });

  const animateCursor = () => {
    ringX += (mouseX - ringX) * .14;
    ringY += (mouseY - ringY) * .14;
    cursorRing.style.transform = `translate(${ringX}px, ${ringY}px) translate(-50%, -50%)`;
    requestAnimationFrame(animateCursor);
  };
  animateCursor();

  document.querySelectorAll("a, button, input, textarea").forEach((element) => {
    element.addEventListener("pointerenter", () => cursorRing.classList.add("active"));
    element.addEventListener("pointerleave", () => cursorRing.classList.remove("active"));
  });
}

const contactForm = document.querySelector("#contact-form");
const formStatus = contactForm.querySelector(".form-status");

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = new FormData(contactForm).get("name").trim();
  formStatus.textContent = `Thank you, ${name}. Your enquiry has been received.`;
  contactForm.reset();
});
