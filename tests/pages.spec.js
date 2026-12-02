// The static pages: text timeline and sources and credits (no WebGL needed).
import { test, expect } from '@playwright/test';
import { watchProblems, noProblems, snapshot } from './helpers.js';

const brokenAnchors = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('a[href^="#"]')]
      .map((a) => a.getAttribute('href'))
      .filter((href) => href.length > 1 && !document.getElementById(href.slice(1))),
  );

test('text timeline tells the whole story @mobile', async ({ page }, testInfo) => {
  const problems = watchProblems(page);
  await page.goto('./timeline.html');
  const json = async (file) => (await page.request.get(`./data/${file}.json`)).json();
  const [events, climbers, landmarks] = await Promise.all([json('events'), json('climbers'), json('landmarks')]);
  await expect(page.locator('.tp-event')).toHaveCount(events.length);
  await expect(page.locator('.tp-person')).toHaveCount(climbers.length);
  await expect(page.locator('.tp-event .event-num')).toHaveCount(39);
  expect(await brokenAnchors(page)).toEqual([]);
  // Every link into the map names an event, person or place that exists.
  const ids = { event: events, climber: climbers, place: landmarks };
  const links = await page.locator('a[href^="./#"]').evaluateAll((as) => as.map((a) => a.getAttribute('href').slice(3).split('=')));
  expect(links.length).toBeGreaterThan(100);
  expect(links.filter(([type, id]) => !ids[type]?.some((x) => x.id === decodeURIComponent(id)))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await snapshot(page, testInfo, 'text timeline');
  noProblems(problems);
});

test('sources and credits page credits every photograph @mobile', async ({ page }, testInfo) => {
  const problems = watchProblems(page);
  await page.goto('./credits.html');
  const landmarks = await (await page.request.get('./data/landmarks.json')).json();
  const photos = landmarks.filter((l) => l.photo);
  await expect(page.locator('.tp-photo')).toHaveCount(photos.length);
  for (const l of photos) {
    const row = page.locator('.tp-photo', { hasText: l.name });
    await expect(row.locator(`a[href="${l.photo.licenseUrl}"]`)).toHaveText(l.photo.license);
    await expect(row.locator(`a[href="${l.photo.source}"]`)).toHaveText(l.photo.author);
  }
  await expect(page.locator('#terrain')).toContainText('provided under COPERNICUS by the European Union and ESA');
  // Photos load.
  await page.locator('#photographs').scrollIntoViewIfNeeded();
  await expect
    .poll(() => page.locator('.tp-photo img').evaluateAll((imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length), { timeout: 30_000 })
    .toBe(photos.length);
  expect(await brokenAnchors(page)).toEqual([]);
  await snapshot(page, testInfo, 'credits');
  noProblems(problems);
});
