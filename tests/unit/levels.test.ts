import assert from "node:assert/strict";
import test from "node:test";
import { levelForWith, levelProgressWith, type LevelRow } from "../../src/lib/levels-core";

const LEVELS: LevelRow[] = [
  { name: "Новичок", icon: "🌱", min: 0, next: 1000 },
  { name: "Помощник", icon: "🤝", min: 1000, next: 3000 },
  { name: "Организатор", icon: "🚀", min: 3000, next: 9000 },
  { name: "Амбассадор", icon: "🏅", min: 9000, next: 27000 },
  { name: "Легенда школы", icon: "👑", min: 27000, next: null },
];

test("levelForWith выбирает уровень по порогу", () => {
  assert.equal(levelForWith(0, LEVELS).name, "Новичок");
  assert.equal(levelForWith(999, LEVELS).name, "Новичок");
  assert.equal(levelForWith(1000, LEVELS).name, "Помощник");
  assert.equal(levelForWith(8999, LEVELS).name, "Организатор");
  assert.equal(levelForWith(27000, LEVELS).name, "Легенда школы");
  assert.equal(levelForWith(999_999, LEVELS).name, "Легенда школы");
});

test("levelProgressWith считает остаток до следующего уровня", () => {
  const p = levelProgressWith(1500, LEVELS);
  assert.equal(p.level.name, "Помощник");
  assert.equal(p.left, 1500);
  assert.equal(p.percent, 25);
});

test("на максимальном уровне прогресс 100% и остаток 0", () => {
  const p = levelProgressWith(30000, LEVELS);
  assert.equal(p.level.name, "Легенда школы");
  assert.equal(p.percent, 100);
  assert.equal(p.left, 0);
});
