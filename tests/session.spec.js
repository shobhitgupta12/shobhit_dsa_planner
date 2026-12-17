import { test, expect } from '@playwright/test'
import express from 'express'
import { once } from 'node:events'
import { resolve } from 'node:path'
import mongoose from 'mongoose'
import handler from '../api/index.js'
import { Workspace } from '../server/app.js'

test('owner stays signed in on refresh and in a new browser context until logout', async ({
  browser,
  page,
  context,
}) => {
  const key = crypto.randomUUID()
  process.env.PREPOS_OWNER_KEY = key
  process.env.MONGODB_URI =
    'mongodb://127.0.0.1:27017/prepos_test_' + crypto.randomUUID().replaceAll('-', '')
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  const app = express()
  app.get('/api/profile', (_, res) => res.json({}))
  app.all('/api/{*path}', handler)
  app.use(express.static('dist'))
  app.get('/{*path}', (_, res) => res.sendFile(resolve('dist/index.html')))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  let reopened
  try {
    await page.goto(base + '/settings')
    await page.getByRole('button', { name: 'Sign in' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Owner key').fill(key)
    await dialog.getByRole('button', { name: 'Sign in' }).click()
    const logout = (p) => p.getByRole('button', { name: 'Sign out' })
    await expect(logout(page)).toBeVisible()
    expect(
      await page.evaluate(() => [
        localStorage.getItem('prepos-owner'),
        sessionStorage.getItem('prepos-owner'),
      ]),
    ).toEqual([null, null])
    await page.reload()
    await expect(logout(page)).toBeVisible()
    await page.clock.setFixedTime(new Date('2026-12-18T08:00:00Z'))
    await page.goto(base + '/a2z')
    await page.getByRole('link', { name: /College subjects/ }).click()
    await expect(page.locator('.courseRow')).toHaveCount(4)
    await expect(page.getByText('15 credits')).toBeVisible()
    await page.getByRole('button', { name: 'Plan MHN404' }).click()
    const modal = page.getByRole('dialog')
    await expect(modal.getByLabel('Goal', { exact: true }).first()).toHaveValue('Financial Markets')
    await modal.getByRole('button', { name: 'Save changes' }).click()
    await expect(modal).not.toBeVisible()
    await page.reload()
    await page.getByRole('checkbox', { name: 'Financial Markets' }).click()
    await expect(page.locator('.courseRow.scheduled')).toContainText('Completed')
    await page.reload()
    await expect(page.getByRole('checkbox', { name: 'Financial Markets' })).toBeChecked()
    await page
      .locator('.courseRow')
      .filter({ hasText: 'CEE107' })
      .getByRole('button', { name: /Next/ })
      .click()
    await expect(page.locator('.courseRow.scheduled')).toContainText('CEE107')
    await page.goto(base + '/settings')
    const state = await context.storageState()
    expect(
      state.cookies.some(
        (c) =>
          c.name === '__Host-prepos' && c.httpOnly && c.secure && c.expires > Date.now() / 1000 + 86400,
      ),
    ).toBe(true)
    reopened = await browser.newContext({ storageState: state })
    const other = await reopened.newPage()
    await other.goto(base + '/settings')
    await expect(logout(other)).toBeVisible()
    await logout(other).click()
    await expect(other.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  } finally {
    await reopened?.close()
    server.close()
    await Workspace.deleteOne({ _id: 'shobhit' })
    await mongoose.model('OwnerSession').deleteMany({})
    await mongoose.disconnect()
  }
})
