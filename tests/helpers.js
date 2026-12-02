import { expect } from '@playwright/test';

/** Console errors and failed requests on a page (software-WebGL performance warnings aside). */
export function watchProblems(page) {
  const problems = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels|GL Driver Message/.test(m.text())) problems.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') problems.push(`[${r.status()}] ${r.url()}`);
  });
  return problems;
}

/** Open the map (skipping the intro unless asked) and wait until it is ready. */
export async function openMap(page, { hash = '', intro = false } = {}) {
  if (!intro) await page.addInitScript(() => localStorage.setItem('everest1996.introSeen', '1'));
  const problems = watchProblems(page);
  await page.goto(`./${hash}`);
  await page.waitForFunction(() => window.__everest?.picker.ready, null, { timeout: 180_000 });
  return problems;
}

/** Wait for a step or playback to finish. */
export const idle = (page) =>
  page.waitForFunction(() => !document.getElementById('timeline').classList.contains('is-playing'), null, { timeout: 120_000 });

/** The title of the n-th event in story order (1-based). */
export const eventTitle = (page, n) => page.evaluate((i) => window.__everest.storyEvents[i - 1].event.title, n);

/** Attach a screenshot to the test report for a person to review. */
export async function snapshot(page, testInfo, name) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

export const noProblems = (problems) => expect(problems, problems.join('\n')).toEqual([]);
