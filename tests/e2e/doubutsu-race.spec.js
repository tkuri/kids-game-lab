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
