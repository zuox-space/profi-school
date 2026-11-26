import io
p = r"C:\Users\kiryx\OneDrive\Рабочий стол\NewProject\kurpoints\tests\e2e\flows.test.mjs"
s = io.open(p, encoding="utf-8").read()

s = s.replace('''  const available = await s.page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Обменять"));
  assert.ok(available, "для доступной награды есть кнопка «Обменять»");

  // находим форму обмена именно нашей награды по скрытому awardId''',
'''  // ждём, пока витрина отрисуется (dev-сервер может компилировать страницу)
  await s.page.waitForSelector(`input[name="awardId"][value="${award.id}"]`, { timeout: 20_000 });
  const available = await s.page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "Обменять"));
  assert.ok(available, "для доступной награды есть кнопка «Обменять»");

  // находим форму обмена именно нашей награды по скрытому awardId''')

s = s.replace('''  const state = await s.page.evaluate((awardId) => {''',
'''  await s.page.waitForSelector(`input[name="awardId"][value="${award.id}"]`, { timeout: 20_000 }).catch(() => null);
  const state = await s.page.evaluate((awardId) => {''')

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("flows: waits added")