import test from "node:test";
import assert from "node:assert/strict";
import { loadState, saveState, upsertBook } from "../src/js/storage.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value))
  };
}

test("новое хранилище возвращает пустые списки", () => {
  assert.deepEqual(loadState(memoryStorage()), { library: [], favorites: [] });
});
test("сохранение и восстановление состояния", () => {
  const storage = memoryStorage();
  const state = { library: [{ key: "/works/OL1W", status: "reading" }], favorites: [] };
  saveState(state, storage);
  assert.deepEqual(loadState(storage), state);
});
test("повреждённый JSON безопасно обрабатывается", () => {
  const storage = memoryStorage();
  storage.setItem("bookshelf-v1", "{broken");
  assert.deepEqual(loadState(storage), { library: [], favorites: [] });
});
test("upsertBook добавляет новую книгу", () => {
  const result = upsertBook([], { key: "1", title: "Книга" });
  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Книга");
});
test("upsertBook обновляет существующую запись без дубликата", () => {
  const result = upsertBook([{ key: "1", title: "Старое" }], { key: "1", title: "Новое" });
  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Новое");
});
