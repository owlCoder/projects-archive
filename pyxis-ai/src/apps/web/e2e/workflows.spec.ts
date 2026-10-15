import { test, expect, type Page, type APIRequestContext } from '@playwright/test';

const admin = { 'X-Dev-Actor': 'infra-admin' };

async function api(
  request: APIRequestContext,
  path: string,
  body?: unknown,
  method = 'POST',
  headers = admin,
) {
  const response = await request.fetch(`/api/v1${path}`, { method, headers, data: body });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function openForm(page: Page, name: string) {
  const form = page.getByRole('form', { name, exact: true, includeHidden: true });
  await form.waitFor({ state: 'attached' });
  if (!(await form.isVisible())) await page.getByRole('button', { name, exact: true }).click();
  return form;
}

async function fill(page: Page, form: string, values: Record<string, string>, button: string) {
  const section = await openForm(page, form);
  for (const [label, value] of Object.entries(values))
    await section.getByLabel(label, { exact: true }).fill(value);
  const read = button === 'Prikaži predloge';
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/') &&
      (read
        ? response.url().includes('/placement-suggestions')
        : ['POST', 'PUT', 'DELETE'].includes(response.request().method())),
  );
  await section.getByRole('button', { name: button, exact: true }).click();
  const response = await responsePromise;
  expect(response.ok(), await response.text()).toBeTruthy();
  await expect(page.getByTestId('command-notice')).toHaveText(
    read ? 'Predlozi su izračunati.' : 'Promena je sačuvana.',
  );
}

async function select(page: Page, form: string, label: string, value: string) {
  await (await openForm(page, form)).getByLabel(label, { exact: true }).selectOption(value);
}

