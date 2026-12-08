/**
 * A small browser cache for CCEL sections. Sections are sanitized HTML fragments
 * of a few kilobytes, so localStorage is enough: page turns are instant and the
 * last-read sections still open offline.
 *
 * Everything is browser-only and fails soft: a cache miss or a blocked store just
 * means the section is fetched again.
 */

function hasWindow() {
  return typeof window !== "undefined";
}

export function readLocal(key, ttlMs) {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || typeof entry.saved !== "number") return null;
    if (ttlMs && Date.now() - entry.saved > ttlMs) return null;
    return entry.value ?? null;
  } catch {
    return null;
  }
}

export function removeLocal(key) {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage blocked — nothing to clean.
  }
}

/** Every cache key currently stored that starts with `prefix`. */
export function localKeys(prefix) {
  if (!hasWindow()) return [];
  try {
    const keys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}

export function writeLocal(key, value) {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify({ saved: Date.now(), value }));
  } catch {
    // Quota or private mode — caching is optional.
  }
}
