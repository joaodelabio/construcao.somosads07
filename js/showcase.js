// Vitrines visuais: colagem viva do hero e mosaico diagonal ("esteira") com fotos reais da obra.
import { prefersReducedMotion } from "./motion.js";

const TILE_COUNT = 6;
const FLIP_INTERVAL_MS = 3800;
const ESTEIRA_COLUMNS = 4;
const ESTEIRA_PER_COLUMN = 9;

function createEl(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function createImg(src, width, height, eager) {
  const img = createEl("img");
  img.src = src;
  img.alt = "";
  img.decoding = "async";
  if (width && height) {
    img.width = width;
    img.height = height;
  }
  if (!eager) img.loading = "lazy";
  return img;
}

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Lista de fotos (thumbs) disponíveis para colagem/esteira a partir de hero[] e updates[]. */
export function collectPhotoPool(heroItems, updates) {
  const seen = new Set();
  const pool = [];
  const push = (src, width, height) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    pool.push({ src, width, height });
  };
  (Array.isArray(heroItems) ? heroItems : []).forEach((h) =>
    push(h && (h.thumbSrc || h.src), h && h.thumbWidth, h && h.thumbHeight)
  );
  (Array.isArray(updates) ? updates : []).forEach((u) => {
    if (!u) return;
    const src = u.mediaType === "image" ? u.thumbSrc || u.src : u.posterSrc;
    push(src, u.thumbWidth, u.thumbHeight);
  });
  return pool;
}

export function renderHeroCollage(container, heroItems, pool) {
  const items = (Array.isArray(heroItems) ? heroItems : []).filter((h) => h && (h.thumbSrc || h.src));
  container.replaceChildren();

  if (!items.length) {
    const empty = createEl("div", "state-box");
    const p = createEl("p");
    p.textContent = "As imagens principais da obra serão exibidas aqui.";
    empty.append(p);
    container.append(empty);
    return;
  }

  const collage = createEl("div", "hero-collage");
  collage.setAttribute("role", "img");
  collage.setAttribute("aria-label", "Colagem de fotos reais da obra de ampliação do templo");

  const tiles = [];
  items.slice(0, TILE_COUNT).forEach((item, index) => {
    const tile = createEl("figure", `tile tile-${index + 1}`);
    tile.style.setProperty("--i", String(index));
    const float = createEl("div", "tile-float");
    const card = createEl("div", "tile-card");
    const front = createEl("div", "tile-face tile-front");
    const back = createEl("div", "tile-face tile-back");
    front.append(createImg(item.thumbSrc || item.src, item.thumbWidth, item.thumbHeight, true));
    back.append(createImg(item.thumbSrc || item.src, item.thumbWidth, item.thumbHeight, false));
    card.append(front, back);
    float.append(card);
    tile.append(float);

    collage.append(tile);
    tiles.push({ tile, card, front, back, showingBack: false, src: item.thumbSrc || item.src });
  });

  container.append(collage);

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => collage.classList.add("is-ready"));
  });

  if (prefersReducedMotion()) return;
  startFlipLoop(collage, tiles, pool);
  startParallax(container, tiles);
}

function startFlipLoop(collage, tiles, pool) {
  const photos = (pool || []).map((p) => p.src).filter(Boolean);
  if (photos.length <= tiles.length) return;

  let queue = shuffled(photos);
  let lastTile = -1;
  let timer = null;
  let visible = true;

  function nextPhoto() {
    const inUse = new Set(tiles.map((t) => t.src));
    for (let guard = 0; guard < photos.length * 2; guard += 1) {
      if (!queue.length) queue = shuffled(photos);
      const candidate = queue.shift();
      if (!inUse.has(candidate)) return candidate;
    }
    return null;
  }

  async function flipOnce() {
    let index = Math.floor(Math.random() * tiles.length);
    if (index === lastTile) index = (index + 1) % tiles.length;
    lastTile = index;
    const t = tiles[index];
    const src = nextPhoto();
    if (!src) return;
    const hiddenFace = t.showingBack ? t.front : t.back;
    const img = hiddenFace.querySelector("img");
    img.removeAttribute("loading");
    img.src = src;
    try {
      await img.decode();
    } catch {
      return;
    }
    t.showingBack = !t.showingBack;
    t.src = src;
    t.card.classList.toggle("is-flipped", t.showingBack);
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!visible || document.hidden) return;
    timer = window.setTimeout(async () => {
      await flipOnce();
      schedule();
    }, FLIP_INTERVAL_MS);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      schedule();
    }).observe(collage);
  }
  document.addEventListener("visibilitychange", schedule);
  window.setTimeout(schedule, 2400);
}

function startParallax(container, tiles) {
  const depths = [0.6, 1.4, 1, 1.8, 0.9, 2.2];
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  let px = 0;
  let py = 0;
  let scrollShift = 0;
  let ticking = false;

  function apply() {
    ticking = false;
    tiles.forEach((t, i) => {
      const d = depths[i % depths.length];
      const x = px * d * 10;
      const y = py * d * 10 - scrollShift * d * 0.06;
      t.tile.style.setProperty("--tx", `${x.toFixed(2)}px`);
      t.tile.style.setProperty("--ty", `${y.toFixed(2)}px`);
    });
  }

  function request() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(apply);
    }
  }

  if (finePointer) {
    container.addEventListener("pointermove", (event) => {
      const rect = container.getBoundingClientRect();
      px = (event.clientX - rect.left) / rect.width - 0.5;
      py = (event.clientY - rect.top) / rect.height - 0.5;
      request();
    });
    container.addEventListener("pointerleave", () => {
      px = 0;
      py = 0;
      request();
    });
  }

  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      if (y > window.innerHeight * 1.2) return;
      scrollShift = y;
      request();
    },
    { passive: true }
  );
}

/** Mosaico diagonal: 4 colunas de miniaturas a 45° que deslizam em sentidos opostos (30s) ao aparecer. */
export function renderEsteira(sectionEl, stageEl, pool) {
  const photos = (pool || []).filter((p) => p && p.src);
  if (!sectionEl || !stageEl) return;
  if (photos.length < ESTEIRA_COLUMNS) {
    sectionEl.hidden = true;
    return;
  }

  sectionEl.hidden = false;
  stageEl.replaceChildren();
  const order = shuffled(photos);
  let cursor = 0;
  for (let c = 0; c < ESTEIRA_COLUMNS; c += 1) {
    const col = createEl("div", `esteira-col esteira-col-${c + 1}`);
    for (let k = 0; k < ESTEIRA_PER_COLUMN; k += 1) {
      const photo = order[cursor % order.length];
      cursor += 1;
      const cell = createEl("div", "esteira-cell");
      cell.append(createImg(photo.src, photo.width, photo.height, false));
      col.append(cell);
    }
    stageEl.append(col);
  }
}