async function hierarchy(request: APIRequestContext, prefix: string) {
  const regions = await api(request, '/regions', undefined, 'GET');
  const site = await api(request, '/sites', {
    code: prefix,
    name: prefix,
    address: 'Test campus',
    regionId: regions[0].id,
    version: 1,
  });
  await api(request, `/sites/${site.id}/activate`, { version: 1 });
  const facility = await api(request, `/sites/${site.id}/facilities`, {
    code: 'F',
    name: 'Facility',
  });
  const building = await api(request, `/facilities/${facility.id}/buildings`, {
    code: 'B',
    name: 'Building',
  });
  const room = await api(request, `/buildings/${building.id}/rooms`, {
    code: 'R',
    name: 'Room',
    version: 1,
  });
  const zone = await api(request, `/rooms/${room.id}/zones`, {
    code: 'Z',
    name: 'Zone',
    purpose: 'IT',
  });
  return { site, facility, building, room, zone };
}
test('all three modules: site → building → room → zone → rack → reserve → install → move → capacity', async ({
  page,
  request,
}) => {
  page.on('dialog', (dialog) => dialog.accept());
  const stamp = Date.now().toString().slice(-8);
  await page.goto('/regions');
  await fill(
    page,
    'Novi region',
    { 'Kod regiona': `E2E-${stamp}`, 'Naziv regiona': `Test region ${stamp}` },
    'Dodaj region',
  );
  const regions = await api(request, '/regions', undefined, 'GET');
  const region = regions.find((r: { code: string }) => r.code === `E2E-${stamp}`);
  await page.goto('/sites');
  await select(page, 'Kreiranje lokacije', 'Geografski region', region.id);
  await fill(
    page,
    'Kreiranje lokacije',
    {
      'Kod lokacije': `E2E-${stamp}`,
      'Naziv lokacije': `Test site ${stamp}`,
      Adresa: 'Test campus',
    },
    'Kreiraj lokaciju',
  );
  await page.getByRole('link', { name: new RegExp(`Test site ${stamp}`) }).click();
  const siteId = page.url().split('/').at(-1)!;
  await page.getByRole('button', { name: 'Aktiviraj', exact: true }).click();
  await expect(page.getByText('Active', { exact: true })).toBeVisible();
  await select(page, 'Kritičnost lokacije', 'Kritičnost', 'Critical');
  await fill(page, 'Kritičnost lokacije', {}, 'Sačuvaj kritičnost');
  await fill(
    page,
    'Novi kompleks',
    { 'Kod kompleksa': 'F-E2E', 'Naziv kompleksa': 'Test facility' },
    'Dodaj kompleks',
  );
  await fill(
    page,
    'Novi objekat',
    { 'Kod objekta': 'B-E2E', 'Naziv objekta': 'Test building' },
    'Dodaj objekat',
  );
  await select(
    page,
    'Dodela odgovornosti',
    'Identitet osobe',
    'd0000000-0000-0000-0000-000000000001',
  );
  await fill(
    page,
    'Dodela odgovornosti',
    { 'Operativna odgovornost': 'Operations' },
    'Dodaj odgovornu osobu',
  );
  await fill(
    page,
    'Nova verzija plana kontinuiteta',
    {
      'Sažetak plana': 'Continuity v1',
      'Kontakti za oporavak': 'ops@pyxis.test',
      'Postupak oporavka': 'Restore validated snapshot',
    },
    'Objavi novu verziju',
  );
  await expect(page.getByText(/Verzija 1 · Continuity v1/)).toBeVisible();
  await fill(
    page,
    'Nova verzija plana kontinuiteta',
    { 'Sažetak plana': 'Continuity v2' },
    'Objavi novu verziju',
  );
  await expect(page.getByText(/Verzija 2 · Continuity v2/)).toBeVisible();
  await page.getByRole('link', { name: /B-E2E Test building/ }).click();
  await fill(
    page,
    'Nova prostorija',
    { 'Kod prostorije': 'R-E2E', 'Naziv prostorije': 'Test room' },
    'Dodaj prostoriju',
  );
  await page.getByRole('link', { name: /R-E2E Test room/ }).click();
  await select(page, 'Nova operativna zona', 'Namena zone', 'IT');
  await fill(
    page,
    'Nova operativna zona',
    { 'Kod zone': 'Z-E2E', 'Naziv zone': 'Test zone' },
    'Dodaj zonu',
  );
  await page.getByRole('link', { name: /Z-E2E Test zone/ }).click();
  const zoneId = page.url().split('/').at(-1)!;
  await fill(
    page,
    'Novi rack',
    { 'Kod rack-a': 'RACK-E2E-1', 'Naziv rack-a': 'Test rack 1' },
    'Registruj rack',
  );
  await fill(
    page,
    'Novi rack',
    { 'Kod rack-a': 'RACK-E2E-2', 'Naziv rack-a': 'Test rack 2' },
    'Registruj rack',
  );
  const racks = await api(request, `/zones/${zoneId}/racks`, undefined, 'GET');
  const second = racks.find((r: { code: string }) => r.code === 'RACK-E2E-2');
  await page.getByRole('link', { name: /RACK-E2E-1 Test rack 1/ }).click();
  await fill(
    page,
    'Nova U rezervacija',
    { 'Početni U rezervacije': '11', 'Visina rezervacije (U)': '4' },
    'Rezerviši U prostor',
  );
  const reservationPage = await api(
    request,
    `/racks/${racks[0].id}/reservations`,
    undefined,
    'GET',
  );
  await select(page, 'Instalacija opreme', 'Asset opreme', 'a0000000-0000-0000-0000-000000000001');
  await select(
    page,
    'Instalacija opreme',
    'Rezervacija za instalaciju (opciono)',
    reservationPage.items[0].id,
  );
  await fill(page, 'Instalacija opreme', { 'Početni U instalacije': '11' }, 'Instaliraj opremu');
  await expect(page.getByRole('table', { name: 'Vertikalni U raspored' })).toContainText('Zauzeto');
  await fill(
    page,
    'Premeštanje U11–U14',
    { 'ID ciljnog rack-a': second.id, 'Početni U cilja': '5' },
    'Premesti opremu',
  );
  const capacity = await api(request, `/sites/${siteId}/capacity`, undefined, 'GET');
  expect(capacity.occupiedU).toBe(4);
  expect(capacity.totalRackU).toBe(84);
  await page.goto(`/racks/${second.id}`);
  await expect(page.getByRole('table', { name: 'Vertikalni U raspored' })).toContainText('U5');
  const rows = page.getByRole('table', { name: 'Vertikalni U raspored' }).getByRole('row');
  await expect(rows.last()).toContainText('U1');
  await page.screenshot({ path: '../../../.local/e2e/rack-demo.png', fullPage: true });
});
test('zone extensions: limits, aisle, access policy and atomic expansion', async ({
  page,
  request,
}) => {
  page.on('dialog', (dialog) => dialog.accept());
  const model = await hierarchy(request, `EXT-${Date.now().toString().slice(-8)}`);
  await page.goto(`/zones/${model.zone.id}`);
  await fill(
    page,
    'Uslovi zone',
    {
      'Minimalna temperatura (°C)': '18',
      'Maksimalna temperatura (°C)': '26',
      'Minimalna vlažnost (%)': '35',
      'Maksimalna vlažnost (%)': '60',
    },
    'Sačuvaj uslove zone',
  );
  await select(page, 'Oznaka prolaza', 'Hot / cold oznaka', 'Hot');
  await fill(page, 'Oznaka prolaza', {}, 'Sačuvaj oznaku');
  await expect(page.getByText('Hot aisle', { exact: true })).toBeVisible();
  await select(page, 'Pristupna politika', 'Klasa pristupa', 'Controlled');
  await select(page, 'Pristupna politika', 'Dozvoljene uloge (opciono)', 'InfrastructureAdmin');
  await fill(page, 'Pristupna politika', {}, 'Sačuvaj pristup');
  await page.getByLabel('Demo identitet', { exact: true }).selectOption('technician');
  await expect(page.getByRole('alert').first()).toContainText('FORBIDDEN');
  await page.getByLabel('Demo identitet', { exact: true }).selectOption('infra-admin');
  await page.goto(`/buildings/${model.building.id}`);
  await select(page, 'Nacrt proširenja', 'Namena buduće zone', 'IT');
  await fill(
    page,
    'Nacrt proširenja',
    {
      'Kod buduće prostorije': 'EXP-R',
      'Naziv buduće prostorije': 'Expansion room',
      'Kod buduće zone': 'EXP-Z',
      'Naziv buduće zone': 'Expansion zone',
      'Planirana površina (m²)': '100',
    },
    'Sačuvaj nacrt',
  );
  await page.getByRole('button', { name: 'Odobri plan' }).click();
  await page.getByRole('button', { name: 'Primeni plan' }).click();
  await expect(page.getByRole('link', { name: /EXP-R Expansion room/ })).toBeVisible();
});
test('future reservations, suggestions and inactive parent rejection are visible', async ({
  page,
  request,
}) => {
  page.on('dialog', (dialog) => dialog.accept());
  const model = await hierarchy(request, `TIME-${Date.now().toString().slice(-8)}`);
  const rack = await api(request, `/zones/${model.zone.id}/racks`, {
    code: 'TIME-RACK',
    name: 'Future rack',
    heightU: 42,
    weightLimitKg: 800,
    version: 1,
  });
  await page.goto(`/racks/${rack.id}`);
  const from = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  const until = new Date(Date.now() + 90000000).toISOString().slice(0, 16);
  await fill(
    page,
    'Nova U rezervacija',
    {
      'Početni U rezervacije': '1',
      'Visina rezervacije (U)': '4',
      'Od (UTC)': from,
      'Do (UTC)': until,
    },
    'Rezerviši U prostor',
  );
  await expect(page.getByText(/Confirmed · Future/)).toBeVisible();
  await page.getByLabel('Prikaz u trenutku (UTC)').fill(from);
  await expect(page.getByRole('table', { name: 'Vertikalni U raspored' })).toContainText(
    'Rezervisano',
  );
  await page.getByRole('button', { name: 'Prikaži sada' }).click();
  await select(
    page,
    'Izračunavanje predloga',
    'Asset opreme',
    'a0000000-0000-0000-0000-000000000003',
  );
  await fill(page, 'Izračunavanje predloga', {}, 'Prikaži predloge');
  await expect(page.getByText('U5–U6', { exact: true })).toBeVisible();
  await page.goto(`/rooms/${model.room.id}`);
  await page.getByRole('button', { name: 'Deaktiviraj prostoriju' }).click();
  const response = await request.post(`/api/v1/racks/${rack.id}/reservations`, {
    headers: admin,
    data: {
      startU: 21,
      heightU: 1,
      fromUtc: new Date().toISOString(),
      untilUtc: new Date(Date.now() + 3600000).toISOString(),
      requestKey: crypto.randomUUID(),
    },
  });
  expect(response.status()).toBe(409);
  expect((await response.json()).errorCode).toBe('ROOM_INACTIVE');
});
test('two tenant browser sessions show private data and deny cross-tenant known-ID access', async ({
  browser,
  request,
}) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const base = test.info().project.use.baseURL!;
  const pageA = await a.newPage();
  const pageB = await b.newPage();
  await pageA.goto(base + '/sites');
  await pageA.getByLabel('Demo identitet', { exact: true }).selectOption('tenant-a');
  await pageA.getByRole('link', { name: /Moje rezervacije/ }).click();
  await fill(
    pageA,
    'Tenant U rezervacija',
    { 'Početni U': '31', 'Visina (U)': '4' },
    'Rezerviši sopstveni prostor',
  );
  const list = await api(request, '/my/rack-reservations', undefined, 'GET', {
    'X-Dev-Actor': 'tenant-a',
  });
  const id = list.items[0].id;
  await pageB.goto(base + '/sites');
  await pageB.getByLabel('Demo identitet', { exact: true }).selectOption('tenant-b');
  await pageB.getByRole('link', { name: /Moje rezervacije/ }).click();
  await expect(pageB.getByRole('table')).not.toContainText('U31–U34');
  const denied = await request.get(`/api/v1/my/rack-reservations/${id}`, {
    headers: { 'X-Dev-Actor': 'tenant-b', 'X-Tenant-Id': 'a1000000-0000-0000-0000-000000000001' },
  });
  expect(denied.status()).toBe(404);
  await a.close();
  await b.close();
});
