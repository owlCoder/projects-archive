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
  await page.getByRole('button', { name: 'Create subject' }).click();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByLabel('Name').fill(`Edited ${suffix}`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Roster/ }).click();
  await page.getByRole('button', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel('Student index').fill(studentIndex);
  await page.getByLabel('First name').fill('E2E');
  await page.getByLabel('Last name').fill('Student');
  await page.getByRole('button', { name: 'Create student' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Subjects' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Roster/ }).click();
  await page.getByLabel('Add an existing student').selectOption({ label: `${studentIndex} — E2E Student` });
  await page.getByRole('button', { name: 'Add to roster' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('button', { name: 'Remove from roster' }).click();
  await page.getByRole('button', { name: 'Import CSV' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(`index,firstName,lastName\n${csvIndex},Csv,Student\n,Missing,Index`) });
  await expect(page.getByText('READY', { exact: true })).toBeVisible();
  await expect(page.getByText('INVALID', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import' }).click();
  await expect(page.getByRole('heading', { name: 'Import complete' })).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText(csvIndex, { exact: true })).toBeVisible();
});

test('admin can author and publish a single-choice question', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Question bank' }).click();
  await page.getByRole('button', { name: 'New question' }).click();
  await page.getByLabel('Subject').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Prompt').fill(`Which control protects a test account ${suffix}?`);
  await page.getByLabel('Topic').fill('Authorization');
  await page.getByLabel('Option 1').fill('Least privilege');
  await page.getByLabel('Option 2').fill('Shared permanent password');
  await page.locator('.correct-control input[type="radio"]').first().check();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: 'Question editor' })).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
});

test('admin can publish a template and schedule a session with a one-time passcode', async ({ page }) => {
  await login(page);
  const templateName = `E2E template ${suffix}`;
  const sessionName = `E2E sitting ${suffix}`;
  await page.getByRole('button', { name: 'Exam templates' }).click();
  await page.getByRole('button', { name: 'New template' }).click();
  await page.getByLabel('Subject').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Name').fill(templateName);
  await page.getByLabel('Count').fill('2');
  await page.getByLabel('Points each').fill('2');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('heading', { name: templateName })).toBeVisible();
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.getByText('Feasible unique selection')).toBeVisible();
  await page.getByRole('button', { name: 'Publish version' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Sessions' }).click();
  await page.getByRole('button', { name: 'Schedule exam' }).click();
  await page.getByLabel('Subject').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Published template').selectOption({ label: `${templateName} · v1` });
  await page.getByLabel('Session title').fill(sessionName);
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByText('ONE-TIME PASSCODE')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('qq:passcode:')).length)).toBe(0);
  await page.getByRole('button', { name: 'Schedule' }).click();
  await expect(page.getByText('SCHEDULED', { exact: true })).toBeVisible();
  await expect(page.getByText('Candidate revision pools frozen')).toBeVisible();
  await page.getByRole('button', { name: 'Live monitor' }).click();
  await expect(page.getByRole('heading', { name: 'Live session monitor' })).toBeVisible();
  await expect(page.getByLabel('Session monitor summary')).toContainText('eligible');
});
