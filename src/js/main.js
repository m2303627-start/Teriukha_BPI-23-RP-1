import { searchBooks, getBookDetails } from "./api.js";
import { loadState, saveState, upsertBook } from "./storage.js";
import { renderBooks, renderDialog, makeElement } from "./ui.js";
import { DEFAULT_QUERY } from "./config.js";

const $ = selector => document.querySelector(selector);
const state = loadState();
const elements = {
  grid: $("#book-grid"), input: $("#search-input"), status: $("#status-message"),
  title: $("#page-title"), subtitle: $("#page-subtitle"), result: $("#result-label"),
  sort: $("#sort-select"), filter: $("#status-filter"), searchPanel: $("#search-panel"),
  pagination: $("#pagination"), dialog: $("#book-dialog"), dialogContent: $("#dialog-content")
};
let currentView = "catalog", currentBooks = [], currentPage = 1, totalPages = 1;
let activeQuery = DEFAULT_QUERY, debounceTimer, requestController;

function persist() {
  try { saveState(state); updateCounts(); }
  catch { showMessage("Не удалось сохранить данные. Проверьте свободное место в браузере.", true); }
}
function updateCounts() {
  $("#library-count").textContent = state.library.length;
  $("#favorite-count").textContent = state.favorites.length;
  $("#total-count").textContent = state.library.length;
}
function showMessage(message, error = false) {
  elements.status.textContent = message;
  elements.status.classList.toggle("error", error);
}
function getVisibleBooks() {
  let books = currentBooks;
  if (currentView === "library") {
    books = state.library.filter(book => elements.filter.value === "all" || book.status === elements.filter.value);
  } else if (currentView === "favorites") books = state.favorites;
  const sort = elements.sort.value;
  if (sort === "title") books = [...books].sort((a,b) => a.title.localeCompare(b.title, "ru"));
  if (sort === "year-desc") books = [...books].sort((a,b) => (b.year || 0) - (a.year || 0));
  if (sort === "year-asc") books = [...books].sort((a,b) => (a.year || 9999) - (b.year || 9999));
  return books;
}
function draw() {
  renderBooks(elements.grid, getVisibleBooks(), state, {
    open: openBook, favorite: toggleFavorite
  });
  updateCounts();
}
function updateView(view) {
  currentView = view;
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  const catalog = view === "catalog";
  elements.searchPanel.hidden = !catalog;
  elements.filter.hidden = view !== "library";
  elements.sort.hidden = view === "favorites";
  elements.title.textContent = catalog ? "Найдите следующую любимую книгу" : view === "library" ? "Ваша личная библиотека" : "Книги, которые вам понравились";
  elements.subtitle.textContent = catalog ? "Ищите издания в открытом каталоге и сохраняйте их в своей библиотеке." : view === "library" ? "Отслеживайте планы, текущие чтения и завершённые книги." : "Сохранённые книги всегда под рукой.";
  elements.result.textContent = catalog ? `Результаты поиска · ${currentBooks.length}` : view === "library" ? "Моя коллекция" : "Избранное";
  elements.pagination.replaceChildren();
  showMessage("");
  draw();
}
async function runSearch(query = elements.input.value.trim(), page = 1) {
  if (!query) { showMessage("Введите название книги, автора или тему.", true); elements.input.focus(); return; }
  activeQuery = query; currentPage = page;
  if (requestController) requestController.abort();
  requestController = new AbortController();
  elements.grid.replaceChildren();
  const loading = makeElement("div", "loading");
  loading.append(makeElement("div", "spinner"), makeElement("span", "", "Загружаем книги…"));
  elements.grid.append(loading); showMessage("Запрос к Open Library…");
  try {
    const result = await searchBooks(query, page, requestController.signal);
    currentBooks = result.books;
    totalPages = Math.max(1, Math.ceil(result.total / 20));
    elements.result.textContent = `Найдено: ${result.total.toLocaleString("ru-RU")}`;
    showMessage(result.books.length ? "" : "По вашему запросу ничего не найдено.");
    drawPagination();
    draw();
  } catch (error) {
    if (error.name === "AbortError") return;
    currentBooks = []; draw();
    showMessage("Не удалось загрузить каталог. Проверьте подключение к интернету и повторите попытку.", true);
  }
}
function drawPagination() {
  elements.pagination.replaceChildren();
  if (totalPages <= 1) return;
  const addPage = (label, page, active = false, disabled = false) => {
    const button = makeElement("button", `page-button${active ? " active" : ""}`, label);
    button.disabled = disabled; button.addEventListener("click", () => runSearch(activeQuery, page));
    elements.pagination.append(button);
  };
  addPage("Назад", currentPage - 1, false, currentPage === 1);
  const start = Math.max(1, currentPage - 2), end = Math.min(totalPages, start + 4);
  for (let page = start; page <= end; page++) addPage(String(page), page, page === currentPage);
  addPage("Вперёд", currentPage + 1, false, currentPage === totalPages);
}
function toggleFavorite(book) {
  const exists = state.favorites.some(item => item.key === book.key);
  state.favorites = exists ? state.favorites.filter(item => item.key !== book.key) : upsertBook(state.favorites, book);
  persist(); draw();
  if (elements.dialog.open) openBook(book);
}
function addToLibrary(book) {
  state.library = upsertBook(state.library, { ...book, status: "planned", addedAt: new Date().toISOString() });
  persist(); draw();
  if (elements.dialog.open) openBook(book);
}
function updateStatus(book, status) {
  state.library = state.library.map(item => item.key === book.key ? { ...item, status } : item);
  persist(); draw();
}
async function openBook(book) {
  elements.dialogContent.replaceChildren(makeElement("div", "loading", "Загружаем информацию о книге…"));
  elements.dialog.showModal();
  let details = { description: "Описание для этого издания пока отсутствует.", subjects: [], publishers: [], pages: null };
  try { details = await getBookDetails(book.key); }
  catch { details.description = "Дополнительная информация временно недоступна. Основные сведения доступны выше."; }
  renderDialog(elements.dialogContent, book, details, state, {
    add: addToLibrary, favorite: toggleFavorite, status: (item, value) => updateStatus(item, value)
  });
}
document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => updateView(button.dataset.view)));
$("#search-button").addEventListener("click", () => runSearch());
elements.input.addEventListener("keydown", event => { if (event.key === "Enter") runSearch(); });
elements.input.addEventListener("input", () => {
  $("#clear-search").hidden = !elements.input.value;
  clearTimeout(debounceTimer);
  const query = elements.input.value.trim();
  if (query.length >= 3) debounceTimer = setTimeout(() => runSearch(query), 450);
});
$("#clear-search").addEventListener("click", () => { elements.input.value = ""; $("#clear-search").hidden = true; elements.input.focus(); });
elements.sort.addEventListener("change", draw);
elements.filter.addEventListener("change", draw);
$("#dialog-close").addEventListener("click", () => elements.dialog.close());
elements.dialog.addEventListener("click", event => { if (event.target === elements.dialog) elements.dialog.close(); });
window.addEventListener("storage", event => {
  if (event.key) { const fresh = loadState(); state.library = fresh.library; state.favorites = fresh.favorites; draw(); }
});
updateCounts();
runSearch(DEFAULT_QUERY);
