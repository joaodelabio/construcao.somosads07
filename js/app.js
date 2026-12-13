import { loadSiteData } from "./data-loader.js";
import { createLightboxController } from "./media-lightbox.js";
import { renderTimelineGallery, renderPerspectives } from "./timeline-gallery.js";
import { renderContributionBox } from "./contribution-box.js";
import { initMapFacade } from "./embed-facade.js";
import { initMotion, revealWithin } from "./motion.js";
import { collectPhotoPool, renderHeroCollage, renderEsteira } from "./showcase.js";

const PENDING_MARKER = "[PENDENTE DE PREENCHIMENTO]";
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatFullDate(iso) {
  if (!ISO_DATE_RE.test(iso || "")) return "";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function isSafeHttpsUrl(url) {
  if (!url || String(url).includes(PENDING_MARKER)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function createEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function renderHistory(history) {
  const sectionsEl = document.getElementById("history-sections");
  const listEl = document.getElementById("history-milestones");

  if (sectionsEl) {
    sectionsEl.replaceChildren();
    const sections = history && Array.isArray(history.sections) ? history.sections : [];
    if (sections.length) {
      sections.forEach((sec) => {
        const article = createEl("article", "about-block");
        article.dataset.reveal = "rise";
        if (sec.title) {
          article.append(createEl("h3", "about-block-title", sec.title));
        }
        const paragraphs = Array.isArray(sec.paragraphs) && sec.paragraphs.length ? sec.paragraphs : [sec.body];
        paragraphs.forEach((text) => {
          article.append(createEl("p", "about-block-body", text || PENDING_MARKER));
        });
        sectionsEl.append(article);
      });
    } else {
      sectionsEl.append(createEl("p", "history-summary", (history && history.summary) || PENDING_MARKER));
    }
  }

  const photo = history && history.image;
  const photoFigure = document.getElementById("history-photo");
  if (photoFigure) {
    const ok = photo && typeof photo.src === "string" && photo.src.startsWith("assets/");
    photoFigure.hidden = !ok;
    if (ok) {
      const img = document.getElementById("history-photo-img");
      img.src = photo.src;
      img.alt = photo.alt || "";
      if (photo.width) img.width = photo.width;
      if (photo.height) img.height = photo.height;
      document.getElementById("history-photo-caption").textContent = photo.caption || "";
    }
  }

  listEl.replaceChildren();
  const milestones = history && Array.isArray(history.milestones) ? history.milestones : [];
  listEl.hidden = !milestones.length;
  milestones.forEach((item) => {
    const li = createEl("li", "milestone-item");
    li.append(createEl("span", "milestone-period", item.periodLabel || PENDING_MARKER));

    const body = createEl("div");
    body.append(
      createEl("h3", "milestone-title", item.title || PENDING_MARKER),
      createEl("p", "milestone-desc", item.summary || PENDING_MARKER)
    );
    li.append(body);
    listEl.append(li);
  });
}

function configureExternalLink(linkEl, url, stateEl, activeLabel) {
  if (isSafeHttpsUrl(url)) {
    linkEl.href = url;
    linkEl.target = "_blank";
    linkEl.rel = "noopener noreferrer";
    linkEl.removeAttribute("aria-disabled");
    if (stateEl) stateEl.textContent = activeLabel || "";
  } else {
    linkEl.href = "#local";
    linkEl.removeAttribute("target");
    linkEl.removeAttribute("rel");
    linkEl.setAttribute("aria-disabled", "true");
    if (stateEl) stateEl.textContent = "[PENDENTE]";
  }
}

function renderLocationAndSocial(location, social, identity) {
  const address = (location && location.addressLine) || PENDING_MARKER;
  document.getElementById("location-address").textContent = address;
  document.getElementById("meta-address").textContent = address;

  const mapsLink = document.getElementById("location-maps-link");
  if (isSafeHttpsUrl(location && location.mapsUrl)) {
    mapsLink.href = location.mapsUrl;
    mapsLink.target = "_blank";
    mapsLink.rel = "noopener noreferrer";
    mapsLink.removeAttribute("aria-disabled");
  } else {
    mapsLink.href = "#local";
    mapsLink.setAttribute("aria-disabled", "true");
  }

  initMapFacade(
    document.getElementById("map-facade"),
    location && location.embedUrl,
    identity && identity.name
  );

  configureExternalLink(
    document.getElementById("social-instagram"),
    social && social.instagramUrl,
    document.getElementById("social-instagram-state"),
    (identity && identity.socialHandle) || "Abrir"
  );

  const youtubeHandle =
    social && typeof social.youtubeUrl === "string" && social.youtubeUrl.includes("/@")
      ? "@" + social.youtubeUrl.split("/@")[1].replace(/\/.*$/, "")
      : "Canal oficial";

  configureExternalLink(
    document.getElementById("social-youtube"),
    social && social.youtubeUrl,
    document.getElementById("social-youtube-state"),
    youtubeHandle
  );
}

function renderIdentity(identity) {
  if (!identity) return;
  const name = identity.name || "ADS Quadra 7";
  const campaign = identity.campaignTitle || "Ampliação do Templo";
  const handle = identity.socialHandle || "@somosads7";

  document.getElementById("header-name").textContent = name;
  document.getElementById("header-campaign").textContent = campaign;
  document.getElementById("footer-name").textContent = name;
  document.getElementById("footer-handle").textContent = handle;
  document.getElementById("meta-handle").textContent = handle;

  if (identity.logoSrc) {
    document.getElementById("header-logo").src = identity.logoSrc;
    document.getElementById("history-logo").src = identity.logoSrc;
    document.getElementById("footer-logo").src = identity.logoSrc;
  }
}

async function init() {
  const lightbox = createLightboxController(document.getElementById("media-lightbox"));
  const timelineRoot = document.getElementById("timeline-root");
  const heroMosaic = document.getElementById("hero-mosaic");
  initMotion();

  try {
    const data = await loadSiteData("assets/data/site.json");
    renderIdentity(data.identity);
    const photoPool = collectPhotoPool(data.hero, data.updates);
    renderHeroCollage(heroMosaic, data.hero, photoPool);
    renderEsteira(document.getElementById("esteira"), document.getElementById("esteira-stage"), photoPool);
    renderHistory(data.history);

    const latestUpdate = renderTimelineGallery(timelineRoot, data.updates, lightbox);
    const lastUpdateEl = document.getElementById("meta-last-update");
    const subtitleEl = document.getElementById("timeline-subtitle");

    const realUpdates = (data.updates || [])
      .filter((u) => u && !u.isPlaceholder && ISO_DATE_RE.test(u.dateISO || ""))
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
    const latestReal = realUpdates[realUpdates.length - 1] || null;
    const allPlaceholder =
      Array.isArray(data.updates) &&
      data.updates.length > 0 &&
      data.updates.every((u) => u && u.isPlaceholder === true);

    const siteUpdatedFormatted = formatFullDate(data.meta && data.meta.siteUpdatedISO);
    if (siteUpdatedFormatted) {
      lastUpdateEl.textContent = siteUpdatedFormatted;
    } else if (latestReal) {
      lastUpdateEl.textContent = formatFullDate(latestReal.dateISO);
    } else {
      lastUpdateEl.textContent = "Aguardando publicação";
    }

    if (allPlaceholder || !latestUpdate) {
      subtitleEl.textContent = "Acompanhe, em ordem cronológica, cada etapa da ampliação do templo.";
    } else if (latestReal) {
      subtitleEl.textContent =
        `Último registro publicado em ${formatFullDate(latestReal.dateISO)}. Escolha o ano e o mês para acompanhar as fotos e vídeos.`;
    }

    renderPerspectives(
      document.getElementById("projeto"),
      document.getElementById("perspectives-grid"),
      document.getElementById("nav-projeto-link"),
      data.perspectives,
      lightbox
    );

    renderContributionBox(data.contribution);
    renderLocationAndSocial(data.location, data.social, data.identity);
    revealWithin(document);
  } catch (err) {
    console.error("[site] falha ao montar a página:", err);
    heroMosaic.replaceChildren();
    const errBox = createEl("div", "state-box");
    errBox.append(
      createEl("h3", "", "Não foi possível carregar os registros agora."),
      createEl("p", "", "Recarregue a página em instantes para tentar novamente.")
    );
    timelineRoot.replaceChildren(errBox);
    document.getElementById("meta-last-update").textContent = "Indisponível";
  }
}

init();
