import { expect, type Page } from '@playwright/test';

// Demo accounts created by `npm run seed` (values from server/.env.example unless overridden).
export const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? 'admin@musequest.app', password: process.env.E2E_ADMIN_PASSWORD ?? 'Admin12345!' };
export const VISITOR = { email: process.env.E2E_VISITOR_EMAIL ?? 'visitor@musequest.app', password: process.env.E2E_VISITOR_PASSWORD ?? 'Visitor12345!' };
export const CURATOR = { email: process.env.E2E_CURATOR_EMAIL ?? 'curator@musequest.app', password: process.env.E2E_CURATOR_PASSWORD ?? 'Curator12345!' };

export const unique = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

export async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto('/signin');
  await page.getByLabel('Email').fill(who.email);
  await page.getByLabel('Password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/signin/);
}

export async function signUp(page: Page, name: string) {
  const email = `${name.toLowerCase()}@e2e.test`;
  const password = 'Visitor12345';
  await page.goto('/signup');
  await page.getByLabel('Display name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.locator('input[autocomplete="new-password"]').first().fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).not.toHaveURL(/\/signup/);
  return { email, password };
}

/** Start the first GEM trail and return the riddle page. */
export async function startWelcomeTrail(page: Page) {
  await page.goto('/museums/grand-egyptian-museum');
  const item = page.locator('.trail-item', { hasText: 'Welcome to the GEM' });
  // wait for the visitor's own state of this trail before choosing start or continue
  const action = item.getByRole('button', { name: 'Start trail' }).or(item.getByRole('link', { name: /continue/i }));
  await action.first().click();
  await expect(page).toHaveURL(/\/me\/quests\//);
  await page.getByRole('link', { name: 'Open riddle' }).click();
  await expect(page.getByLabel('Type the name of the statue')).toBeVisible();
}
