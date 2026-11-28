const DOCS_KEY = "wayline.docs.v1";
const ACTIVE_KEY = "wayline.active.v1";
const SEED_KEY = "wayline.seeded.v1";

export function loadDocs() {
  try {
    const raw = window.localStorage.getItem(DOCS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter((d) => d && d.id)
      .map((d) => ({
        ...d,
        routes: Array.isArray(d.routes) ? d.routes : [],
        annotations: Array.isArray(d.annotations) ? d.annotations : [],
        shapes: Array.isArray(d.shapes) ? d.shapes : [],
      }));
  } catch {
    return null;
  }
}

export function saveDocs(docs) {
  try {
    window.localStorage.setItem(DOCS_KEY, JSON.stringify(docs));
  } catch {
    /* storage full or unavailable */
  }
}

export function loadActiveId() {
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveId(id) {
  try {
    window.localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    /* ignore */
  }
}

/**
 * The sample document is seeded only on the very first visit. The flag keeps it
 * from coming back after the user has deliberately deleted it.
 */
export function loadSeeded() {
  try {
    return window.localStorage.getItem(SEED_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveSeeded() {
  try {
    window.localStorage.setItem(SEED_KEY, "1");
  } catch {
    /* ignore */
  }
}