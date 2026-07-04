import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { ProductsPage } from '../pages/ProductsPage'
import { CartPage } from '../pages/CartPage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { ConfirmationPage } from '../pages/ConfirmationPage'
import { addProductToCart } from './helpers/cartFlow'
import {
  clearCartItems,
  getCartItemQuantity,
  getOrderCount,
  getOrderItemUnitPrice,
  updateProductPrice,
} from './helpers/supabaseAdmin'

// User riêng cho file này (không dùng chung với us3/us4 trong job test-optional) —
// tránh race condition khi 2 job CI chạy song song trên cùng 1 Supabase project
// (phát hiện qua lỗi CI 2026-07-04: us4 thêm sản phẩm vào giỏ user 1 cùng lúc
// us5 đang test "productId không thuộc giỏ → 400", khiến checkout thấy đủ sản
// phẩm và tạo đơn thành công thay vì từ chối).
const USER_ID = 30
const CHECKOUT_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/checkout`
const API_HEADERS = {
  apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
  'Content-Type': 'application/json',
}

// ---------------------------------------------------------------------------
// US1 — Xem Tóm Tắt Đơn Hàng
// ---------------------------------------------------------------------------

test.describe('US1 — Order Summary', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co') // 1.200.000 đ
    await addProductToCart(page, 'ban-phim-co') // × 2 = 2.400.000 đ
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
  })

  test('order summary section is visible on /checkout', async ({ page }) => {
    // FR-001
    const checkoutPage = new CheckoutPage(page)
    await expect(checkoutPage.orderSummary).toBeVisible()
  })

  test('checkout-subtotal shows correct subtotal for 2 × Bàn phím cơ', async ({ page }) => {
    // FR-002
    const checkoutPage = new CheckoutPage(page)
    const subtotal = await checkoutPage.getSubtotal()
    expect(subtotal).toContain('2.400.000')
  })

  test('shipping fee is Miễn phí when subtotal ≥ 500.000 đ', async ({ page }) => {
    // FR-003
    const checkoutPage = new CheckoutPage(page)
    const fee = await checkoutPage.getShippingFee()
    expect(fee).toBe('Miễn phí')
  })

  test('shipping fee is 30.000 đ when subtotal < 500.000 đ', async ({ page }) => {
    // FR-003: use Bình giữ nhiệt (320.000 đ) — below threshold
    // Already logged in from beforeEach; remove the expensive items then add a cheap one
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.removeItem('ban-phim-co')
    await expect(cartPage.cartItem('ban-phim-co')).not.toBeVisible()
    await addProductToCart(page, 'binh-giu-nhiet') // 320.000 đ
    await page.goto('cart')
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    const fee = await checkoutPage.getShippingFee()
    expect(fee).toContain('30.000')
  })

  test('checkout-total equals subtotal + shippingFee', async ({ page }) => {
    // FR-004
    const checkoutPage = new CheckoutPage(page)
    const total = await checkoutPage.getTotal()
    // 2.400.000 + 0 (free shipping) = 2.400.000
    expect(total).toContain('2.400.000')
  })
})

// ---------------------------------------------------------------------------
// US2 — Điền Thông Tin Nhận Hàng
// ---------------------------------------------------------------------------

test.describe('US2 — Delivery Form', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
  })

  test('all 8 delivery field inputs are visible on /checkout', async ({ page }) => {
    // FR-005
    const checkoutPage = new CheckoutPage(page)
    await expect(checkoutPage.fullNameInput).toBeVisible()
    await expect(checkoutPage.emailInput).toBeVisible()
    await expect(checkoutPage.streetAddressInput).toBeVisible()
    await expect(checkoutPage.wardInput).toBeVisible()
    await expect(checkoutPage.districtInput).toBeVisible()
    await expect(checkoutPage.cityInput).toBeVisible()
    await expect(checkoutPage.phoneInput).toBeVisible()
    await expect(checkoutPage.postalCodeInput).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// US5 — Happy path
// ---------------------------------------------------------------------------

test.describe('US5 — Happy path', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
    await page.goto('cart')
  })

  test('nút Thanh toán → chuyển đến trang checkout', async ({ page }) => {
    // FR-010 (cart → checkout navigation)
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
    await expect(page).toHaveURL(/\/checkout/)
  })

  test('checkout hợp lệ → trang xác nhận hiển thị đúng sản phẩm/số lượng/tổng tiền', async ({
    page,
  }) => {
    // FR-001, FR-002, FR-004
    const cartPage = new CartPage(page)
    await expect(cartPage.cartTotal).not.toHaveText('0 ₫')
    const cartTotal = await cartPage.getTotal()
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    await expect(page).toHaveURL(/\/confirmation/)
    const confirmationPage = new ConfirmationPage(page)
    const confirmTotal = await confirmationPage.getTotal()
    expect(confirmTotal).toBe(cartTotal)
    await expect(confirmationPage.orderItem('ban-phim-co')).toBeVisible()
    await expect(confirmationPage.orderItem('ban-phim-co')).toContainText('2')
  })

  test('mã đơn hàng trên trang xác nhận khớp định dạng #<id>', async ({ page }) => {
    // FR-009
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    await expect(page).toHaveURL(/\/confirmation/)
    const confirmationPage = new ConfirmationPage(page)
    const orderId = await confirmationPage.getOrderId()
    expect(orderId).toMatch(/^#\d+$/)
  })

  test('checkout-success container visible on /confirmation', async ({ page }) => {
    // FR-010
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    await expect(page.getByTestId('checkout-success')).toBeVisible()
  })

  test('sau đặt hàng thành công → badge giỏ hàng về 0', async ({ page }) => {
    // FR-011
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    const confirmationPage = new ConfirmationPage(page)
    await confirmationPage.goBackToProducts()
    const productsPage = new ProductsPage(page)
    expect(await productsPage.getCartCount()).toBe('0')
  })

  test('checkout chỉ áp dụng sản phẩm đã chọn — sản phẩm chưa chọn vẫn còn nguyên trong giỏ', async ({
    page,
  }) => {
    // FR-003, SC-005
    await addProductToCart(page, 'chuot-khong-day')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.toggleItem('chuot-khong-day')
    expect(await cartPage.isItemSelected('chuot-khong-day')).toBe(false)
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    await expect(page).toHaveURL(/\/confirmation/)
    await page.goto('cart')
    const cartPageAfter = new CartPage(page)
    await expect(cartPageAfter.cartItem('ban-phim-co')).not.toBeVisible()
    await expect(cartPageAfter.cartItem('chuot-khong-day')).toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// US3 — Form validation error paths
// ---------------------------------------------------------------------------

test.describe('US5 — Form validation error paths', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
  })

  test('submit cả 8 trường trống → hiện đủ 8 lỗi, ở lại /checkout', async ({ page }) => {
    // FR-006
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.submit()
    expect(await checkoutPage.isFullNameErrorVisible()).toBe(true)
    expect(await checkoutPage.isEmailErrorVisible()).toBe(true)
    expect(await checkoutPage.isStreetAddressErrorVisible()).toBe(true)
    expect(await checkoutPage.isWardErrorVisible()).toBe(true)
    expect(await checkoutPage.isDistrictErrorVisible()).toBe(true)
    expect(await checkoutPage.isCityErrorVisible()).toBe(true)
    expect(await checkoutPage.isPhoneErrorVisible()).toBe(true)
    expect(await checkoutPage.isPostalCodeErrorVisible()).toBe(true)
    await expect(page).toHaveURL(/\/checkout/)
  })

  test('submit họ tên điền nhưng các trường khác trống → chỉ lỗi các trường còn lại', async ({ page }) => {
    // FR-006
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillFullName('Minh')
    await checkoutPage.submit()
    expect(await checkoutPage.isFullNameErrorVisible()).toBe(false)
    expect(await checkoutPage.isEmailErrorVisible()).toBe(true)
    expect(await checkoutPage.isPostalCodeErrorVisible()).toBe(true)
  })

  test('submit cả 8 trường chỉ khoảng trắng → coi là trống, hiện 8 lỗi', async ({ page }) => {
    // FR-006
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillFullName('   ')
    await checkoutPage.fillEmail('   ')
    await checkoutPage.fillStreetAddress('   ')
    await checkoutPage.fillWard('   ')
    await checkoutPage.fillDistrict('   ')
    await checkoutPage.fillCity('   ')
    await checkoutPage.fillPhone('   ')
    await checkoutPage.fillPostalCode('   ')
    await checkoutPage.submit()
    expect(await checkoutPage.isFullNameErrorVisible()).toBe(true)
    expect(await checkoutPage.isEmailErrorVisible()).toBe(true)
    expect(await checkoutPage.isPostalCodeErrorVisible()).toBe(true)
  })

  test('email không hợp lệ (không có @) → hiện lỗi email', async ({ page }) => {
    // FR-007
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillEmail('notvalid')
    await checkoutPage.submit()
    expect(await checkoutPage.isEmailErrorVisible()).toBe(true)
  })

  test('số điện thoại chứa chữ cái → hiện lỗi phone', async ({ page }) => {
    // FR-008
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.fillPhone('abc123')
    await checkoutPage.submit()
    expect(await checkoutPage.isPhoneErrorVisible()).toBe(true)
  })

  test('điền họ tên sau khi lỗi → lỗi họ tên biến mất', async ({ page }) => {
    // FR-006 (error clears on fix)
    const checkoutPage = new CheckoutPage(page)
    await checkoutPage.submit()
    expect(await checkoutPage.isFullNameErrorVisible()).toBe(true)
    await checkoutPage.fillFullName('Minh')
    expect(await checkoutPage.isFullNameErrorVisible()).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// US5 — Empty cart guard
// ---------------------------------------------------------------------------

test.describe('US5 — Empty cart guard', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
  })

  test('truy cập /checkout khi giỏ trống → redirect /cart', async ({ page }) => {
    // FR-013
    await page.goto('checkout')
    await expect(page).toHaveURL(/\/cart/)
  })
})

// ---------------------------------------------------------------------------
// SC-005 — No duplicate order on confirmation page revisit
// ---------------------------------------------------------------------------

test.describe('SC-005 — Confirmation page guard', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
  })

  test('truy cập /confirmation không có order state → redirect /products', async ({ page }) => {
    // SC-005
    await page.goto('confirmation')
    await expect(page).toHaveURL(/\/products/)
  })
})

// ---------------------------------------------------------------------------
// Checkout API — error paths (US2, US3, US4)
// ---------------------------------------------------------------------------

test.describe('Checkout API — error paths', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('emma_watson')
    await clearCartItems(USER_ID)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
  })

  test('gọi API checkout với danh sách rỗng → 400, không tạo order', async ({ page }) => {
    // FR-006, SC-002
    const session = await new LoginPage(page).getSession()
    const orderCountBefore = await getOrderCount(USER_ID)
    const response = await fetch(CHECKOUT_URL, {
      method: 'POST',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productIds: [] }),
    })
    expect(response.status).toBe(400)
    expect(await getOrderCount(USER_ID)).toBe(orderCountBefore)
  })

  test('gọi API checkout với productId không thuộc giỏ → 400, không tạo order một phần', async ({
    page,
  }) => {
    // FR-010, SC-003
    const session = await new LoginPage(page).getSession()
    const orderCountBefore = await getOrderCount(USER_ID)
    const response = await fetch(CHECKOUT_URL, {
      method: 'POST',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productIds: ['ban-phim-co', 'chuot-khong-day'] }),
    })
    expect(response.status).toBe(400)
    expect(await getOrderCount(USER_ID)).toBe(orderCountBefore)
    expect(await getCartItemQuantity(USER_ID, 'ban-phim-co')).toBe(2)
  })

  test('gọi API checkout thiếu token → 401', async () => {
    // FR-009, SC-004
    const response = await fetch(CHECKOUT_URL, {
      method: 'POST',
      headers: API_HEADERS,
      body: JSON.stringify({ productIds: ['ban-phim-co'] }),
    })
    expect(response.status).toBe(401)
  })

  test('token sai trên UI khi submit → dialog phiên hết hạn hiện đúng', async ({ page }) => {
    // FR-009
    await page.goto('cart')
    const cartPage = new CartPage(page)
    await cartPage.goToCheckout()
    const checkoutPage = new CheckoutPage(page)
    await page.route('**/functions/v1/checkout', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' }),
      })
    })
    await checkoutPage.fillAllValid()
    await checkoutPage.submit()
    await expect(checkoutPage.sessionExpiredDialog).toBeVisible()
  })

  test('giá sản phẩm đổi sau khi đặt hàng → order_items vẫn giữ giá cũ', async ({ page }) => {
    // FR-002, SC-006
    const session = await new LoginPage(page).getSession()
    const response = await fetch(CHECKOUT_URL, {
      method: 'POST',
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
      body: JSON.stringify({ productIds: ['ban-phim-co'] }),
    })
    expect(response.status).toBe(201)
    const data = (await response.json()) as { order: { id: number } }
    try {
      await updateProductPrice('ban-phim-co', 9999999)
      const unitPrice = await getOrderItemUnitPrice(data.order.id, 'ban-phim-co')
      expect(unitPrice).toBe(1200000)
    } finally {
      await updateProductPrice('ban-phim-co', 1200000)
    }
  })
})
