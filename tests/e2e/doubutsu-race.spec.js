import { test, expect } from "@playwright/test";

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

const game = (page, fn) => page.evaluate(fn);

test("動物レース: player name is literal text, persists normally and reaches the race", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/games/doubutsu-race/");
  const nameButton = page.locator('[data-act="playerName"]');
  await nameButton.click();
  const dialog = page.getByRole("dialog", { name: "🏷️ じぶんの なまえ" });
  const input = dialog.getByLabel("なまえ", { exact: true });
  await input.fill("たろう");
  await input.press("Enter");
  await expect(nameButton).toHaveText("🏷️ たろう ✏️");
  await expect(nameButton).toBeFocused();
  await page.locator('[data-act="pickMode:race"]').click();
  await expect(nameButton).toHaveText("🏷️ たろう ✏️");

  await nameButton.click();
  await input.fill("<b>x");
  // The Enter used to commit an IME conversion must not submit the dialog.
  await input.dispatchEvent("keydown", { key: "Enter", code: "Enter", isComposing: true, keyCode: 229 });
  await expect(dialog).toBeVisible();
  // Tapping the button works even if the phone has not finished the conversion yet.
  await input.dispatchEvent("compositionstart");
  await dialog.getByRole("button", { name: "これに する！" }).click();
  await expect(nameButton).toHaveText("🏷️ <b>x ✏️");
  await expect(nameButton.locator("b")).toHaveCount(0);

  await page.reload();
  await expect(nameButton).toHaveText("🏷️ <b>x ✏️");
  expect(await page.evaluate(() => window.__game)).toBeUndefined();
  await nameButton.click();
  await expect(input).toHaveValue("<b>x");
  await input.press("Escape");
  await expect(nameButton).toBeFocused();

  // Debug reads the same ordinary save while exposing the simulation for inspection.
  await page.goto("/games/doubutsu-race/?debug=1");
  await expect(nameButton).toHaveText("🏷️ <b>x ✏️");
  expect(await game(page, () => window.__game.app.race.playerName)).toBe("");
  await page.locator('[data-act="pickMode:race"]').click();
  await expect(nameButton).toHaveText("🏷️ <b>x ✏️");
  await page.locator('[data-act="animalNext"]').click();
  await page.locator('[data-act="startRace"]').click();
  expect(await game(page, () => window.__game.app.race.racers[0].name)).toBe("<b>x");
  await expect(page.locator("#banner")).toHaveText("がんばれ、<b>x！");
  await expect(page.locator("#banner b")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("動物レース: portal → title → animal → course → race with keys → pause → title", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/");
  const card = page.locator('.game-card[data-game="doubutsu-race"]');
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "あそぶ！" }).click();
  await expect(page).toHaveURL(/games\/doubutsu-race\//);

  // Debug mode keeps the save untouched and exposes the app for checks.
  await page.goto("/games/doubutsu-race/?debug=1");
  await page.locator('[data-act="pickMode:race"]').click();
  await page.locator('[data-act="selectAnimal:cat"]').click();
  await expect(page.locator(".animal-detail h3")).toContainText("ねこ");
  await page.locator('[data-act="animalNext"]').click();
  await page.locator('[data-act="selectCourse:jungle"]').click();
  await page.locator('[data-act="setDifficulty:nonbiri"]').click();
  await page.locator('[data-act="startRace"]').click();

  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#ability-name")).toHaveText("とびつき");
  expect(await game(page, () => window.__game.app.race.courseId)).toBe("jungle");

  // Run forward with the keyboard once the countdown is over.
  await expect.poll(() => game(page, () => window.__game.app.race.phase), { timeout: 8_000 }).toBe("go");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1500);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1000);
  await page.keyboard.up("ArrowUp");
  const z = await game(page, () => window.__game.app.race.racers[0].z);
  expect(z).toBeGreaterThan(8);

  // Pause stops the race; resume and quit return to the title.
  await page.keyboard.press("Escape");
  await expect(page.locator(".pause-panel")).toBeVisible();
  const t1 = await game(page, () => window.__game.app.race.time);
  await page.waitForTimeout(500);
  expect(await game(page, () => window.__game.app.race.time)).toBe(t1);
  await page.locator('[data-act="quit"]').click();
  await expect(page.locator(".logo")).toBeVisible();
  expect(errors).toEqual([]);
});

