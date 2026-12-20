import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseEnv } from 'node:util'
if (!process.env.CI || process.env.TEST_COMPOSE !== 'isolated')
  throw Error('Use only in a fresh disposable CI stack.')
const env = parseEnv(fs.readFileSync('../backend/.env', 'utf8'))
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const page = await browser.newPage({
  baseURL: 'http://localhost:8080',
  viewport: { width: 1366, height: 920 },
})
page.setDefaultTimeout(10000)
page.on('dialog', (dialog) => dialog.accept())
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('401')) errors.push(m.text().slice(0, 150))
})
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const field = (name) => page.locator('[name="' + name + '"]').first()
const fill = (name, value) => field(name).fill(String(value))
const see = (text) => page.getByText(text, { exact: true }).first().waitFor()
const route = async (path, heading) => {
  await page.goto(path)
  await see(heading)
}
fs.mkdirSync('screenshots', { recursive: true })
async function shot(name, mask = false) {
  await page.waitForTimeout(220)
  await page.evaluate(() => document.fonts.ready)
  const masks = mask ? [page.locator('code,input[name="token"],.qr,.toast')] : [page.locator('.toast')]
  await page.screenshot({
    path: 'screenshots/' + name + '.jpg',
    quality: 83,
    type: 'jpeg',
    fullPage: true,
    mask: masks,
  })
  console.log('Verified view', name)
  for (const width of [360, 768, 1366]) {
    await page.setViewportSize({ width, height: 920 })
    await page.waitForTimeout(90)
    const size = await page.evaluate(() => document.documentElement.scrollWidth)
    assert.ok(size <= width, name + ' overflow ' + size + ' at ' + width)
    if (width !== 1366)
      await page.screenshot({
        path: 'screenshots/' + name + '-' + width + '.jpg',
        quality: 75,
        type: 'jpeg',
        fullPage: true,
        mask: masks,
      })
  }
}
async function login(role) {
  await route('/staff', 'Staff sign in')
  await fill('email', role + '@example.test')
  await fill('password', env[role.toUpperCase() + '_PASSWORD'])
  await click('Sign in')
  await page.locator('.desk h1').waitFor()
}
async function checkout(method) {
  await route('/product/5', 'Festive Kurta')
  await click('Buy now')
  await see('Guest checkout')
  if (method === 'Pickup') await shot('checkout')
  await fill('name', 'Demo Guest')
  await fill('phone', '03000000000')
  await field('delivery_method').selectOption(method)
  if (method === 'Delivery') await fill('address', 'Sample street, Kot Addu')
  await page.getByRole('checkbox').check()
  await page.getByRole('checkbox').press('Tab')
  await page.keyboard.press('Enter')
  await page.locator('code').waitFor()
  const token = await page.locator('code').innerText()
  assert.equal(token.length, 48)
  if (method === 'Pickup') await shot('tracking', true)
  await field('token').press('Enter')
  await see('Copy token')
}
async function stock(qty) {
  const r = await page.request.get('/api/products/5')
  assert.equal((await r.json()).quantity, qty)
}
try {
  await route('/', 'Shop now')
  await shot('home')
  await route('/shop', 'Shop the collection')
  await page.reload()
  await page.locator('article').first().waitFor()
  await shot('catalogue')
  await page.getByPlaceholder('Name or SKU').fill('IF-1120')
  await see('1 style')
  await page.getByPlaceholder('Name or SKU').press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'SELECT')
  await page.locator('article a').press('Enter')
  await page.getByRole('heading', { name: 'Sold out' }).waitFor()
  assert.equal(await button('Add to bag').count(), 0)
  await route('/product/2', 'Add to bag')
  await shot('details')
  await click('Add to bag')
  await page.getByLabel('Shopping bag').click()
  await see('Clear bag')
  await page.reload()
  await see('Clear bag')
  await shot('bag')
  await click('Clear bag')
  await route('/visit', 'Directions')
  await shot('visit')
  await route('/staff', 'Staff sign in')
  await fill('email', 'owner@example.test')
  await fill('password', 'incorrect-example')
  await click('Sign in')
  await page.getByRole('alert').waitFor()
  await login('owner')
  await see('Daily revenue · PKR')
  await shot('overview')
  await route('/staff/products', 'Add product')
  await click('Add product')
  for (const [k, v] of Object.entries({
    name: 'Festive Kurta',
    sku: 'FEST-5',
    design_code: 'FEST',
    size: 'M',
    colour: 'Rose',
    online_price: 4000,
    cost_price: 2300,
    opening: 6,
  }))
    await fill(k, v)
  await page.getByRole('checkbox').check()
  await click('Save product')
  await page.locator('img.qr').waitFor()
  await see('Download SVG')
  await field('file').setInputFiles('public/look3.jpg')
  await click('Upload image')
  await page.locator('img.thumb').waitFor()
  await page.locator('img.thumb').evaluate((i) => i.decode())
  await shot('product-editor', true)
  const manual = await page.locator('code').innerText()
  const qr = await page.locator('.qr').evaluate((img) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 410
    canvas.getContext('2d').drawImage(img, 0, 0)
    return canvas.toDataURL()
  })
  await route('/staff/inventory', 'FEST-5')
  await shot('inventory')
  await route('/shop', 'Festive Kurta')
  await page
    .locator('article')
    .filter({ hasText: 'Festive Kurta' })
    .locator('img')
    .evaluate((i) => i.decode())
  assert.ok(
    await page
      .locator('article')
      .filter({ hasText: 'Festive Kurta' })
      .locator('img')
      .evaluate((i) => i.naturalWidth > 100),
  )
  await checkout('Pickup')
  await checkout('Delivery')
  await stock(6)
  await route('/staff/orders', 'Open #3')
  await click('Open #4')
  await click('Cancel order')
  await see('Cancelled')
  await route('/staff/orders', 'Open #3')
  await click('Open #3')
  await click('Confirm order')
  await see('Mark ready')
  await stock(5)
  await shot('order')
  await fill('reference', 'test-pickup')
  await click('Record payment')
  await see('Successful')
  await click('Mark ready')
  await click('Complete handover')
  await see('Completed')
  await route('/staff/workers', 'Add worker')
  await shot('workers')
  await route('/staff/customers', 'Details')
  await shot('customers')
  await click('Sign out')
  await login('worker')
  await page.goto('/staff/reports')
  await see('Scan QR')
  assert.equal(await page.locator('aside nav a').count(), 1)
  await shot('counter')
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new Error('denied')
    }
  })
  await click('Scan QR')
  await page.getByText(/Camera unavailable/).waitFor()
  assert.ok(await field('token').isEnabled())
  await fill('token', manual)
  await click('Look up QR')
  await see('Remove')
  await click('Remove')
  await fill('q', 'FEST-5')
  await click('Find product')
  await page.getByRole('button', { name: /FEST-5/ }).click()
  await see('Remove')
  await click('Remove')
  await page.evaluate(async (data) => {
    const img = new Image()
    img.src = data
    await img.decode()
    const c = document.createElement('canvas')
    c.width = c.height = 410
    const ctx = c.getContext('2d')
    navigator.mediaDevices.getUserMedia = async () => {
      const stream = c.captureStream(10)
      setInterval(() => ctx.drawImage(img, 0, 0), 80)
      return stream
    }
  }, qr)
  await click('Scan QR')
  await page.getByLabel('Agreed price').waitFor()
  await stock(5)
  await page.getByLabel('Agreed price').fill('3700')
  await page.getByRole('checkbox').check()
  await shot('scanned')
  await click('Confirm sale')
  await see('Print receipt')
  await stock(4)
  await shot('receipt')
  await click('Sign out')
  await login('owner')
  await route('/staff/reports', 'Save snapshot')
  await page.waitForTimeout(100)
  await see('PKR 19,700')
  await see('PKR 6,650')
  await shot('reports')
  await route('/staff/sales', 'Open #4')
  await click('Open #4')
  await see('Void sale')
  await page.locator('summary').click()
  await fill('reason', 'Correction')
  await fill('refund_evidence', 'Cash returned to test guest')
  await click('Confirm full void')
  await see('Voided')
  await stock(5)
  assert.deepEqual(errors, [])
  console.log(
    'PASS guest pickup and delivery, cash, generated QR via video, denial, role guard, reports, void, three widths',
  )
} catch (error) {
  console.error('Error at', new URL(page.url()).pathname, errors)
  console.error('UI notice:', (await page.locator('.toast').allTextContents()).join(' ').slice(0, 160))
  throw error
} finally {
  await browser.close()
}
