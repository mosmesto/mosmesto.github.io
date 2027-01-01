(function () {
  "use strict";

  const seen = new WeakSet();
  const waiting = new Set();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionOff = () => reduced.matches || document.documentElement.dataset.msMotion === "off";
  let observer;

  function forget(card) {
    card.classList.remove("mos-await-entry");
    observer.unobserve(card);
    waiting.delete(card);
  }

  function scan(list) {
    if (!list || !("IntersectionObserver" in window)) return;
    if (!observer) observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < .18) return;
        const card = entry.target;
        if (!waiting.has(card)) return;
        if (card.isConnected) {
          seen.add(card);
          if (!motionOff()) card.classList.add("ms-card-entering");
        }
        forget(card);
      });
    }, {rootMargin:"0px 0px -28px 0px", threshold:.18});

    waiting.forEach(card => {
      if (!card.isConnected || motionOff()) forget(card);
    });
    if (motionOff() || !list.getClientRects().length) return;

    list.querySelectorAll(".listing[data-id]").forEach(card => {
      if (seen.has(card) || waiting.has(card)) return;
      card.classList.add("mos-await-entry");
      waiting.add(card);
      observer.observe(card);
    });
  }

  window.MosCatalogMotion = {scan};
})();
