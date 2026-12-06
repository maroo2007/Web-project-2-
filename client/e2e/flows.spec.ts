import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ADMIN, CURATOR, VISITOR, signIn, signUp, startWelcomeTrail, unique } from './helpers';

// master doc test 27
test('visitor signs up, starts Welcome to the GEM and solves the first step', async ({ page }) => {
  await signUp(page, unique('Explorer'));
  await startWelcomeTrail(page);
  await page.getByLabel('Type the name of the statue').fill('Hanging Obelisk');
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('heading', { name: 'The Hanging Obelisk' })).toBeVisible();
  await expect(page.getByText(/\+\s*150\s*points/)).toBeVisible();
  await page.getByRole('link', { name: 'Back to the trail' }).click();
  await expect(page.locator('.step--solved')).toHaveCount(1);
  await expect(page.locator('.step--open')).toHaveCount(1);
  await expect(page.locator('.trail__score')).toContainText('150');
});

// master doc test 28
test('curator adds an artifact with answers, tests one, and publishes a 3-step trail', async ({ page }) => {
  await signIn(page, CURATOR);
  await expect(page).toHaveURL(/\/staff\/[0-9a-f-]+/);
  await page.getByRole('link', { name: 'Artifacts' }).click();
  const name = unique('Test statue ');
  await page.getByRole('button', { name: 'Add artifact' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Zone', { exact: false }).first().fill('Grand Staircase');
  await dialog.getByRole('button', { name: 'Add artifact' }).click();
  await dialog.getByRole('tab', { name: /accepted answers/i }).click();
  await dialog.getByLabel('Accepted answer 1').fill(name);
  await dialog.getByRole('button', { name: 'Add a name' }).click();
  await dialog.getByLabel('Accepted answer 2').fill('تمثال تجريبي');
  await dialog.getByLabel('Language of answer 2').selectOption('AR');
  await dialog.getByRole('button', { name: 'Save answers' }).click();
  await dialog.getByLabel(/test an answer/i).fill(name.toUpperCase());
  await dialog.getByRole('button', { name: 'Check' }).click();
  await expect(dialog.getByText('Correct', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close dialog' }).click();

  await page.getByRole('link', { name: 'Trails' }).click();
  await page.getByRole('button', { name: 'New trail' }).click();
  await page.getByRole('dialog').getByLabel('Title').fill(unique('E2E trail '));
  await page.getByRole('dialog').getByLabel('Description').fill('A short trail made by the end-to-end test.');
  await page.getByRole('dialog').getByLabel('Badge name').fill('E2E badge');
  await page.getByRole('dialog').getByRole('button', { name: 'Create draft' }).click();
  const builder = page.getByRole('dialog', { name: 'Trail builder' });
  for (let i = 0; i < 3; i++) {
    await builder.getByRole('button', { name: 'Add step' }).click();
    const select = builder.getByLabel(`Artifact for step ${i + 1}`);
    if (i === 0) await select.selectOption({ label: `${name} · Grand Staircase` });
    else await select.selectOption({ index: i + 1 });
    await builder.getByLabel('Riddle').nth(i).fill('A riddle written by the end-to-end test, long enough to pass.');
    await builder.getByLabel('Hint').nth(i).fill('Look up.');
  }
  await builder.getByRole('button', { name: 'Save steps' }).click();
  await expect(page.getByText('Steps saved')).toBeVisible();
  await builder.getByRole('button', { name: 'Publish' }).click();
  await expect(builder.getByText(/^Published/)).toBeVisible();
});

// master doc test 29
test('admin changes a role and deactivates a user, who then cannot sign in', async ({ page, browser }) => {
  const visitorCtx = await browser.newContext();
  const visitor = await visitorCtx.newPage();
  const creds = await signUp(visitor, unique('Leaver'));
  await visitorCtx.close();

  await signIn(page, ADMIN);
  await page.goto('/admin/users');
  await page.getByLabel('Name or email').fill(creds.email);
  const row = page.locator('tr', { hasText: creds.email });
  await expect(row).toBeVisible();
  await row.getByRole('combobox').selectOption('CURATOR');
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(row.getByRole('combobox')).toHaveValue('CURATOR');
  await row.getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(row.getByText('Deactivated')).toBeVisible();

  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto('/signin');
  await p2.getByLabel('Email').fill(creds.email);
  await p2.getByLabel('Password').fill(creds.password);
  await p2.getByRole('button', { name: 'Sign in' }).click();
  await expect(p2.getByRole('alert')).toContainText('deactivated');
  await ctx.close();
});

// master doc test 30
// The seeded leaderboards are full of high scores, so a first solve (150 points) can't reach a top 10.
// The same socket broadcast also feeds the curator's live activity panel, which shows every event,
// so that is where the second window watches for the update.
test('solving a step shows up live in another window without reload', async ({ browser }) => {
  const watcherCtx = await browser.newContext();
  const watcher = await watcherCtx.newPage();
  await signIn(watcher, CURATOR);
  await expect(watcher).toHaveURL(/\/staff\/[0-9a-f-]{36}/);
  const feed = watcher.getByRole('list', { name: 'Latest visitor activity' });
  await expect(feed).toBeVisible();

  const playerCtx = await browser.newContext();
  const player = await playerCtx.newPage();
  const name = unique('Racer');
  await signUp(player, name);
  await startWelcomeTrail(player);
  await player.getByLabel('Type the name of the statue').fill('Hanging Obelisk');
  await player.getByRole('button', { name: 'Check' }).click();
  await expect(player.getByRole('heading', { name: 'The Hanging Obelisk' })).toBeVisible();

  await expect(feed.getByText(name).first()).toBeVisible({ timeout: 15_000 });
  await expect(feed).toContainText('solved a step');
  await watcherCtx.close();
  await playerCtx.close();
});

// master doc test 31
test('@responsive key pages have no WCAG AA violations and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const check = async (path: string) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('canvas').analyze();
    expect(r.violations, `${path}: ${r.violations.map((v) => v.id).join(', ')}`).toEqual([]);
    // nothing may push the page sideways at this viewport
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
  };
  await check('/');
  await check('/museums');
  await check('/museums/grand-egyptian-museum');
  await signIn(page, VISITOR);
  await page.goto('/me');
  await page.getByRole('link', { name: /continue/i }).first().click();
  await page.getByRole('link', { name: 'Open riddle' }).click();
  await expect(page.getByLabel('Type the name of the statue')).toBeVisible();
  await check(new URL(page.url()).pathname);
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await signIn(page, CURATOR);
  await expect(page).toHaveURL(/\/staff\/[0-9a-f-]{36}/);
  await check(new URL(page.url()).pathname);
  expect(errors).toEqual([]);
});
