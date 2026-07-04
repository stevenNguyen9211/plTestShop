import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { ProductDetailPage } from '../pages/ProductDetailPage'
import { clearCartItems, getCartItemQuantity } from './helpers/supabaseAdmin'

const USER_ID = 3
const OTHER_USER_ID = 2
const CART_ADD_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/cart-add`
const API_HEADERS = {
  apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
  'Content-Type': 'application/json',
}

test.describe('US8 — Thêm sản phẩm vào giỏ qua API', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('james_thornton')
    await clearCartItems(USER_ID)
  })

  test('thêm sản phẩm từ trang chi tiết: badge tăng, toast hiển thị, và tồn tại sau reload', async ({
    page,
  }) => {
    // FR-002, FR-005, FR-006, FR-012, SC-001, SC-002
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    const requestPromise = page.waitForRequest('**/functions/v1/cart-add')
    await detailPage.addToCart()
    const request = await requestPromise
    expect(request.headers().authorization).toMatch(/^Bearer .+/)
    expect(request.postDataJSON()).not.toHaveProperty('userId')
    await expect(detailPage.successToast).toBeVisible()
    await expect(detailPage.headerCartCount).toHaveText('1')

    await page.reload()
    await expect(detailPage.headerCartCount).toHaveText('1')
  })

  test('cộng dồn số lượng khi thêm nhiều lần: không tạo item trùng', async ({ page }) => {
    // FR-003
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    for (let i = 0; i < 3; i++) {
      await detailPage.addToCart()
      await expect(detailPage.successToast).toBeVisible()
      await expect(detailPage.successToast).toBeHidden({ timeout: 3000 })
    }
    await expect(detailPage.headerCartCount).toHaveText('3')
  })

  test('giỏ hàng đầy sau 10 lần thêm: cart-full-message hiển thị', async ({ page }) => {
    // FR-004, FR-005, SC-003 — 10 chu kỳ toast hiện/ẩn (~2.5s mỗi lần) vượt quá
    // test timeout mặc định 30s, nên cần nới riêng cho test này
    test.setTimeout(60_000)
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    for (let i = 0; i < 10; i++) {
      await detailPage.addToCart()
      await expect(detailPage.successToast).toBeVisible()
      await expect(detailPage.successToast).toBeHidden({ timeout: 3000 })
    }
    await expect(detailPage.cartFullMessage).toBeVisible()
    expect(await detailPage.isAddToCartDisabled()).toBe(true)
  })

  test('double-click bị drop: badge chỉ tăng 1 lần', async ({ page }) => {
    // FR-013
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await Promise.all([
      detailPage.addToCartButton.click(),
      detailPage.addToCartButton.click(),
    ])
    await expect(detailPage.successToast).toBeVisible()
    await expect(detailPage.headerCartCount).toHaveText('1')
  })

  test('lỗi 5xx: tự động retry 3 lần rồi hiển thị thông báo lỗi', async ({ page }) => {
    // FR-007, FR-011
    let callCount = 0
    await page.route('**/functions/v1/cart-add', async (route) => {
      callCount++
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Có lỗi xảy ra' }),
      })
    })

    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await detailPage.addToCart()

    await expect(detailPage.addError).toBeVisible()
    await expect(detailPage.addError).toContainText('Có lỗi xảy ra')
    expect(callCount).toBe(3)
  })

  test('thiếu token: API từ chối và không ghi dữ liệu giỏ hàng', async () => {
    // FR-006, SC-002
    await clearCartItems(OTHER_USER_ID)
    const response = await fetch(CART_ADD_URL, {
      method: 'POST',
      headers: API_HEADERS,
      body: JSON.stringify({ userId: OTHER_USER_ID, productId: 'ban-phim-co', quantity: 1 }),
    })

    expect(response.status).toBe(401)
    expect(await getCartItemQuantity(OTHER_USER_ID, 'ban-phim-co')).toBeNull()
  })

  test('body userId giả mạo không đổi chủ sở hữu giỏ hàng', async ({ page }) => {
    // FR-007, FR-008, FR-009, SC-003
    const loginPage = new LoginPage(page)
    const session = await loginPage.getSession()
    await clearCartItems(USER_ID)
    await clearCartItems(OTHER_USER_ID)

    const response = await fetch(CART_ADD_URL, {
      method: 'POST',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ userId: OTHER_USER_ID, productId: 'ban-phim-co', quantity: 1 }),
    })

    expect(response.status).toBe(200)
    expect(await getCartItemQuantity(USER_ID, 'ban-phim-co')).toBe(1)
    expect(await getCartItemQuantity(OTHER_USER_ID, 'ban-phim-co')).toBeNull()
  })

  test('token sai: hiển thị pop-up và nút Go to Login page chuyển ngay về login', async ({
    page,
  }) => {
    // FR-011, SC-005
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('simpleshop.session')
      if (!raw) return
      const session = JSON.parse(raw)
      window.localStorage.setItem(
        'simpleshop.session',
        JSON.stringify({ ...session, token: 'invalid-token' })
      )
    })

    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await detailPage.addToCart()
    await expect(detailPage.sessionExpiredDialog).toBeVisible()
    await detailPage.clickSessionExpiredLogin()
    await expect(page).toHaveURL(/\/login/)
  })

  test('token sai: không thao tác thì tự logout và về login sau 5 giây', async ({ page }) => {
    // FR-011, SC-005
    await page.evaluate(() => {
      const raw = window.localStorage.getItem('simpleshop.session')
      if (!raw) return
      const session = JSON.parse(raw)
      window.localStorage.setItem(
        'simpleshop.session',
        JSON.stringify({ ...session, token: 'invalid-token' })
      )
    })

    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await detailPage.addToCart()
    await expect(detailPage.sessionExpiredDialog).toBeVisible()
    await expect(page).toHaveURL(/\/login/, { timeout: 7000 })
    const session = await page.evaluate(() => window.localStorage.getItem('simpleshop.session'))
    expect(session).toBeNull()
  })

  test('token hết hạn: shared verify trả 401 và frontend hiển thị recovery dialog', async ({
    page,
  }) => {
    // FR-003, FR-006, FR-010, FR-011, SC-004, SC-005
    await page.route('**/functions/v1/cart-add', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' }),
      })
    })

    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await detailPage.addToCart()
    await expect(detailPage.sessionExpiredDialog).toBeVisible()
  })
})
