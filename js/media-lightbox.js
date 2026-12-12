// Visualizador Black Showcase: abre "voando" da miniatura (FLIP), fecha de volta para ela,
// desliza entre itens e aceita swipe no celular. Animações via Web Animations API (CSP-safe).
import { prefersReducedMotion } from "./motion.js";

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const OPEN_MS = 480;
const CLOSE_MS = 380;
const STEP_OUT_MS = 160;
const STEP_IN_MS = 300;

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function isInViewport(rect) {
  return (
    rect.width > 0 &&
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < window.innerHeight &&
    rect.left < window.innerWidth
  );
}

function flipKeyframes(fromRect, toRect) {
  const sx = fromRect.width / toRect.width;
  const sy = fromRect.height / toRect.height;
  const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
  const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
  return [
    { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: "4px" },
    { transform: "translate(0, 0) scale(1, 1)", borderRadius: "4px" }
  ];
}

export function createLightboxController(dialogEl) {
  const stageEl = dialogEl.querySelector("#lightbox-stage");
  const counterEl = dialogEl.querySelector("#lightbox-counter");
  const captionEl = dialogEl.querySelector("#lightbox-caption");
  const prevBtn = dialogEl.querySelector("#lightbox-prev");
  const nextBtn = dialogEl.querySelector("#lightbox-next");
  const closeBtn = dialogEl.querySelector("#lightbox-close");
  const chromeEls = [
    dialogEl.querySelector(".lightbox-bar"),
    captionEl,
    dialogEl.querySelector(".lightbox-nav")
  ].filter(Boolean);

  let items = [];
  let index = 0;
  let lastTrigger = null;
  let closing = false;
  let stepping = false;

  function currentMedia() {
    return stageEl.querySelector("img, video, iframe");
  }

  function buildMedia(item) {
    if (item.mediaType === "youtube" && YOUTUBE_ID_RE.test(item.youtubeId || "")) {
      const iframe = createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.youtubeId)}?autoplay=1&rel=0`;
      iframe.title = item.caption || "Vídeo da ampliação do templo";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      return iframe;
    }
    if (item.mediaType === "video" && item.src) {
      const video = createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      if (item.width && item.height) {
        video.width = item.width;
        video.height = item.height;
      }
      if (item.posterSrc) video.poster = item.posterSrc;
      video.src = item.src;
      return video;
    }
    if (item.src) {
      const img = createElement("img");
      if (item.width && item.height) {
        img.width = item.width;
        img.height = item.height;
      }
      img.src = item.src;
      img.alt = item.caption || "Registro da obra";
      return img;
    }
    return null;
  }

  function renderCurrent() {
    const item = items[index];
    if (!item) return null;

    const old = currentMedia();
    if (old && old.tagName === "VIDEO") old.pause();
    stageEl.replaceChildren();

    const total = String(items.length).padStart(2, "0");
    const current = String(index + 1).padStart(2, "0");
    counterEl.textContent = `${current} / ${total}`;

    const media = buildMedia(item);
    if (media) stageEl.append(media);

    captionEl.textContent = item.fullCaption || item.caption || "";
    const single = items.length < 2;
    prevBtn.hidden = single;
    nextBtn.hidden = single;
    return media;
  }

  function triggerRect() {
    if (!lastTrigger || !lastTrigger.isConnected) return null;
    const visual = lastTrigger.querySelector(".gallery-thumb") || lastTrigger;
    const rect = visual.getBoundingClientRect();
    return isInViewport(rect) ? rect : null;
  }

  function fadeChrome(direction) {
    const frames = direction === "in" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];
    chromeEls.forEach((el) =>
      el.animate(frames, { duration: 240, delay: direction === "in" ? 160 : 0, easing: "ease", fill: "both" })
    );
  }

  function animateOpen(media) {
    if (prefersReducedMotion() || !media || typeof media.animate !== "function") return;
    fadeChrome("in");
    const from = triggerRect();
    const to = media.getBoundingClientRect();
    if (from && to.width && to.height && items[index].mediaType !== "youtube") {
      media.animate(flipKeyframes(from, to), { duration: OPEN_MS, easing: EASE });
    } else {
      media.animate(
        [{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "scale(1)" }],
        { duration: OPEN_MS * 0.7, easing: EASE }
      );
    }
  }

  async function animatedClose() {
    if (closing || !dialogEl.open) return;
    closing = true;
    const media = currentMedia();
    if (media && media.tagName === "VIDEO") media.pause();

    if (!prefersReducedMotion() && media && typeof media.animate === "function") {
      dialogEl.classList.add("is-closing");
      fadeChrome("out");
      const to = triggerRect();
      const from = media.getBoundingClientRect();
      const frames =
        to && from.width && from.height && media.tagName !== "IFRAME"
          ? flipKeyframes(to, from).reverse()
          : [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.96)" }];
      try {
        await media.animate(frames, { duration: CLOSE_MS, easing: EASE, fill: "forwards" }).finished;
      } catch {
        /* animação cancelada: segue o fechamento */
      }
    }
    dialogEl.close();
  }

  async function step(delta) {
    if (items.length < 2 || stepping || closing) return;
    stepping = true;
    const reduced = prefersReducedMotion();
    const old = currentMedia();
    if (!reduced && old && typeof old.animate === "function") {
      try {
        await old.animate(
          [{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: `translateX(${-24 * delta}px)` }],
          { duration: STEP_OUT_MS, easing: "ease-in", fill: "forwards" }
        ).finished;
      } catch {
        /* ignora */
      }
    }
    index = (index + delta + items.length) % items.length;
    const media = renderCurrent();
    if (!reduced && media && typeof media.animate === "function") {
      media.animate(
        [{ opacity: 0, transform: `translateX(${24 * delta}px)` }, { opacity: 1, transform: "translateX(0)" }],
        { duration: STEP_IN_MS, easing: EASE }
      );
    }
    stepping = false;
  }

  closeBtn.addEventListener("click", animatedClose);
  prevBtn.addEventListener("click", () => step(-1));
  nextBtn.addEventListener("click", () => step(1));

  dialogEl.addEventListener("cancel", (event) => {
    event.preventDefault();
    animatedClose();
  });

  dialogEl.addEventListener("click", (event) => {
    if (event.target === dialogEl || event.target === stageEl) {
      animatedClose();
    }
  });

  dialogEl.addEventListener("close", () => {
    const media = currentMedia();
    if (media && media.tagName === "VIDEO") media.pause();
    stageEl.replaceChildren();
    chromeEls.forEach((el) => el.getAnimations().forEach((anim) => anim.cancel()));
    dialogEl.classList.remove("is-closing");
    document.documentElement.classList.remove("lightbox-open");
    closing = false;
    stepping = false;
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  });

  window.addEventListener("keydown", (event) => {
    if (!dialogEl.open) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });

  let touchX = null;
  let touchY = null;
  stageEl.addEventListener(
    "touchstart",
    (event) => {
      const t = event.changedTouches[0];
      touchX = t.clientX;
      touchY = t.clientY;
    },
    { passive: true }
  );
  stageEl.addEventListener(
    "touchend",
    (event) => {
      if (touchX === null) return;
      const t = event.changedTouches[0];
      const dx = t.clientX - touchX;
      const dy = t.clientY - touchY;
      touchX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        step(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  return {
    open(list, startIndex, triggerEl) {
      if (!Array.isArray(list) || !list.length || dialogEl.open) return;
      items = list;
      index = Math.max(0, Math.min(startIndex || 0, list.length - 1));
      lastTrigger = triggerEl || document.activeElement;
      closing = false;
      const media = renderCurrent();
      document.documentElement.classList.add("lightbox-open");
      dialogEl.showModal();
      animateOpen(media);
    }
  };
}
