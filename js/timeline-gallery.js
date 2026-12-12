import { revealWithin } from "./motion.js";

const PAGE_SIZE = 12;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function createEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function formatDate(dateISO, options) {
  return new Date(`${dateISO}T12:00:00`).toLocaleDateString("pt-BR", options);
}

function capitalize(text) {
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

function createPlayOverlay() {
  const wrap = createEl("span", "gallery-play");
  wrap.setAttribute("aria-hidden", "true");
  const badge = createEl("span", "gallery-play-badge");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M5 3.5l7 4.5-7 4.5v-9z");
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  badge.append(svg);
  wrap.append(badge);
  return wrap;
}

// Somente mídia local (CSP img-src 'self'): vídeo/YouTube sem poster local caem no bloco escuro.
function resolveThumbSrc(item) {
  if (item.mediaType === "video" || item.mediaType === "youtube") {
    return item.posterSrc || item.thumbSrc || "";
  }
  return item.thumbSrc || item.src || "";
}

function buildGalleryButton(item, list, index, dateLabel, lightbox) {
  const button = createEl("button", "gallery-item");
  button.type = "button";
  button.dataset.reveal = "settle";
  button.style.setProperty("--col", String(index % 3));
  const kind = item.mediaType === "image" ? "foto" : "vídeo";

  const thumb = createEl("div", "gallery-thumb");
  const thumbSrc = resolveThumbSrc(item);
  if (thumbSrc) {
    const img = createEl("img");
    img.src = thumbSrc;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = item.thumbWidth || item.width || 640;
    img.height = item.thumbHeight || item.height || 480;
    thumb.append(img);
  } else {
    thumb.append(createEl("div", "gallery-no-thumb", "Vídeo da obra"));
  }

  if (item.mediaType === "video" || item.mediaType === "youtube") {
    thumb.append(createPlayOverlay());
  }

  const captionBox = createEl("div", "gallery-caption");
  // Nome acessível = "Abrir foto:" (só leitor de tela) + o texto visível do card (WCAG 2.5.3).
  captionBox.append(createEl("span", "sr-only", `Abrir ${kind}:`));
  if (item.caption) {
    captionBox.append(createEl("span", "gallery-stage", item.caption));
  }
  if (dateLabel) {
    captionBox.append(createEl("span", "gallery-date", dateLabel));
  }

  button.append(thumb, captionBox);
  button.addEventListener("click", () => lightbox.open(list, index, button));
  return button;
}

export function renderTimelineGallery(rootEl, updates, lightbox) {
  const valid = (Array.isArray(updates) ? updates : [])
    .filter((item) => item && ISO_DATE_RE.test(item.dateISO || ""))
    .map((item) => ({
      ...item,
      mediaType: item.mediaType || "image",
      fullCaption:
        (item.caption ? `${item.caption} · ` : "") +
        formatDate(item.dateISO, { day: "numeric", month: "long", year: "numeric" })
    }))
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));

  rootEl.replaceChildren();

  if (!valid.length) {
    const empty = createEl("div", "state-box");
    empty.append(
      createEl("h3", "", "Os primeiros registros da obra chegam em breve."),
      createEl("p", "", "Assim que as fotos e vídeos forem enviados pela igreja, eles aparecerão organizados por ano e mês aqui.")
    );
    rootEl.append(empty);
    return null;
  }

  const byYear = {};
  valid.forEach((item) => {
    const year = item.dateISO.slice(0, 4);
    const month = item.dateISO.slice(0, 7);
    byYear[year] = byYear[year] || {};
    byYear[year][month] = byYear[year][month] || [];
    byYear[year][month].push(item);
  });

  const years = Object.keys(byYear).sort();
  let selectedYear = years[years.length - 1];
  let selectedMonth = null;
  let limit = PAGE_SIZE;
  let focusKey = null;

  const yearsBar = createEl("div", "years-bar");
  const monthsBar = createEl("div", "months-bar");
  const contentBox = createEl("div");
  rootEl.append(yearsBar, monthsBar, contentBox);

  function makeFilterButton(label, className, pressed, key, onClick) {
    const btn = createEl("button", className, label);
    btn.type = "button";
    btn.dataset.filterKey = key;
    btn.setAttribute("aria-pressed", String(pressed));
    btn.addEventListener("click", () => {
      focusKey = key;
      limit = PAGE_SIZE;
      onClick();
      paint();
    });
    return btn;
  }

  function formatCountText(items) {
    const videos = items.filter((i) => i.mediaType === "video" || i.mediaType === "youtube").length;
    const photos = items.length - videos;
    const parts = [];
    if (photos) parts.push(`${photos} ${photos === 1 ? "foto" : "fotos"}`);
    if (videos) parts.push(`${videos} ${videos === 1 ? "vídeo" : "vídeos"}`);
    return parts.join(" e ");
  }

  function paint() {
    yearsBar.replaceChildren();
    monthsBar.replaceChildren();
    contentBox.replaceChildren();

    years.forEach((year) => {
      yearsBar.append(
        makeFilterButton(year, "year-tab", year === selectedYear, `y-${year}`, () => {
          selectedYear = year;
          selectedMonth = null;
        })
      );
    });

    const months = Object.keys(byYear[selectedYear]).sort();
    if (!selectedMonth || !byYear[selectedYear][selectedMonth]) {
      selectedMonth = months[months.length - 1];
    }

    months.forEach((month) => {
      const monthName = capitalize(formatDate(`${month}-15`, { month: "short" }).replace(".", ""));
      const label = `${monthName} · ${byYear[selectedYear][month].length}`;
      monthsBar.append(
        makeFilterButton(label, "month-btn", month === selectedMonth, `m-${month}`, () => {
          selectedMonth = month;
        })
      );
    });

    const items = byYear[selectedYear][selectedMonth];
    const headerLabel = `${capitalize(formatDate(`${selectedMonth}-15`, { month: "long", year: "numeric" }))} · ${formatCountText(items)}`;
    contentBox.append(createEl("p", "month-summary", headerLabel));

    const grid = createEl("div", "gallery-grid");
    items.slice(0, limit).forEach((item, idx) => {
      const dayLabel = formatDate(item.dateISO, { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "").replace(/ de /g, " ");
      grid.append(buildGalleryButton(item, items, idx, dayLabel, lightbox));
    });
    contentBox.append(grid);

    if (items.length > limit) {
      const wrap = createEl("div", "show-more-wrap");
      const moreBtn = createEl("button", "btn btn-inverse", `Mostrar mais (${items.length - limit})`);
      moreBtn.type = "button";
      moreBtn.addEventListener("click", () => {
        limit += PAGE_SIZE;
        focusKey = null;
        paint();
      });
      wrap.append(moreBtn);
      contentBox.append(wrap);
    }

    revealWithin(contentBox);

    if (focusKey) {
      const target = rootEl.querySelector(`[data-filter-key="${focusKey}"]`);
      if (target) target.focus();
    }
  }

  paint();
  return valid[valid.length - 1];
}

export function renderPerspectives(sectionEl, gridEl, navLinkEl, perspectives, lightbox) {
  const list = Array.isArray(perspectives)
    ? perspectives.filter((item) => item && item.src)
    : [];

  if (!list.length) {
    sectionEl.hidden = true;
    if (navLinkEl) navLinkEl.hidden = true;
    return;
  }

  sectionEl.hidden = false;
  if (navLinkEl) navLinkEl.hidden = false;

  const normalized = list.map((item) => ({
    ...item,
    mediaType: "image",
    fullCaption: item.caption || "Perspectiva do projeto"
  }));

  gridEl.replaceChildren();
  normalized.forEach((item, idx) => {
    gridEl.append(buildGalleryButton(item, normalized, idx, "Projeto futuro", lightbox));
  });
  revealWithin(gridEl);
}
