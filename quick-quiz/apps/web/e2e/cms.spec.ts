import { expect, test } from '@playwright/test';

const email = 'assistant@quickquiz.local';
const password = 'ChangeMe-QuickQuiz-2026!';
const suffix = `E2E${Date.now()}`;
const studentIndex = `SW-${Date.now() % 1_000_000}/2026`;
const csvIndex = `SW-${(Date.now() + 1) % 1_000_000}/2026`;

async function login(page: import('@playwright/test').Page) {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
  await page.getByLabel('Imejl').fill(email);
  await page.getByLabel('Lozinka').fill(password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page.getByRole('heading', { name: 'Pregled' })).toBeVisible();
}

test('unauthenticated CMS access is guarded and login/logout are server-backed', async ({ page }) => {
  await page.goto('/admin/subjects');
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
  await page.getByLabel('Imejl').fill(email);
  await page.getByLabel('Lozinka').fill('wrong password');
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page.getByRole('alert')).toContainText('nisu ispravni');
  await login(page);
  await page.getByRole('button', { name: 'Odjava' }).click();
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
});

test('admin can manage a subject, student, enrollment and CSV roster', async ({ page }) => {
  await login(page);
  const code = suffix.slice(0, 12).toUpperCase();
  await page.getByRole('button', { name: 'Predmeti' }).click();
  await page.getByRole('button', { name: 'Novi predmet' }).click();
  await page.getByLabel('Šifra').fill(code);
  await page.getByLabel('Naziv').fill(`E2E subject ${suffix}`);
  await page.getByRole('button', { name: 'Kreiraj predmet' }).click();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Izmeni' }).first().click();
  await page.getByLabel('Naziv').fill(`Edited ${suffix}`);
  await page.getByRole('button', { name: 'Sačuvaj izmene' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Spisak/ }).click();
  await page.getByRole('button', { name: 'Studenti' }).click();
  await page.getByRole('button', { name: 'Novi student' }).click();
  await page.getByLabel('Broj indeksa').fill(studentIndex);
  await page.locator('#student-first-name').fill('E2E');
  await page.locator('#student-last-name').fill('Student');
  await page.getByRole('button', { name: 'Kreiraj studenta' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Predmeti' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /Spisak/ }).click();
  await page.getByLabel('Dodaj postojećeg studenta').selectOption({ label: `${studentIndex} — E2E Student` });
  await page.getByRole('button', { name: 'Dodaj na spisak' }).click();
  await expect(page.getByText(studentIndex, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ukloni' }).click();
  await page.getByRole('button', { name: 'Ukloni sa spiska' }).click();
  await page.getByRole('button', { name: 'Uvezi CSV' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(`index,firstName,lastName\n${csvIndex},Csv,Student\n,Missing,Index`) });
  await expect(page.getByText('READY', { exact: true })).toBeVisible();
  await expect(page.getByText('INVALID', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Potvrdi uvoz' }).click();
  await expect(page.getByRole('heading', { name: 'Uvoz je završen' })).toBeVisible();
  await page.getByRole('button', { name: 'Završeno' }).click();
  await expect(page.getByText(csvIndex, { exact: true })).toBeVisible();
});

test('admin can author and publish a single-choice question', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Baza pitanja' }).click();
  await page.getByRole('button', { name: 'Novo pitanje' }).click();
  await page.getByLabel('Predmet').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Tekst pitanja').fill(`Which control protects a test account ${suffix}?`);
  await page.getByLabel('Oblast').fill('Authorization');
  await page.getByLabel('Opcija 1').fill('Least privilege');
  await page.getByLabel('Opcija 2').fill('Shared permanent password');
  await page.locator('.correct-control input[type="radio"]').first().check();
  await page.getByRole('button', { name: 'Sačuvaj radnu verziju' }).click();
  await expect(page.getByRole('heading', { name: 'Uređivanje pitanja' })).toBeVisible();
  await page.getByRole('button', { name: 'Objavi' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
});

test('admin can publish a template and schedule a session with a one-time passcode', async ({ page }) => {
  await login(page);
  const templateName = `E2E template ${suffix}`;
  const sessionName = `E2E sitting ${suffix}`;
  await page.getByRole('button', { name: 'Šabloni' }).click();
  await page.getByRole('button', { name: 'Novi šablon' }).click();
  await page.getByLabel('Predmet').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Naziv').fill(templateName);
  await page.getByLabel('Broj').fill('2');
  await page.getByLabel('Poeni po pitanju').fill('2');
  await page.getByRole('button', { name: 'Sačuvaj radnu verziju' }).click();
  await expect(page.getByRole('heading', { name: templateName })).toBeVisible();
  await page.getByRole('button', { name: 'Proveri' }).click();
  await expect(page.getByText('Moguć jedinstven izbor')).toBeVisible();
  await page.getByRole('button', { name: 'Objavi version' }).click();
  await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Testovi' }).click();
  await page.getByRole('button', { name: 'Zakaži test' }).click();
  await page.getByLabel('Predmet').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Objavljeni šablon').selectOption({ label: `${templateName} · v1` });
  await page.getByLabel('Naziv testa').fill(sessionName);
  await page.getByRole('button', { name: 'Kreiraj radnu verziju' }).click();
  await expect(page.getByText('JEDNOKRATNA ŠIFRA')).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('qq:passcode:')).length)).toBe(0);
  await page.getByRole('button', { name: 'Zakaži' }).click();
  await expect(page.getByText('SCHEDULED', { exact: true })).toBeVisible();
  await expect(page.getByText('Candidate revision pools frozen')).toBeVisible();
  await page.getByRole('button', { name: 'Live monitor' }).click();
  await expect(page.getByRole('heading', { name: 'Live session monitor' })).toBeVisible();
  await expect(page.getByLabel('Session monitor summary')).toContainText('eligible');
});
