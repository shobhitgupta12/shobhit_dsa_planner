import { test, expect } from '@playwright/test'
import app from './render-server.js'
import { once } from 'node:events'
let server
test.beforeAll(async () => {
  server = app.listen(4195, '127.0.0.1')
  await once(server, 'listening')
})
test.afterAll(() => {
  server.close()
})
test('saved A2Z page previews and commits only selected rows in the isolated fixture', async ({
  page,
}) => {
  let saved
  await page.route('**/api/workspace', async (route) => {
    if (route.request().method() !== 'PUT') return route.continue()
    saved = route.request().postDataJSON()
    return route.fulfill({ json: { data: saved, revision: 1 } })
  })
  await page.goto('/dsa')
  await page.getByRole('button', { name: 'Sync from TUF' }).click()
  const html =
    '<title>Striver A2Z</title><table>' +
    ['Pattern 1', 'Pattern 2']
      .map(
        (label) =>
          '<tr><td><button role="checkbox" aria-checked="true"></button></td><td><span class="problemLabel">' +
          label +
          '</span></td></tr>',
      )
      .join('') +
    '</table>'
  const modal = page.getByRole('dialog')
  await modal
    .getByLabel('Saved A2Z sheet')
    .setInputFiles({ name: 'example.html', mimeType: 'text/html', buffer: Buffer.from(html) })
  await expect(modal.getByText('2 new matches')).toBeVisible()
  expect(saved).toBeUndefined()
  await modal.getByLabel('Pattern 2', { exact: true }).uncheck()
  await modal.getByRole('button', { name: 'Mark 1 complete' }).click()
  await expect(modal).not.toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Pattern 1', exact: true })).toBeChecked()
  expect(saved.problems.filter((p) => p.done).map((p) => [p.title, p.done])).toEqual([
    ['Pattern 1', 'undated'],
  ])
})
test('daily planner skips named earlier solves and carries a partial set into tomorrow', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-17T09:00:00Z'))
  let saved
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    if (req.method() !== 'PUT') return route.continue()
    const body = req.postDataJSON()
    if (req.url().endsWith('/workspace')) saved = body
    else if (req.url().endsWith('/settings')) saved.settings = body
    else saved.problems = saved.problems.map((p) => (p.id === body.id ? body : p))
    return route.fulfill({ json: { data: saved, revision: 1 } })
  })
  await page.goto('/a2z')
  const rows = page.locator('.assignment')
  await expect(rows).toHaveCount(6)
  await expect(rows.first()).toContainText('Selection Sort')
  await page.getByRole('button', { name: 'Already solved?' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByLabel('#84 Selection Sort').check()
  await modal.getByLabel('#85 Bubble Sort').check()
  await modal.getByRole('button', { name: 'Skip 2 solved' }).click()
  await expect(rows.first()).toContainText('#86')
  await expect(rows.last()).toContainText('#91')
  await rows.first().getByRole('checkbox').click()
  await expect(page.getByText('1 of 6 completed')).toBeVisible()
  await page.getByRole('button', { name: 'Edit targets' }).click()
  await modal.getByLabel('Vacation weekday').fill('4')
  await modal.getByRole('button', { name: 'Save changes' }).click()
  await expect(rows).toHaveCount(4)
  await page.locator('.queueDates button').nth(5).click()
  await expect(rows).toHaveCount(7)
  await expect(rows.first().getByRole('checkbox')).toBeDisabled()
  await page.clock.setFixedTime(new Date('2026-12-18T09:00:00Z'))
  await page.route('**/api/workspace', (route) => route.fulfill({ json: { data: saved, revision: 1 } }))
  await page.goto('/a2z')
  await expect(rows.first()).toContainText('#87')
})
for (const width of [1440, 390, 768]) {
  test('production pages at ' + width, async ({ page }, testInfo) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 940 })
    for (const path of [
      '/',
      '/projects',
      '/dsa',
      '/a2z',
      '/roadmap',
      '/planner',
      '/cs',
      '/sql-ai',
      '/revisions',
      '/analytics',
      '/settings',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      if (path === '/sql-ai') {
        await expect(page.getByRole('checkbox')).toHaveCount(12)
        await expect(page.getByRole('button', { name: /Machine learning/ })).toBeVisible()
      }
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: testInfo.outputPath((path.slice(1) || 'dashboard') + '.png'),
        animations: 'disabled',
      })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
        width,
      )
    }
    expect(errors).toEqual([])
  })
}
