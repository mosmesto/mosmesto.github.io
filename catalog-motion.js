(function () {
  "use strict";

  const seen = new WeakSet();
  const waiting = new Set();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionOff = () => reduced.matches || document.documentElement.dataset.msMotion === "off";
  const entering = new Map();
  function stop() {
    entering.forEach(finish => finish());
    waiting.forEach(forget);
  }
  new MutationObserver(() => { if (motionOff()) stop(); })
    .observe(document.documentElement, {attributes:true, attributeFilter:["data-ms-motion"]});
  reduced.addEventListener?.("change", () => { if (motionOff()) stop(); });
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
        if (!entry.isIntersecting) return;
        const card = entry.target;
        if (!waiting.has(card)) return;
        if (card.isConnected) {
          seen.add(card);
          if (!motionOff() && !card.matches(":focus-within")) {
            card.classList.add("ms-card-entering");
            function finish(event) {
              if (event && (event.target !== card || event.animationName !== "mos-card-arrive")) return;
              card.classList.remove("ms-card-entering");
              card.removeEventListener("animationend", finish);
              card.removeEventListener("animationcancel", finish);
              entering.delete(card);
            }
            entering.set(card, finish);
            card.addEventListener("animationend", finish);
            card.addEventListener("animationcancel", finish);
          }
        }
        forget(card);
      });
    }, {threshold:0});

    waiting.forEach(card => {
      if (!card.isConnected || motionOff()) forget(card);
    });
    if (motionOff() || !list.getClientRects().length) return;

    // IntersectionObserver also clips to the visible area of an embedded preview.
    list.querySelectorAll(".listing[data-id]").forEach(card => {
      if (seen.has(card) || waiting.has(card)) return;
      card.classList.add("mos-await-entry");
      waiting.add(card);
      observer.observe(card);
    });
  }

  window.MosCatalogMotion = {scan, stop};
})();
