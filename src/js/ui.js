import { coverUrl } from "./api.js";

export function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderBooks(container, books, state, handlers) {
  container.replaceChildren();
  if (!books.length) {
    const empty = makeElement("div", "empty-state");
    empty.append(makeElement("strong", "", "Здесь пока ничего нет"));
    empty.append(makeElement("span", "", "Измените запрос или добавьте книги из каталога."));
    container.append(empty);
    return;
  }
  for (const book of books) {
    const card = makeElement("article", "book-card");
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `Открыть книгу ${book.title}`);
    const cover = makeElement("div", "cover-wrap");
    if (book.coverId) {
      const img = document.createElement("img");
      img.src = coverUrl(book.coverId);
      img.alt = `Обложка: ${book.title}`;
      img.loading = "lazy";
      img.onerror = () => { img.remove(); cover.append(makeElement("span", "cover-placeholder", "B")); };
      cover.append(img);
    } else cover.append(makeElement("span", "cover-placeholder", "B"));
    const fav = makeElement("button", `favorite-toggle${state.favorites.some(x => x.key === book.key) ? " is-favorite" : ""}`, state.favorites.some(x => x.key === book.key) ? "♥" : "♡");
    fav.type = "button";
    fav.setAttribute("aria-label", "Добавить или убрать из избранного");
    fav.addEventListener("click", event => { event.stopPropagation(); handlers.favorite(book); });
    cover.append(fav);
    card.append(cover);
    card.append(makeElement("h3", "book-title", book.title));
    card.append(makeElement("p", "book-author", book.authors.join(", ") || "Автор не указан"));
    card.append(makeElement("p", "book-meta", [book.year, book.editions ? `${book.editions} изд.` : ""].filter(Boolean).join(" · ") || "Данные уточняются"));
    card.addEventListener("click", () => handlers.open(book));
    card.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); handlers.open(book); } });
    container.append(card);
  }
}

export function renderDialog(container, book, details, state, handlers) {
  container.replaceChildren();
  const layout = makeElement("div", "dialog-layout");
  const cover = document.createElement("img");
  cover.className = "dialog-cover";
  cover.alt = `Обложка: ${book.title}`;
  cover.src = coverUrl(book.coverId, "L") || "";
  if (!book.coverId) cover.hidden = true;
  const info = makeElement("div", "");
  info.append(makeElement("h2", "dialog-title", book.title));
  info.append(makeElement("p", "dialog-author", book.authors.join(", ") || "Автор не указан"));
  const meta = [book.year, details.pages ? `${details.pages} стр.` : "", details.publishers.join(", ")].filter(Boolean).join(" · ");
  info.append(makeElement("p", "book-meta", meta));
  info.append(makeElement("p", "dialog-description", details.description));
  if (details.subjects.length) info.append(makeElement("p", "book-meta", `Темы: ${details.subjects.join(", ")}`));
  layout.append(cover, info);
  container.append(layout);
  const actions = makeElement("div", "dialog-actions");
  const inLibrary = state.library.some(x => x.key === book.key);
  const add = makeElement("button", "button button-primary button-small", inLibrary ? "В библиотеке" : "Добавить в библиотеку");
  add.type = "button"; add.disabled = inLibrary; add.addEventListener("click", () => handlers.add(book));
  const favorite = makeElement("button", "button button-secondary button-small", state.favorites.some(x => x.key === book.key) ? "Убрать из избранного" : "В избранное");
  favorite.type = "button"; favorite.addEventListener("click", () => handlers.favorite(book));
  const status = document.createElement("select");
  status.setAttribute("aria-label", "Статус чтения");
  for (const [value, label] of [["planned","В планах"],["reading","Читаю"],["finished","Прочитано"]]) {
    const option = document.createElement("option"); option.value = value; option.textContent = label; status.append(option);
  }
  const saved = state.library.find(x => x.key === book.key);
  if (saved) status.value = saved.status || "planned";
  status.addEventListener("change", () => handlers.status(book, status.value));
  actions.append(add, favorite, status);
  container.append(actions);
}