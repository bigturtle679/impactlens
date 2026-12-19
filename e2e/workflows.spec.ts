import { test, expect, type Page } from '@playwright/test';
async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBeTruthy();
  if (process.env.CAPTURE) {
    await page.waitForTimeout(900);
    await page.screenshot({ path: '.local/' + name + '.png' });
  }
}
test('demo, selection, impact, groups, isolation and deletion', async ({ page, browser }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByText('No analyses yet')).toBeVisible();
  await capture(page, 'home');
  await page.getByText('Load demo').click();
  await expect(page.locator('h1')).toHaveText('ecommerce-demo');
  const url = page.url();
  await page.reload();
  await expect(page.locator('.preview .react-flow__node').first()).toBeVisible();
  await capture(page, 'dashboard');
  await page.getByText('Open graph').click();
  await page.getByLabel('Find a file').fill('paymentService');
  await page.getByRole('button', { name: 'paymentService.ts' }).click();
  await page.getByLabel('Find a file').clear();
  await expect(page.locator('.inspector>code')).toContainText('paymentService');
  await expect(page.locator('.react-flow__node.direct').first()).toBeVisible();
  await capture(page, 'graph');
  await page.locator('.react-flow__node.direct').first().click();
  await expect(page.locator('.inspector>code')).not.toContainText('paymentService');
  await page.getByRole('button', { name: 'paymentService.ts' }).first().click();
  await page.getByText('Impact report', { exact: true }).click();
  await page.locator('summary').first().click();
  await expect(page.locator('details[open]>code')).toContainText('→');
  await page.getByLabel('Relationship').selectOption('Indirect');
  await expect(page.locator('summary').first()).toContainText('Indirect');
  await capture(page, 'report');
  await page.goto(url);
  await page.getByText(/Inspect group/).click();
  await expect(page.locator('.react-flow__node.circular')).toHaveCount(2);
  await capture(page, 'cycle');
  const other = await browser.newPage();
  await other.goto(url);
  await expect(other.getByRole('alert')).toContainText('unavailable');
  await other.close();
  await page.goto('/history');
  await page.getByLabel('Delete analysis').click();
  await page.getByText('Cancel').click();
  await page.getByLabel('Delete analysis').click();
  await page.getByText('Delete snapshot').click();
  await expect(page.getByText('No analyses yet')).toBeVisible();
  expect(errors).toEqual([]);
});
test('recover from invalid input, upload downloaded demo, export and reopen on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/new');
  const input = page.getByLabel('Repository ZIP');
  const file = { name: 'wrong.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') };
  await input.setInputFiles(file);
  await expect(page.getByRole('alert')).toContainText('Choose a ZIP');
  await input.setInputFiles({ ...file, name: 'wrong.zip' });
  await page.getByText('Analyse repository').click();
  await expect(page.getByRole('alert')).toContainText('Invalid');
  await capture(page, 'upload');
  const download = page.waitForEvent('download');
  await page.getByText('Demo ZIP').click();
  const path = await (await download).path();
  await input.setInputFiles({
    name: 'shop.zip',
    mimeType: 'application/zip',
    buffer: await import('node:fs/promises').then((fs) => fs.readFile(path)),
  });
  await page.getByText('Analyse repository').click();
  await expect(page.locator('h1')).toHaveText('shop');
  await capture(page, 'mobile');
  const saved = page.waitForEvent('download');
  await page.getByText('Export JSON').click();
  expect((await saved).suggestedFilename()).toBe('impactlens.json');
  await page.goto('/history');
  await page.getByText('shop', { exact: false }).first().click();
  await page.getByText('Open graph').click();
  await expect(page.locator('.inspector')).toBeVisible();
  await capture(page, 'mobile-graph');
});

test('interactive example, linked chart, ranking, keyboard navigation and graph layout', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'db.ts' }).click();
  await expect(page.locator('.demoHint')).toContainText('3 affected');
  await capture(page, 'mobile-home');
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByText('Load demo').click();
  const selected = page.locator('.selection code');
  await expect(selected).toHaveText('database.ts');
  await page.getByRole('button', { name: 'Impact', exact: true }).click();
  await page.getByLabel('Search ranked files').fill('paymentService');
  await page.locator('.leader').first().click();
  await expect(selected).toHaveText('paymentService.ts');
  await page.getByText('2 hops', { exact: true }).click();
  await expect(page.locator('.preview .indirect').first()).toBeVisible();
  await page.locator('.preview .direct').first().press('Enter');
  await expect(selected).not.toHaveText('paymentService.ts');
  await page.locator('.recharts-bar-rectangle path').first().click();
  await expect(page.locator('.chip')).toContainText('0 outgoing');
  await expect(page.locator('.leader').first()).toBeVisible();
  await page.locator('.chip').click();
  await expect(page.locator('.leader')).toHaveCount(27);
  await page.keyboard.press('Control+k');
  await page.getByLabel('Search destinations').fill('paymentService');
  await page.keyboard.press('Enter');
  await expect(page.locator('.inspector>code')).toContainText('paymentService.ts');
  await page.getByRole('button', { name: 'Vertical' }).click();
  await expect(page.locator('.canvas .selected .react-flow__handle-bottom')).toBeAttached();
  await page.getByTitle('Highlight direct files').click();
  await expect(page.locator('.canvas')).toHaveAttribute('data-highlight', 'direct');
  await page.getByTitle('Highlight direct files').click();
  const types = page.getByLabel('Include types');
  await types.click();
  await expect(types).toBeChecked();
  await expect(page.locator('.canvas .react-flow__node')).toHaveCount(8);
  await page.goto('/');
  await page.getByText('Load demo').click();
  await expect(page.locator('h1')).toHaveText('ecommerce-demo');
  await page.goto('/history');
  await page.getByLabel('Sort this page').selectOption('Name');
  await page.getByLabel('Filter snapshots on this page').fill('nomatch');
  await page.getByText('No matches · Reset').click();
  await expect(page.locator('.record')).toHaveCount(2);
  expect(errors).toEqual([]);
});
