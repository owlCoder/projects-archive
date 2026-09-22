import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const envExample = readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8');
const demoValue = (name: string) => envExample.match(new RegExp(`^${name}="?([^"\\n]+)"?$`, 'm'))?.[1] ?? '';
const email = demoValue('ADMIN_SEED_EMAIL');
const password = demoValue('ADMIN_SEED_PASSWORD');
const suffix = `E2E${Date.now()}`;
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
  await page.getByLabel('Lozinka').fill('pogresna-lozinka');
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page.getByRole('alert')).toContainText('nisu ispravni');
  await login(page);
  await page.getByRole('button', { name: 'Odjava' }).click();
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
});

test('admin can manage a subject and optionally import a closed roster by CSV', async ({ page }) => {
  await login(page);
  const code = suffix.slice(0, 12).toUpperCase();
  await page.getByRole('button', { name: 'Predmeti' }).click();
  await page.getByRole('button', { name: 'Novi predmet' }).click();
  await page.getByLabel('Šifra').fill(code);
  await page.getByLabel('Naziv').fill(`E2E predmet ${suffix}`);
  await page.getByRole('button', { name: 'Kreiraj predmet' }).click();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Izmeni' }).first().click();
  await page.getByLabel('Naziv').fill(`Izmenjen predmet ${suffix}`);
  await page.getByRole('button', { name: 'Sačuvaj izmene' }).click();
  await page.getByText(code, { exact: true }).click();
  await page.getByRole('tab', { name: /spisak/i }).click();
  await page.getByRole('button', { name: 'Uvezi CSV' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from(`index,firstName,lastName\n${csvIndex},Csv,Student\n,Missing,Index`) });
  await expect(page.getByText('Spremno', { exact: true })).toBeVisible();
  await expect(page.getByText('Neispravno', { exact: true })).toBeVisible();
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
  await page.getByLabel('Tekst pitanja').fill(`Koja kontrola štiti test nalog ${suffix}?`);
  await page.getByLabel('Oblast').fill('Autorizacija');
  await page.getByLabel('Opcija 1').fill('Princip najmanjih privilegija');
  await page.getByLabel('Opcija 2').fill('Trajna deljena lozinka');
  await page.locator('.correct-control input[type="radio"]').first().check();
  await page.getByRole('button', { name: 'Sačuvaj radnu verziju' }).click();
  await expect(page.getByRole('heading', { name: 'Uređivanje pitanja' })).toBeVisible();
  await page.getByRole('button', { name: 'Objavi' }).click();
  await expect(page.getByText('Objavljeno', { exact: true }).first()).toBeVisible();
});

test('admin can publish a template and schedule an open session with a one-time passcode', async ({ page }) => {
  await login(page);
  const templateName = `E2E šablon ${suffix}`;
  const sessionName = `E2E test ${suffix}`;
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
  await page.getByRole('button', { name: 'Objavi verziju' }).click();
  await expect(page.getByText('Objavljeno', { exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Testovi' }).click();
  await page.getByRole('button', { name: 'Zakaži test' }).click();
  await page.getByLabel('Predmet').selectOption({ label: 'OIB — Osnove informacione bezbednosti' });
  await page.getByLabel('Objavljeni šablon').selectOption({ label: `${templateName} · v1` });
  await page.getByLabel('Naziv testa').fill(sessionName);
  await expect(page.getByLabel('Način pristupa')).toHaveValue('ALL_ACTIVE_ENROLLMENTS');
  await expect(page.getByText('Nema ručnog unosa studenata')).toBeVisible();
  await page.getByRole('button', { name: 'Kreiraj test' }).click();
  await expect(page.getByText(/ŠIFRA TESTA/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith('qq:passcode:')).length)).toBe(0);
  await page.getByRole('button', { name: 'Zakaži' }).click();
  await expect(page.getByText('Zakazan', { exact: true })).toBeVisible();
  await expect(page.getByText('Skup revizija pitanja je zamrznut')).toBeVisible();
  await page.getByRole('button', { name: 'Praćenje uživo' }).click();
  await expect(page.getByRole('heading', { name: 'Praćenje uživo' })).toBeVisible();
  await expect(page.getByLabel('Sažetak praćenja')).toContainText('evidentirano');
});

test('student can self-register for an open test and appears in the student dossier', async ({ page }) => {
  const index = `OPEN-${Date.now() % 1_000_000}/2026`;
  await page.goto('/');
  await page.getByLabel('Ime', { exact: true }).fill('Maja');
  await page.getByLabel('Prezime', { exact: true }).fill('Testić');
  await page.getByLabel('Broj indeksa').fill(index);
  await page.getByRole('button', { name: 'Pronađi testove' }).click();
  const card = page.locator('.student-session').filter({ hasText: 'OIB – Probni test' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Nastavi' }).click();
  await page.getByLabel('Šifra testa').fill('OIB-PROBA');
  await page.getByRole('button', { name: 'Započni test' }).click();
  await expect(page.locator('.exam-question h1')).toBeVisible();

  await login(page);
  await page.getByRole('button', { name: 'Studenti' }).click();
  await page.getByPlaceholder(/Pretraži po indeksu/).fill(index);
  await expect(page.getByText(index, { exact: true })).toBeVisible();
  await page.getByText(index, { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Maja Testić' })).toBeVisible();
  await expect(page.getByText('OIB', { exact: true })).toBeVisible();
  await expect(page.getByText('OIB – Probni test', { exact: true })).toBeVisible();
});
