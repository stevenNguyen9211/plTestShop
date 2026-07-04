import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { CartPage } from '../pages/CartPage'
import { addProductToCart } from './helpers/cartFlow'
import { clearCartItems, getCartItemQuantity, seedCartItem } from './helpers/supabaseAdmin'

const USER_ID = 1
const OTHER_USER_ID = 2
const CART_UPDATE_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/cart-update`
const CART_REMOVE_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/cart-remove`
const API_HEADERS = {
  apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
  'Content-Type': 'application/json',
}

test.describe('US4 — Giỏ có hàng', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('oliver_hayes')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
    await page.goto('cart')
  })

  test('hiển thị đúng tên, giá đơn vị, số lượng, thành tiền, tổng', async ({ page }) => {
    const cartPage = new CartPage(page)
    expect(await cartPage.getQuantity('ban-phim-co')).toBe(2)
    await expect(cartPage.cartItem('ban-phim-co').getByTestId('cart-item-unit-price')).toBeVisible()
    await expect(cartPage.cartItem('ban-phim-co').getByTestId('cart-item-subtotal')).toBeVisible()
    const total = await cartPage.getTotal()
    expect(total).toMatch(/\d{1,3}(\.\d{3})*\s₫/)
  })

  test('tăng số lượng → qty+1, thành tiền/tổng cập nhật ngay', async ({ page }) => {
    // FR-001, FR-003
    const cartPage = new CartPage(page)
    const subtotalBefore = await cartPage.itemSubtotal('ban-phim-co').textContent()
    await cartPage.increaseQuantity('ban-phim-co')
    await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText('3')
    const subtotalAfter = await cartPage.itemSubtotal('ban-phim-co').textContent()
    expect(subtotalAfter).not.toBe(subtotalBefore)
  })

  test('giảm số lượng → qty-1, tổng cập nhật', async ({ page }) => {
    // FR-002, FR-003
    const cartPage = new CartPage(page)
    await cartPage.decreaseQuantity('ban-phim-co')
    await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText('1')
    const total = await cartPage.getTotal()
    expect(total).toMatch(/\d{1,3}(\.\d{3})*\s₫/)
  })

  test('tăng/giảm 1 sản phẩm không làm mất lựa chọn sản phẩm khác', async ({ page }) => {
    // FR-004
    await addProductToCart(page, 'chuot-khong-day')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.toggleItem('chuot-khong-day')
    expect(await cartPage.isItemSelected('chuot-khong-day')).toBe(false)
    await cartPage.increaseQuantity('ban-phim-co')
    await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText('3')
    expect(await cartPage.isItemSelected('chuot-khong-day')).toBe(false)
  })

  test('double-click nhanh nút tăng → chỉ 1 request xử lý', async ({ page }) => {
    // FR-005
    const cartPage = new CartPage(page)
    let callCount = 0
    await page.route('**/functions/v1/cart-update', async (route) => {
      callCount++
      await route.continue()
    })
    // Dispatch 2 click DOM đồng bộ (trong cùng 1 tick JS) để mô phỏng double-click
    // thật — dùng Playwright .click() hai lần qua Promise.all sẽ chờ actionability
    // (nút bị disable khi đang chờ) nên tự động serialize, không tạo được race thật.
    await cartPage.itemIncrease('ban-phim-co').evaluate((el: HTMLButtonElement) => {
      el.click()
      el.click()
    })
    await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText('3')
    expect(callCount).toBe(1)
  })

  test('lỗi 5xx khi tăng số lượng → hiển thị thông báo lỗi đúng dòng', async ({ page }) => {
    const cartPage = new CartPage(page)
    await page.route('**/functions/v1/cart-update', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Có lỗi xảy ra' }),
      })
    })
    await cartPage.increaseQuantity('ban-phim-co')
    await expect(cartPage.itemUpdateError('ban-phim-co')).toBeVisible()
    await expect(cartPage.itemUpdateError('ban-phim-co')).toContainText('Có lỗi xảy ra')
    expect(await cartPage.getQuantity('ban-phim-co')).toBe(2)
  })

  test('nút giảm disabled khi số lượng = 1', async ({ page }) => {
    // FR-006
    const cartPage = new CartPage(page)
    await cartPage.decreaseQuantity('ban-phim-co')
    await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText('1')
    expect(await cartPage.isDecreaseDisabled('ban-phim-co')).toBe(true)
  })

  test('nút tăng disabled + cart-full-message hiện khi số lượng = 10', async ({ page }) => {
    // FR-007
    const cartPage = new CartPage(page)
    for (let i = 0; i < 8; i++) {
      await cartPage.increaseQuantity('ban-phim-co')
      await expect(cartPage.itemQuantity('ban-phim-co')).toHaveText(String(3 + i))
    }
    expect(await cartPage.isIncreaseDisabled('ban-phim-co')).toBe(true)
    await expect(cartPage.itemMaxMessage('ban-phim-co')).toBeVisible()
  })

  test('gọi API trực tiếp quantity=0 → 400, dữ liệu không đổi', async ({ page }) => {
    // FR-008
    const session = await new LoginPage(page).getSession()
    const response = await fetch(CART_UPDATE_URL, {
      method: 'PATCH',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productId: 'ban-phim-co', quantity: 0 }),
    })
    expect(response.status).toBe(400)
    expect(await getCartItemQuantity(USER_ID, 'ban-phim-co')).toBe(2)
  })

  test('gọi API trực tiếp quantity=11 → 400, dữ liệu không đổi', async ({ page }) => {
    // FR-008
    const session = await new LoginPage(page).getSession()
    const response = await fetch(CART_UPDATE_URL, {
      method: 'PATCH',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productId: 'ban-phim-co', quantity: 11 }),
    })
    expect(response.status).toBe(400)
    expect(await getCartItemQuantity(USER_ID, 'ban-phim-co')).toBe(2)
  })

  test('gọi cart-update với productId chỉ có trong giỏ user khác → 404, giỏ người khác không đổi', async ({
    page,
  }) => {
    // FR-010, FR-011
    await clearCartItems(OTHER_USER_ID)
    await seedCartItem(OTHER_USER_ID, 'chuot-khong-day', 2)
    const session = await new LoginPage(page).getSession()
    const response = await fetch(CART_UPDATE_URL, {
      method: 'PATCH',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productId: 'chuot-khong-day', quantity: 5 }),
    })
    expect(response.status).toBe(404)
    expect(await getCartItemQuantity(OTHER_USER_ID, 'chuot-khong-day')).toBe(2)
  })

  test('token hết hạn khi tăng số lượng → dialog phiên hết hạn hiện đúng', async ({ page }) => {
    // FR-009, FR-012
    const cartPage = new CartPage(page)
    await page.route('**/functions/v1/cart-update', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' }),
      })
    })
    await cartPage.increaseQuantity('ban-phim-co')
    await expect(cartPage.sessionExpiredDialog).toBeVisible()
  })

  test('xóa 1 sản phẩm trong giỏ có 2 sản phẩm → dòng biến mất, tổng cập nhật', async ({ page }) => {
    // FR-001, FR-002
    await addProductToCart(page, 'chuot-khong-day')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    const totalBefore = await cartPage.getTotal()
    await cartPage.removeItem('ban-phim-co')
    await expect(cartPage.cartItem('ban-phim-co')).not.toBeVisible()
    const totalAfter = await cartPage.getTotal()
    expect(totalAfter).not.toBe(totalBefore)
  })

  test('xóa 1 sản phẩm không làm mất lựa chọn sản phẩm còn lại', async ({ page }) => {
    // FR-003
    await addProductToCart(page, 'chuot-khong-day')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.toggleItem('chuot-khong-day')
    expect(await cartPage.isItemSelected('chuot-khong-day')).toBe(false)
    await cartPage.removeItem('ban-phim-co')
    await expect(cartPage.cartItem('ban-phim-co')).not.toBeVisible()
    expect(await cartPage.isItemSelected('chuot-khong-day')).toBe(false)
  })

  test('double-click nhanh nút Xóa → chỉ 1 request xử lý', async ({ page }) => {
    // FR-004
    const cartPage = new CartPage(page)
    let callCount = 0
    await page.route('**/functions/v1/cart-remove', async (route) => {
      callCount++
      await route.continue()
    })
    await cartPage.itemRemove('ban-phim-co').evaluate((el: HTMLButtonElement) => {
      el.click()
      el.click()
    })
    await expect(cartPage.cartItem('ban-phim-co')).not.toBeVisible()
    expect(callCount).toBe(1)
  })

  test('gọi cart-remove với productId chỉ có trong giỏ user khác → 404, giỏ người khác không đổi', async ({
    page,
  }) => {
    // FR-007, FR-008
    await clearCartItems(OTHER_USER_ID)
    await seedCartItem(OTHER_USER_ID, 'chuot-khong-day', 2)
    const session = await new LoginPage(page).getSession()
    const response = await fetch(CART_REMOVE_URL, {
      method: 'DELETE',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productId: 'chuot-khong-day' }),
    })
    expect(response.status).toBe(404)
    expect(await getCartItemQuantity(OTHER_USER_ID, 'chuot-khong-day')).toBe(2)
  })

  test('token thiếu/sai khi xóa → 401, dialog phiên hết hạn hiện đúng', async ({ page }) => {
    // FR-006, FR-009
    const cartPage = new CartPage(page)
    await page.route('**/functions/v1/cart-remove', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' }),
      })
    })
    await cartPage.removeItem('ban-phim-co')
    await expect(cartPage.sessionExpiredDialog).toBeVisible()
  })
})

test.describe('US4 — Xóa sản phẩm cuối cùng', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('oliver_hayes')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await page.goto('cart')
  })

  test('xóa sản phẩm cuối cùng → giỏ chuyển sang trạng thái trống', async ({ page }) => {
    // FR-005
    const cartPage = new CartPage(page)
    await cartPage.removeItem('ban-phim-co')
    expect(await cartPage.isEmpty()).toBe(true)
    expect(await cartPage.isCheckoutDisabled()).toBe(true)
  })
})

test.describe('US4 — Giỏ trống', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('oliver_hayes')
    await clearCartItems(USER_ID)
    await page.goto('cart')
  })

  test('giỏ trống: hiện thông báo giỏ trống, nút Thanh toán disabled', async ({ page }) => {
    // FR-010
    const cartPage = new CartPage(page)
    expect(await cartPage.isEmpty()).toBe(true)
    expect(await cartPage.isCheckoutDisabled()).toBe(true)
  })
})
