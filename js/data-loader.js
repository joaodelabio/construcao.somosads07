const EMPTY_DATA = Object.freeze({
  meta: {},
  identity: {},
  hero: [],
  history: { summary: "", sections: [], milestones: [] },
  updates: [],
  perspectives: [],
  contribution: {},
  location: {},
  social: {}
});

export async function loadSiteData(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Falha ao carregar conteúdo (${response.status})`);
  }
  const raw = await response.json();
  if (!raw || typeof raw !== "object") {
    throw new Error("Formato inválido de dados");
  }
  return {
    meta: raw.meta && typeof raw.meta === "object" ? raw.meta : EMPTY_DATA.meta,
    identity: raw.identity && typeof raw.identity === "object" ? raw.identity : EMPTY_DATA.identity,
    hero: Array.isArray(raw.hero) ? raw.hero : EMPTY_DATA.hero,
    history: raw.history && typeof raw.history === "object" ? raw.history : EMPTY_DATA.history,
    updates: Array.isArray(raw.updates) ? raw.updates : EMPTY_DATA.updates,
    perspectives: Array.isArray(raw.perspectives) ? raw.perspectives : EMPTY_DATA.perspectives,
    contribution: raw.contribution && typeof raw.contribution === "object" ? raw.contribution : EMPTY_DATA.contribution,
    location: raw.location && typeof raw.location === "object" ? raw.location : EMPTY_DATA.location,
    social: raw.social && typeof raw.social === "object" ? raw.social : EMPTY_DATA.social
  };
}
