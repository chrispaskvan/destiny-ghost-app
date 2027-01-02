import { expect, test } from '@playwright/test';
import { mockApi } from './mock-api.js';

const BUNGIE_URL = 'https://www.bungie.net/en/OAuth/Authorize?state=e2e-state';

/** Visit / signed out. Returns the requests made for a sign-in URL. */
async function visitSignedOut(page, respond) {
  const requests = [];

  await mockApi(page);
  await page.route('**/api/users/current', (route) => route.fulfill({ status: 401 }));
  await page.route('**/api/destiny/signIn**', (route) => {
    requests.push(route.request().url());
    return respond(route);
  });
  await page.route('https://www.bungie.net/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Bungie</h1>' }),
  );
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'GUARDIAN' })).toBeEnabled();

  return requests;
}

test('asks for a sign-in URL only when the visitor clicks', async ({ page }) => {
  const requests = await visitSignedOut(page, (route) => route.fulfill({ body: BUNGIE_URL }));

  expect(requests).toHaveLength(0);

  await page.getByRole('button', { name: 'GUARDIAN' }).click();
  await page.waitForURL(BUNGIE_URL);

  expect(requests).toHaveLength(1);
});

test('stays disabled while signing in, until the page is restored', async ({ page }) => {
  // Never answered, so the page stays in the state between click and redirect.
  const requests = await visitSignedOut(page, () => {});
  const signIn = page.locator('main button');

  await signIn.click();
  await expect(signIn).toBeDisabled();
  expect(requests).toHaveLength(1);

  // What the browser fires when Back restores the page from its cache.
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })),
  );
  await expect(signIn).toBeEnabled();
});

test('says so when sign-in cannot start, and lets the visitor retry', async ({ page }) => {
  const requests = await visitSignedOut(page, (route) => route.fulfill({ status: 429 }));
  const signIn = page.getByRole('button', { name: 'GUARDIAN' });

  await signIn.click();
  await expect(page.getByText('Unable to start sign-in')).toBeVisible();
  await expect(signIn).toBeEnabled();

  await signIn.click();
  await expect.poll(() => requests.length).toBe(2);
});
