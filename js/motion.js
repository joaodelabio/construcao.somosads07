// Motor de movimento: revelação ao rolar, cabeçalho reativo, título por palavra e bandas que escurecem.
// Sem bibliotecas; só classes CSS + CSSOM (compatível com a CSP sem 'unsafe-inline').

const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  return reducedQuery.matches;
}

if (!prefersReducedMotion()) {
  document.documentElement.classList.add("motion-ok");
}

let revealObserver = null;

function getRevealObserver() {
  if (revealObserver || !("IntersectionObserver" in window)) return revealObserver;
  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("appear");
        revealObserver.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
  );
  return revealObserver;
}

/** Observa os [data-reveal] ainda não revelados dentro de rootEl. */
export function revealWithin(rootEl = document) {
  const targets = rootEl.querySelectorAll("[data-reveal]:not(.appear), [data-dark-zone]:not(.appear)");
  const observer = getRevealObserver();
  targets.forEach((el) => {
    if (!observer || prefersReducedMotion()) {
      el.classList.add("appear");
    } else {
      observer.observe(el);
    }
  });
}

function initReactiveHeader(headerEl) {
  if (!headerEl) return;
  let lastY = window.scrollY;
  let ticking = false;

  function update() {
    ticking = false;
    const y = window.scrollY;
    headerEl.classList.toggle("is-scrolled", y > 24);
    const goingDown = y > lastY + 4;
    const goingUp = y < lastY - 4;
    const focusInside = headerEl.contains(document.activeElement);
    if (goingDown && y > 320 && !focusInside) {
      headerEl.classList.add("is-hidden");
    } else if (goingUp || y <= 320) {
      headerEl.classList.remove("is-hidden");
    }
    if (goingDown || goingUp) lastY = y;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  headerEl.addEventListener("focusin", () => headerEl.classList.remove("is-hidden"));
  update();
}

export function initMotion() {
  initReactiveHeader(document.querySelector(".site-header"));
  revealWithin(document);
}
