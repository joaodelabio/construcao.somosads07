const PENDING_MARKER = "[PENDENTE DE PREENCHIMENTO]";
const ALLOWED_MAP_ORIGINS = [
  "https://www.google.com/maps",
  "https://maps.google.com/"
];

function isValidMapEmbed(url) {
  if (!url || String(url).includes(PENDING_MARKER)) return false;
  return ALLOWED_MAP_ORIGINS.some((prefix) => String(url).startsWith(prefix));
}

export function initMapFacade(facadeEl, embedUrl, churchName) {
  const textEl = facadeEl.querySelector("#map-facade-text");
  const loadBtn = facadeEl.querySelector("#map-load-btn");

  if (!isValidMapEmbed(embedUrl)) {
    textEl.textContent = "O mapa interativo será habilitado assim que o endereço e o link oficial da igreja forem cadastrados.";
    loadBtn.disabled = true;
    loadBtn.textContent = "Aguardando endereço oficial";
    return;
  }

  loadBtn.disabled = false;
  loadBtn.textContent = "Carregar mapa interativo";

  loadBtn.addEventListener("click", () => {
    const iframe = document.createElement("iframe");
    iframe.className = "map-iframe";
    iframe.src = embedUrl;
    iframe.title = `Mapa de localização de ${churchName || "ADS Quadra 7"}`;
    iframe.loading = "lazy";
    iframe.referrerPolicy = "no-referrer";
    facadeEl.replaceChildren(iframe);
  });
}
