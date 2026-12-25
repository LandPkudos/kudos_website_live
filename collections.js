(() => {
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('main-nav');
  if (!toggle || !menu) return;

  function setMenuOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
  }

  toggle.addEventListener('click', () => setMenuOpen(!menu.classList.contains('is-open')));
  document.addEventListener('click', event => {
    if (!menu.classList.contains('is-open') || toggle.contains(event.target)) return;
    if (!menu.contains(event.target) || event.target.closest('a')) setMenuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) {
      setMenuOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 960px)').addEventListener('change', () => setMenuOpen(false));
})();

(() => {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  const observe = element => {
    if (element.classList.contains('collection-appear')) return;
    element.classList.add('collection-appear');
    observer.observe(element);
  };
  const root = document.querySelector('.collection-body');
  if (!root) return;
  const selector = '.shop-card, .catalog-category';
  root.querySelectorAll(selector).forEach(observe);
  new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (!(node instanceof Element)) return;
      if (node.matches(selector)) observe(node);
      node.querySelectorAll(selector).forEach(observe);
    }));
  }).observe(root, { childList: true, subtree: true });
})();

(() => {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const main = document.querySelector('main');
  if (!main) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  const selector = 'h1, h2, h3, p, main img';
  const prepare = element => {
    if (element.closest('.hero, .reveal, .text-reveal, .collection-appear')) {
      if (!element.matches('img') || element.closest('.hero')) return;
    }
    if (element.classList.contains('scroll-text') || element.classList.contains('scroll-image')) return;
    element.classList.add(element.matches('img') ? 'scroll-image' : 'scroll-text');
    observer.observe(element);
  };
  main.querySelectorAll(selector).forEach(prepare);
  new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (!(node instanceof Element)) return;
      if (node.matches(selector)) prepare(node);
      node.querySelectorAll(selector).forEach(prepare);
    }));
  }).observe(main, { childList: true, subtree: true });
})();
