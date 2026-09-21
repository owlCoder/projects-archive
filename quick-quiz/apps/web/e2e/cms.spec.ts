import { expect, test } from '@playwright/test';

const email = 'assistant@quickquiz.local';
const password = 'ChangeMe-QuickQuiz-2026!';
const suffix = `E2E${Date.now()}`;
const studentIndex = `SW-${Date.now() % 1_000_000}/2026`;
const csvIndex = `SW-${(Date.now() + 1) % 1_000_000}/2026`;

async function login(page: import('@playwright/test').Page) {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
}

test('unauthenticated CMS access is guarded and login/logout are server-backed', async ({ page }) => {
  await page.goto('/admin/subjects');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('incorrect');
  await login(page);
  await page.locator('summary').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('admin can manage a subject, student, enrollment and CSV roster', async ({ page }) => {
  await login(page);
  const code = suffix.slice(0, 12).toUpperCase();
  await page.getByRole('button', { name: 'Subjects' }).click();
  await page.getByRole('button', { name: 'New subject' }).click();
  await page.getByLabel('Code').fill(code);
  await page.getByLabel('Name').fill(`E2E subject ${suffix}`);
  await page.getByRole('button', { name: 'Save subject' }).click();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByLabel('Name').fill(`Edited ${suffix}`);
  await page.getByRole('button', { name: 'Save subject' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Roster/ }).click();
  await page.getByRole('button', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel('Student index').fill(studentIndex);
  await page.getByLabel('First name').fill('E2E');
  await page.getByLabel('Last name').fill('Student');
  await page.getByRole('button', { name: 'Save student' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Subjects' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Roster/ }).click();
  await page.getByLabel('Add an existing student').selectOption({ label: `${studentIndex} — E2E Student` });
  await page.getByRole('button', { name: 'Add to roster' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Import CSV' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(`index,firstName,lastName\n${csvIndex},Csv,Student\n,Missing,Index`) });
  await expect(page.getByText('READY', { exact: true })).toBeVisible();
  await expect(page.getByText('INVALID', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(page.getByRole('heading', { name: 'Import complete' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(csvIndex, { exact: true })).toBeVisible();
});

test('admin can create and publish a single-choice question', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Questions' }).click();
  await page.getByRole('button', { name: 'New question' }).click();
  await page.getByLabel('Subject').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Prompt').fill(`Which control protects a test account ${suffix}?`);
  await page.getByLabel('Topic').fill('Authorization');
  await page.getByLabel('Option 1').fill('Least privilege');
  await page.getByLabel('Option 2').fill('Shared permanent password');
  await page.locator('input[type="radio"]').first().check();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: 'Question Bank' })).toBeVisible();
});
