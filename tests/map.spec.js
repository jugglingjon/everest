// The 3D map: loading, the story, cards, people, links, weather and the fallback.
import { test, expect } from '@playwright/test';
import { openMap, idle, eventTitle, snapshot, noProblems, watchProblems } from './helpers.js';

const storyTitle = (page) => page.locator('#story-card-title');
const cardTitle = (page) => page.locator('#info-card-title');

test('first visit: intro and content note, then the story @mobile', async ({ page }, testInfo) => {
  const problems = await openMap(page, { intro: true });
  const intro = page.locator('#intro');
  await expect(intro).toBeVisible();
  await expect(intro).toContainText('Content note');
  await expect(intro.locator('a[href="./timeline.html"]')).toHaveCount(1);
  await snapshot(page, testInfo, 'intro');
  await page.locator('.intro__begin').click();
  await expect(intro).toBeHidden();
  await expect(page.locator('#loader')).toHaveClass(/is-done/);
  await expect(storyTitle(page)).toHaveText('The summit push');
  await snapshot(page, testInfo, 'start');
  noProblems(problems);
});

test('Previous and Next step through the story @mobile', async ({ page }) => {
  const problems = await openMap(page);
  const next = page.locator('.story-card__nav .step-nav__btn--next');
  await expect(next).toHaveText(/Start/);
  await next.click();
  await idle(page);
  await expect(storyTitle(page)).toHaveText(await eventTitle(page, 1));
  await expect(page.locator('#announcer')).toHaveText(/^Event 1 of 39, /);
  await next.click();
  await idle(page);
  await expect(storyTitle(page)).toHaveText(await eventTitle(page, 2));
  await page.locator('.story-card__nav .step-nav__btn--prev').click();
  await idle(page);
  await expect(storyTitle(page)).toHaveText(await eventTitle(page, 1));
  // The keyboard does the same.
  await page.keyboard.press('ArrowRight');
  await idle(page);
  await expect(storyTitle(page)).toHaveText(await eventTitle(page, 2));
  noProblems(problems);
});

test('Read more opens the event card, which follows the story; Escape returns focus', async ({ page }, testInfo) => {
  const problems = await openMap(page, { hash: '#t=1996-05-10T13:10' });
  await expect(storyTitle(page)).toHaveText('First to the top');
  const more = page.locator('.story-card__more');
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#info-card')).toBeFocused();
  await expect(cardTitle(page)).toHaveText('First to the top');
  await snapshot(page, testInfo, 'event card');
  const cardNext = page.locator('.info-card__nav .step-nav__btn--next');
  await cardNext.focus();
  await page.keyboard.press('Enter');
  await idle(page);
  await expect(cardTitle(page)).toHaveText('The turnaround time passes');
  await expect(cardNext).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#info-card')).toBeHidden();
  await expect(more).toBeFocused();
  noProblems(problems);
});

test('choosing a person in Teams follows them @mobile', async ({ page }, testInfo) => {
  const problems = await openMap(page);
  await page.locator('#teams-button').click();
  // On phones the open panel covers the story card, so it must be solid.
  if (page.viewportSize().width <= 640) {
    const bg = await page.locator('#teams').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toMatch(/^rgb\(/);
  }
  await page.locator('.teams .person[data-id="rob-hall"]').click();
  // On phones the panel closes so it doesn't cover the card; on wider screens it stays open beside it.
  if (page.viewportSize().width <= 640) await expect(page.locator('#teams')).toBeHidden();
  await expect(cardTitle(page)).toHaveText('Rob Hall');
  await expect(page.locator('#info-card')).toBeFocused();
  await expect(page.locator('button[data-camera="follow"]')).toHaveAttribute('aria-pressed', 'true');
  await snapshot(page, testInfo, 'following Rob Hall');
  // Closing the card goes back to the story camera.
  await page.locator('.info-card__close').click();
  await expect(page.locator('button[data-camera="narrative"]')).toHaveAttribute('aria-pressed', 'true');
  noProblems(problems);
});

test('links open the same event, person or place at the same time', async ({ page }) => {
  const problems = await openMap(page, { hash: '#event=hall-dawn-call' });
  await expect(cardTitle(page)).toHaveText('Hall is still alive');
  await expect(page.locator('.info-card__differ')).toContainText('about 5 a.m.');
  await page.evaluate(() => (location.hash = '#climber=lene-gammelgaard&t=1996-05-10T14:30'));
  await expect(cardTitle(page)).toHaveText('Lene Gammelgaard');
  await expect(page.locator('.info-card__facts')).toContainText('34 in 1996');
  await expect(page.locator('.timeline__clock')).toContainText('14:30');
  await page.evaluate(() => (location.hash = '#place=camp-4'));
  await expect(cardTitle(page)).toHaveText('Camp IV · South Col');
  noProblems(problems);
});

test('the map recovers its colours after the storm (Reset view)', async ({ page }, testInfo) => {
  const problems = await openMap(page);
  await page.locator('button[data-camera="free"]').click();
  // Into the blizzard, then past it, then reset the view.
  await page.evaluate(() => window.__everest.clock.set(Date.parse('1996-05-10T19:00+05:45')));
  await expect.poll(() => page.evaluate(() => window.__everest.scene.fog.far)).toBeLessThan(1e7);
  await snapshot(page, testInfo, 'storm');
  await page.evaluate(() => window.__everest.clock.set(Date.parse('1996-05-13T12:00+05:45')));
  await page.locator('#settings-button').click();
  await page.locator('#reset-view').click();
  await expect.poll(() => page.evaluate(() => window.__everest.scene.fog.near)).toBeGreaterThanOrEqual(1e7);
  noProblems(problems);
});

test('keyboard: skip link first, then controls, then the map', async ({ page }) => {
  const problems = await openMap(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#teams-button')).toBeFocused();
  // The map region exposes its places and markers to assistive technology.
  const snap = await page.locator('#viewport').ariaSnapshot();
  expect(snap).toContain('img "3D view of Mount Everest"');
  expect((snap.match(/- button/g) ?? []).length).toBeGreaterThan(5);
  // Nothing hidden is in the tab order.
  const hidden = await page.evaluate(() =>
    [...document.querySelectorAll('.climber-marker, .map-label, .event-pin')].filter(
      (el) => el.tabIndex >= 0 && (el.classList.contains('is-clustered') || el.classList.contains('is-hidden') || el.offsetParent === null),
    ).length,
  );
  expect(hidden).toBe(0);
  noProblems(problems);
});

test('without WebGL: a message and the text timeline, no 3D download @mobile', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('everest1996.introSeen', '1');
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...rest);
    };
  });
  const problems = watchProblems(page);
  const scripts = [];
  page.on('request', (r) => r.resourceType() === 'script' && scripts.push(r.url()));
  await page.goto('./');
  await expect(page.locator('#loader')).toHaveClass(/is-failed/);
  await expect(page.locator('#loader-text')).toContainText('WebGL 2');
  expect(scripts.filter((u) => /three-|app-/.test(u))).toEqual([]);
  await page.locator('.loader__alt').click();
  await expect(page).toHaveURL(/timeline\.html$/);
  noProblems(problems);
});

test('timeline day labels never overlap @mobile', async ({ page }) => {
  await openMap(page);
  const overlaps = await page.locator('.timeline__day').evaluateAll((days) => {
    const boxes = days.map((d) => d.getBoundingClientRect()).filter((r) => r.width > 0);
    let n = 0;
    for (let i = 1; i < boxes.length; i++) if (boxes[i].left < boxes[i - 1].right + 2) n++;
    return n;
  });
  expect(overlaps).toBe(0);
});
