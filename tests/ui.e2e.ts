import { chromium, expect, test as base, type Locator, type Page } from '@playwright/test'

type Diagnostics = { errors: string[]; warnings: string[] }

const test = base.extend<{ diagnostics: Diagnostics }>({
  diagnostics: [async ({ page }, use, testInfo) => {
    const errors: string[] = []
    const warnings: string[] = []
    page.on('pageerror', (error) => errors.push(`JavaScript: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`Console: ${message.text()}`)
      if (message.type() === 'warning') warnings.push(message.text())
    })
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (url.origin === testInfo.project.use.baseURL && response.status() >= 400) {
        errors.push(`HTTP ${response.status()}: ${url.pathname}`)
      }
    })
    await use({ errors, warnings })
    await testInfo.attach('Browser diagnostics', {
      contentType: 'application/json',
      body: JSON.stringify({ errors: [...new Set(errors)], warnings: [...new Set(warnings)] }, null, 2),
    })
    expect.soft([...new Set(errors)], 'Lỗi JavaScript, console hoặc HTTP cùng nguồn').toEqual([])
  }, { auto: true }],
})

test.use({ reducedMotion: 'reduce' })

const webglTest = test.extend<{ chromiumArgs: string[] }>({
  chromiumArgs: [[], { option: true }],
  page: async ({ chromiumArgs, baseURL, extraHTTPHeaders, reducedMotion }, providePage) => {
    const browser = await chromium.launch({ args: chromiumArgs })
    try {
      const page = await browser.newPage({ baseURL, extraHTTPHeaders, reducedMotion })
      await providePage(page)
    } finally {
      await browser.close()
    }
  },
})

const layouts = [
  { name: 'desktop', width: 1440, height: 1000, compactMenu: false },
  { name: 'laptop', width: 1280, height: 900, compactMenu: false },
  { name: 'tablet', width: 768, height: 1112, compactMenu: true },
  { name: 'mobile', width: 390, height: 844, compactMenu: true },
] as const

async function visit(page: Page, url: string) {
  const response = await page.goto(url, { waitUntil: 'load' })
  expect(response?.status(), `GET ${url}`).toBe(200)
}

async function checkNoOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    Math.max(document.body.scrollWidth, document.documentElement.scrollWidth) -
      document.documentElement.clientWidth,
  ), { message: 'Trang không tràn ngang' }).toBeLessThanOrEqual(1)
}

async function checkImage(image: Locator) {
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((element) => {
    const img = element as HTMLImageElement
    return img.complete && img.naturalWidth > 0
  })).toBe(true)
}

async function screenshot(page: Page, label: string, fullPage = false) {
  const testInfo = test.info()
  const path = testInfo.outputPath(`${label}.png`)
  await page.screenshot({ path, animations: 'disabled', fullPage })
  await testInfo.attach(label, { path, contentType: 'image/png' })
}

for (const { name, width, height, compactMenu } of layouts) {
  test(`Trang chủ và danh mục trên ${name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await visit(page, '/')
    await expect(page.getByRole('heading', { name: /Lắp nên\s*huyền thoại/ })).toBeVisible()
    const hero = page.getByRole('region', { name: 'Trình xem mô hình 3D' })
    await checkImage(hero.getByRole('img'))
    await expect(hero.locator('canvas')).toHaveCount(0)

    const navigation = page.getByRole('navigation', { name: 'Điều hướng chính' })
    const menu = page.getByRole('button', { name: 'Menu', exact: true })
    if (compactMenu) {
      await expect(menu).toHaveAttribute('aria-expanded', 'false')
      await menu.click()
      await expect(menu).toHaveAttribute('aria-expanded', 'true')
      await expect(navigation).toBeVisible()
      await menu.click()
      await expect(menu).toHaveAttribute('aria-expanded', 'false')
    } else {
      await expect(navigation).toBeVisible()
      await expect(menu).toBeHidden()
    }

    const paint = () => page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0)
    await expect.poll(paint).toBeGreaterThan(0)
    const timing = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      return {
        ttfbMs: Math.round(navigation.responseStart),
        domReadyMs: Math.round(navigation.domContentLoadedEventEnd),
        fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
        initialGlbRequests: performance.getEntriesByType('resource')
          .filter((entry) => new URL(entry.name).pathname.endsWith('.glb')).length,
      }
    })
    await testInfo.attach('Home performance', {
      contentType: 'application/json', body: JSON.stringify({ viewport: name, ...timing }, null, 2),
    })
    // Ngân sách phát hiện hồi quy trên Chromium cục bộ, không phải điểm Lighthouse.
    expect.soft(timing.ttfbMs).toBeLessThan(2000)
    expect.soft(timing.domReadyMs).toBeLessThan(5000)
    expect.soft(timing.fcpMs).toBeLessThan(3000)
    expect.soft(timing.initialGlbRequests).toBe(0)

    await checkNoOverflow(page)
    await screenshot(page, `home-${name}`, name === 'desktop')
    if (compactMenu) await menu.click()
    await navigation.getByRole('link', { name: 'Danh mục', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Danh mục sản phẩm' })).toBeVisible()
    const results = page.getByRole('region', { name: 'Kết quả tìm kiếm' })
    await expect(results.getByRole('article')).toHaveCount(12)
    await checkImage(results.getByRole('img').first())
    await checkNoOverflow(page)
    await screenshot(page, `catalog-${name}`)
  })
}

test('Tìm kiếm từ thanh điều hướng và lọc theo grade, kho và giá', async ({ page }) => {
  await visit(page, '/')
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const keyword = dialog.getByRole('combobox', { name: 'Tìm kiếm sản phẩm' })
  await keyword.fill('Aerial')
  await expect(dialog.getByRole('option').filter({hasText:/Gundam Aerial/i}).first()).toBeVisible()
  await keyword.press('Enter')
  await expect(page).toHaveURL(/\/san-pham\?q=Aerial$/)

  const filters = page.locator('#catalog-filters')
  const results = page.getByRole('region', { name: 'Kết quả tìm kiếm' })
  await filters.getByRole('combobox', { name: 'Grade', exact: true }).selectOption('HG')
  await filters.getByRole('checkbox', { name: 'Còn hàng', exact: true }).check()
  await filters.getByRole('spinbutton', { name: 'Giá cao nhất' }).fill('500000')
  await filters.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page).toHaveURL(/grade=HG/)
  await expect(results.getByRole('status')).toHaveText('1 sản phẩm')
  await expect(results.getByRole('heading', { name: 'Gundam Aerial' })).toBeVisible()

  const listLayout = page.getByRole('button', { name: 'Dạng danh sách' })
  await listLayout.click()
  await expect(listLayout).toHaveAttribute('aria-pressed', 'true')
  await filters.getByRole('spinbutton', { name: 'Giá cao nhất' }).fill('100000')
  await filters.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(results.getByRole('heading', { name: 'Không tìm thấy sản phẩm' })).toBeVisible()
  await filters.getByRole('link', { name: 'Xóa bộ lọc' }).click()
  const pagination = page.getByRole('navigation', { name: 'Trang kết quả' })
  await pagination.getByRole('link', { name: '2', exact: true }).click()
  await expect(pagination.getByRole('link', { name: '2', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('Khách giữ giỏ khi tải lại và đặt một đơn COD có FORGE10', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await visit(page, '/san-pham/forge-01')
  const name = 'RX-78-2 Gundam'
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: `Thêm ${name} vào giỏ` }).click()
  await page.getByRole('button', { name: 'Giỏ hàng, 1 sản phẩm' }).click()
  await page.getByRole('link', {name:'Xem giỏ hàng'}).click()

  const cart = page.getByRole('region', { name: 'Sản phẩm trong giỏ' })
  const quantity = cart.getByRole('status', { name: 'Số lượng' })
  await cart.getByRole('button', { name: `Tăng số lượng ${name}` }).click()
  await expect(quantity).toHaveText('2')
  await page.reload()
  await expect(quantity).toHaveText('2')
  await cart.getByRole('button', { name: `Giảm số lượng ${name}` }).click()
  await expect(quantity).toHaveText('1')
  await checkNoOverflow(page)
  await page.getByRole('link', { name: 'Tiến hành thanh toán' }).click()

  await page.getByLabel('Người nhận').fill('Forge QA')
  await page.getByLabel('Số điện thoại').fill('0901234567')
  await page.getByLabel('Email', { exact: true }).fill('forge-ui-qa@example.test')
  const next = page.getByRole('button',{name:'Tiếp tục',exact:true})
  await next.click()
  await page.getByLabel('Tỉnh / thành phố').fill('Hà Nội')
  await page.getByLabel('Địa chỉ giao hàng').fill('123 Đường Kiểm thử')
  await page.getByLabel('Phường / xã').fill('Ba Đình')
  await page.getByRole('button',{name:'Chọn vị trí trên bản đồ'}).click()
  await page.locator('.leaflet-container').click({position:{x:145,y:100}})
  await expect(page.getByLabel('Tọa độ giao hàng')).toBeVisible()
  await next.click()
  await expect(page.locator('input[name=delivery]').first()).toBeChecked()
  await next.click()
  await expect(page.getByRole('radio', { name: /COD/ })).toBeChecked()
  await page.getByLabel('Mã giảm giá').fill('FORGE10')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  const totals = page.locator('dl.totals')
  await expect(totals.getByText('Giảm giá', { exact: true })).toBeVisible()
  await expect(totals.getByText(/268[.\s]500/)).toBeVisible()
  await checkNoOverflow(page)
  await next.click()
  await screenshot(page, 'checkout-mobile', true)

  const submitted = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/forge' &&
    response.request().method() === 'POST' && response.request().postDataJSON()?.action === 'checkout')
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click()
  const response = await submitted
  expect(response.status()).toBe(200)
  const body = await response.json()
  expect(body).toMatchObject({ ok: true, order: {
    method: 'COD', total: 268500, status: 'Chờ xác nhận',
    items: [{ productId: 'forge-01', quantity: 1, price: 265000 }],
  } })
  await expect(page.getByRole('heading', { name: 'Đã đặt hàng' })).toBeVisible()
  await expect(page.getByText(body.order.id, { exact: true })).toBeVisible()
  expect(body.order.latitude).toEqual(expect.any(Number))
  await page.getByRole('button', { name: 'Giỏ hàng, 0 sản phẩm' }).click()
  await expect(page.getByRole('heading', { name: 'Giỏ hàng đang trống' })).toBeVisible()
})

webglTest.describe('Chromium có WebGL', () => {
  webglTest.use({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

  webglTest('Mô hình 3D tải theo yêu cầu và mở được công cụ tương tác', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 })
    await visit(page, '/')
    const hero = page.getByRole('region', { name: 'Trình xem mô hình 3D' })
    const launch = hero.getByRole('button', { name: 'Bật chế độ 3D' })
    await expect(hero.locator('canvas')).toHaveCount(0)
    await launch.click()
    await expect(hero.locator('canvas')).toBeVisible({ timeout: 15_000 })
    await expect(hero.getByRole('button', { name: 'Đặt lại góc nhìn' })).toBeVisible({ timeout: 15_000 })
    await hero.getByRole('button', { name: 'Xem ảnh' }).click()
    await expect(hero.locator('canvas')).toHaveCount(0)
    await expect(launch).toBeFocused()

    await visit(page, '/3d')
    await expect(page.getByRole('heading', { name: 'Trải nghiệm 3D' })).toBeVisible()
    const viewer = page.getByRole('region', { name: 'Trình xem mô hình 3D' })
    const optionalLaunch = viewer.getByRole('button', { name: 'Bật chế độ 3D' })
    await expect(viewer.locator('canvas').or(optionalLaunch)).toBeVisible({ timeout: 15_000 })
    if (await optionalLaunch.isVisible()) await optionalLaunch.click()
    await expect(viewer.locator('canvas')).toBeVisible({ timeout: 15_000 })
    for (const name of ['Giáp đầy đủ','Khung bên trong','Lắp giáp','Tách cụm','X-quang','Giáp đầy đủ']) {
      const mode=viewer.getByRole('button',{name,exact:true})
      await mode.click()
      await expect(mode).toHaveAttribute('aria-pressed','true')
      if(name==='Lắp giáp'){
        const slider=viewer.getByRole('slider',{name:/Tiến độ lắp/})
        await slider.press('Home')
        await expect(slider).toHaveValue('0')
        await slider.press('End')
        await expect(slider).toHaveValue('100')
      }
    }
    await viewer.getByRole('button', { name: 'Ánh sáng xưởng' }).click()
    await viewer.getByRole('button', { name: 'Đặt lại góc nhìn' }).click()
    await expect(viewer.getByRole('button', { name: 'Màu gốc' })).toBeAttached()
    await screenshot(page, 'viewer-desktop', true)
  })
})

webglTest.describe('Chromium không có WebGL', () => {
  webglTest.use({ chromiumArgs: ['--disable-webgl'] })

  webglTest('3D giữ ảnh và giải thích fallback khi WebGL bị vô hiệu hóa', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await visit(page, '/3d')
    const viewer = page.getByRole('region', { name: 'Trình xem mô hình 3D' })
    await expect(viewer.getByRole('status')).toHaveText('Thiết bị không hỗ trợ WebGL 2.')
    await expect(viewer.locator('canvas')).toHaveCount(0)
    await checkImage(viewer.getByRole('img'))
    await checkNoOverflow(page)
    await screenshot(page, 'viewer-fallback-mobile', true)
  })
})
