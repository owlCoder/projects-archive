import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

const admin = { 'X-Dev-Actor': 'infra-admin' };

const rackOne = '60000000-0000-0000-0000-000000000001';

const rackTwo = '60000000-0000-0000-0000-000000000002';

async function receive(request: APIRequestContext, code: string) {
  const response = await request.post('/api/v1/assets', {
    headers: admin,
    data: {
      code,
      name: code,
      type: 'Server',
      serialNumber: code,
      heightU: 4,
      weightKg: 120,
      allowedPurposes: ['IT', 'Mixed'],
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function form(page: Page, name: string) {
  const element = page.getByRole('form', { name, exact: true, includeHidden: true });
  await element.waitFor({ state: 'attached' });
  if (!(await element.isVisible())) await page.getByRole('button', { name, exact: true }).click();
  return element;
}

async function submit(page: Page, name: string, button: string, values: Record<string, string>) {
  const element = await form(page, name);
  for (const [label, value] of Object.entries(values))
    await element.getByLabel(label, { exact: true }).fill(value);
  const pending = page.waitForResponse(
    (r) => r.url().includes('/api/v1/') && ['POST', 'PUT', 'DELETE'].includes(r.request().method()),
  );
  await element.getByRole('button', { name: button, exact: true }).click();
  const response = await pending;
  expect(response.ok(), await response.text()).toBeTruthy();
  await expect(page.getByTestId('command-notice')).toHaveText('Promena je sačuvana.');
}
test('equipment receipt, installation, commission, movement, retirement and history', async ({
  page,
  request,
}) => {
  page.on('dialog', (d) => d.accept());
  const code = 'UI-' + Date.now();
  await page.goto('/assets');
  const receipt = await form(page, 'Nova oprema');
  await receipt.getByLabel('Tip opreme', { exact: true }).selectOption('Server');
  await receipt.getByLabel('Kompatibilna namena', { exact: true }).selectOption('IT');
  await submit(page, 'Nova oprema', 'Primi opremu', {
    'Inventarski kod': code,
    'Naziv opreme': code,
    'Serijski broj': code,
    'Visina opreme (U)': '4',
    'Masa opreme (kg)': '120',
  });
  await page.getByRole('link', { name: new RegExp(code) }).click();
  const install = await form(page, 'Instalacija opreme');
  await install.getByLabel('Ciljni rack', { exact: true }).selectOption(rackTwo);
  await submit(page, 'Instalacija opreme', 'Instaliraj opremu', { 'Početni U': '31' });
  const operational = await form(page, 'Operativni status');
  await operational.getByLabel('Novi operativni status').selectOption('Operational');
  await submit(page, 'Operativni status', 'Sačuvaj status opreme', {});
  const move = await form(page, 'Premeštanje opreme');
  await move.getByLabel('Novi rack', { exact: true }).selectOption(rackOne);
  await submit(page, 'Premeštanje opreme', 'Premesti uređaj', { 'Nova početna U pozicija': '31' });
  await submit(page, 'Povlačenje opreme', 'Povuci opremu', {
    'Razlog povlačenja': 'Retired in UI test',
  });
  await submit(page, 'Dekomisija opreme', 'Potvrdi dekomisiju', {
    'Razlog dekomisije': 'Disposed in UI test',
  });
  await page.getByRole('tab', { name: 'Istorija', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Istorija životnog ciklusa' })).toContainText(
    'Decommissioned',
  );
  const id = page.url().split('/').at(-1);
  const detail = await request.get(`/api/v1/assets/${id}`, { headers: admin });
  expect((await detail.json()).location).toBeNull();
});
test('server components and RMA shipping and return use the real lifecycle', async ({
  page,
  request,
}) => {
  page.on('dialog', (d) => d.accept());
  const asset = await receive(request, 'RMA-UI-' + Date.now());
  await page.goto(`/assets/${asset.id}`);
  await page.getByRole('tab', { name: 'Komponente', exact: true }).click();
  const component = await form(page, 'Nova komponenta');
  await component.getByLabel('Vrsta komponente').selectOption('Gpu');
  await submit(page, 'Nova komponenta', 'Dodaj komponentu', {
    'Slot komponente': 'GPU-01',
    'Naziv komponente': 'Compute GPU',
    'Serijski broj komponente': 'GPU-' + Date.now(),
    Količina: '1',
  });
  await expect(page.getByRole('table', { name: 'Komponente servera' })).toContainText(
    'Compute GPU',
  );
  await page.getByRole('tab', { name: 'Životni ciklus', exact: true }).click();
  const install = await form(page, 'Instalacija opreme');
  await install.getByLabel('Ciljni rack').selectOption(rackTwo);
  await submit(page, 'Instalacija opreme', 'Instaliraj opremu', { 'Početni U': '25' });
  await page.getByRole('tab', { name: 'RMA', exact: true }).click();
  await submit(page, 'Novi RMA zahtev', 'Otvori RMA', {
    'RMA referenca': 'RMA-' + Date.now(),
    'Opis kvara': 'GPU fault',
  });
  await page.getByRole('button', { name: 'Pošalji na servis', exact: true }).click();
  await expect(page.locator('.page-heading')).toContainText('InRepair');
  await submit(page, 'Rezultat RMA', 'Evidentiraj povrat', {
    'Rezultat servisa': 'Repaired and tested',
  });
  await expect(page.locator('.page-heading')).toContainText('Received');
  await expect(page.getByRole('tabpanel')).toContainText('Resolved');
});
test('CSV import previews quoted rows and commits the complete batch', async ({ page }) => {
  const stamp = Date.now();
  await page.goto('/assets');
  await page.getByRole('button', { name: 'Bulk import', exact: true }).click();
  const csv = `code,name,type,serialNumber,heightU,weightKg,allowedPurposes\nCSV-${stamp}-1,"Server, one",Server,SN-${stamp}-1,2,30,IT\nCSV-${stamp}-2,Storage two,StorageDevice,SN-${stamp}-2,2,25,IT;Storage\n`;
  await page
    .getByLabel('CSV fajl')
    .setInputFiles({ name: 'assets.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('table', { name: 'Pregled CSV uvoza' })).toContainText('Server, one');
  await page.getByRole('button', { name: 'Uvezi 2 uređaja', exact: true }).click();
  await expect(page.getByText('Uvezeno uređaja: 2.', { exact: true })).toBeVisible();
  await page.getByLabel('Pretraga opreme', { exact: true }).fill(`CSV-${stamp}`);
  await expect(page.getByRole('table', { name: 'Inventar opreme' }).getByRole('row')).toHaveCount(
    3,
  );
});
test('inventory layout stays usable at desktop and mobile widths', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/sites');
  await expect(page.getByRole('table', { name: 'Lokacije data centra' })).toBeVisible();
  await page.screenshot({
    path: '../../../.local/e2e/sites-redesign.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.goto('/assets');
  await expect(page.getByRole('table', { name: 'Inventar opreme' })).toContainText('Server');
  await page.screenshot({
    path: '../../../.local/e2e/assets-redesign.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { name: 'Oprema', exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
  await page.screenshot({
    path: '../../../.local/e2e/assets-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
});

test('review metadata edits preserve every allowed purpose', async ({ page, request }) => {
  const asset = await receive(request, 'META-REVIEW-' + Date.now());
  await page.goto(`/assets/${asset.id}`);
  await submit(page, 'Podaci opreme', 'Sačuvaj podatke opreme', {
    'Naziv opreme': 'Renamed server',
  });
  const response = await request.get(`/api/v1/assets/${asset.id}`, { headers: admin });
  const saved = (await response.json()).asset;
  expect(saved.name).toBe('Renamed server');
  expect(saved.allowedPurposes).toEqual(['IT', 'Mixed']);
});
test('review root tenant navigation waits for loaded permissions', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('pyxis-demo-actor', 'tenant-a'));
  await page.route('**/api/me', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  await page.goto('/');
  await expect(page).toHaveURL(/\/my\/reservations$/);
  await expect(
    page.getByRole('heading', { name: 'Moje rack rezervacije', exact: true }),
  ).toBeVisible();
});
