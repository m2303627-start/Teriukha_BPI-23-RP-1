import { STORAGE_KEY } from "./config.js";

export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { library: [], favorites: [] };
    const parsed = JSON.parse(raw);
    return {
      library: Array.isArray(parsed.library) ? parsed.library : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : []
    };
  } catch {
    return { library: [], favorites: [] };
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify({
    library: state.library,
    favorites: state.favorites
  }));
}

export function upsertBook(list, book) {
  const index = list.findIndex(item => item.key === book.key);
  if (index >= 0) return list.map((item, i) => i === index ? { ...item, ...book } : item);
  return [...list, book];
}