test("動物レース: a finished race shows results and coins (AI drives the player)", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/games/doubutsu-race/?debug=1&start=race&mode=time&course=savanna&animal=cheetah&ai=1&seed=2&skip=80");
  await expect(page.locator(".big-place")).toBeVisible({ timeout: 40_000 });
  await expect(page.locator(".big-place")).toContainText("ゴール");
  await expect(page.locator(".reward-lines")).toContainText("+");
  await page.locator('[data-act="title"]').click();
  await expect(page.locator(".logo")).toBeVisible();
  expect(errors).toEqual([]);
});

test("動物レース: ぜんぶいり アスレチック swaps the action button per event and reaches the goal", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/games/doubutsu-race/?debug=1");
  await page.locator('[data-act="pickMode:race"]').click();
  await page.locator('[data-act="animalNext"]').click();
  await page.locator('[data-act="selectCourse:zenbu"]').click();
  await expect(page.locator(".course-card.on")).toContainText("ぜんぶいり");

  // The AI drives through the car road, the duel and the eating contest.
  const url = "/games/doubutsu-race/?debug=1&start=race&course=zenbu&animal=dog&ai=1&seed=3";
  await page.goto(`${url}&skip=27`);
  await expect(page.locator(".stage-icon")).toHaveCount(14);
  await expect(page.locator("#ability-name")).toHaveText("ターボ", { timeout: 20_000 });
  await expect(page.locator("#ability-name")).toHaveText("けん", { timeout: 30_000 });
  await expect(page.locator("#event-meter-label")).toContainText("もぐもぐ", { timeout: 30_000 });

  await page.goto(`${url}&skip=112`);
  await expect(page.locator(".big-place")).toBeVisible({ timeout: 40_000 });
  expect(errors).toEqual([]);
});

test("動物レース: とんで こいで アスレチック turns the jump button into wings and pedals", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto("/games/doubutsu-race/?debug=1");
  await page.locator('[data-act="pickMode:race"]').click();
  await page.locator('[data-act="animalNext"]').click();
  await page.locator('[data-act="selectCourse:tonde"]').click();
  await expect(page.locator(".course-card.on")).toContainText("とんで こいで");
  await expect(page.locator("#jump-name")).toHaveText("ジャンプ");

  // A person flies: put the player on the clouds and tap the space key.
  await page.goto("/games/doubutsu-race/?debug=1&start=race&mode=free&course=tonde&animal=dog&skip=1");
  await expect.poll(() => game(page, () => window.__game.app.race.phase), { timeout: 8_000 }).toBe("go");
  const place = (move) => page.evaluate((name) => {
    const { race } = window.__game.app;
    const course = race.course;
    const z = name === "bike" ? course.rides[0].z0 + 1 : course.moves.find((m) => m.move === name).z0 + 9;
    Object.assign(race.racers[0], { x: 0, y: 0, z, vx: 0, vy: 0, vz: 0 });
  }, move);
  await place("fly");
  await expect(page.locator("#jump-name")).toHaveText("パタパタ");
  await expect(page.locator("#status-help")).toContainText("ポンポン タップ");
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Space", { delay: 60 });
    await page.waitForTimeout(140);
  }
  expect(await game(page, () => window.__game.app.race.racers[0].y)).toBeGreaterThan(0.5);
  await place("bike");
  await expect(page.locator("#jump-name")).toHaveText("こぐ");
  await expect(page.locator("#ability-name")).toHaveText("こぐ");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Space", { delay: 40 });
  expect(await game(page, () => window.__game.app.race.racers[0].pedal)).toBeGreaterThan(0.2);

  // The AI drives the last part to the goal.
  await page.goto("/games/doubutsu-race/?debug=1&start=race&course=tonde&animal=dog&ai=1&seed=3&skip=68");
  await expect(page.locator(".big-place")).toBeVisible({ timeout: 40_000 });
  expect(errors).toEqual([]);
});
