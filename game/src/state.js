// state.js — the colony's best score, kept in the browser between visits.
const KEY = 'mosslight-colony-best';

export function loadBest() {
  try {
    const raw = localStorage.getItem(KEY);
    const value = raw === null ? 0 : Number.parseInt(raw, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // Storage may be unavailable; the game plays on regardless.
  }
}
