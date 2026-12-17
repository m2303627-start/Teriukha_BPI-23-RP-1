import { API_BASE, PAGE_SIZE } from "./config.js";

export async function searchBooks(query, page = 1, signal) {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    limit: String(PAGE_SIZE),
    fields: "key,title,author_name,first_publish_year,cover_i,edition_count,subject"
  });
  const response = await fetch(`${API_BASE}/search.json?${params}`, {
    signal,
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error(`Ошибка сервера: ${response.status}`);
  const data = await response.json();
  return {
    total: Number(data.numFound || 0),
    books: (data.docs || []).map(normalizeBook)
  };
}

export async function getBookDetails(key, signal) {
  const safeKey = String(key).replace(/[^a-zA-Z0-9/_-]/g, "");
  const response = await fetch(`${API_BASE}${safeKey}.json`, { signal });
  if (!response.ok) throw new Error(`Не удалось загрузить книгу: ${response.status}`);
  const data = await response.json();
  return {
    description: typeof data.description === "string" ? data.description :
      data.description?.value || "Описание для этого издания пока отсутствует.",
    subjects: Array.isArray(data.subjects) ? data.subjects.slice(0, 8) : [],
    publishers: Array.isArray(data.publishers) ? data.publishers.slice(0, 3) : [],
    pages: data.number_of_pages || null
  };
}

export function normalizeBook(doc) {
  return {
    key: doc.key,
    title: doc.title || "Без названия",
    authors: Array.isArray(doc.author_name) ? doc.author_name : [],
    year: doc.first_publish_year || null,
    coverId: doc.cover_i || null,
    editions: doc.edition_count || 0,
    subjects: Array.isArray(doc.subject) ? doc.subject.slice(0, 4) : []
  };
}

export function coverUrl(coverId, size = "M") {
  return coverId ? `https://covers.openlibrary.org/b/id/${Number(coverId)}-${size}.jpg` : "";
}