import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { OrdersPage } from '../pages/OrdersPage'
import { OrderDetailPage } from '../pages/OrderDetailPage'
import { clearOrders, seedOrder, seedOrderItem, updateProductPrice } from './helpers/supabaseAdmin'

// User riêng cho file này (không tái dùng sophia_clark/liam_walker từ feature
// 017) — tránh đua dữ liệu khi 2 file test chạy song song ở worker khác nhau
// lúc chạy local (không có CI=true), cùng root cause với bug CI đã fix
// ngày 2026-07-04.
const USER_ID = 36 // noah_bennett
const OTHER_USER_ID = 37 // ava_mitchell
const ORDER_DETAIL_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/order-detail`
const API_HEADERS = {
  apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
  'Content-Type': 'application/json',
}

// ---------------------------------------------------------------------------
// US1 — Xem Chi Tiết Một Đơn Hàng Đã Đặt
// ---------------------------------------------------------------------------

test.describe('US1 — Xem chi tiết đơn hàng', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('noah_bennett')
  })

  test('chi tiết đơn hàng hiển thị đúng mã đơn/tổng tiền/trạng thái/thời điểm + từng sản phẩm', async ({
    page,
  }) => {
    // FR-001
    await clearOrders(USER_ID)
    const id = await seedOrder(USER_ID, 2400000)
    await seedOrderItem(id, 'ban-phim-co', 'Bàn phím cơ', 1200000, 2)
    await page.goto(`orders/${id}`)
    const orderDetailPage = new OrderDetailPage(page)
    await expect(orderDetailPage.orderDetailPage).toBeVisible()
    await expect(orderDetailPage.orderId).toContainText(`#${id}`)
    await expect(orderDetailPage.total).toContainText('2.400.000')
    await expect(orderDetailPage.status).toContainText('completed')
    await expect(orderDetailPage.orderItem('ban-phim-co')).toContainText('Bàn phím cơ')
    await expect(orderDetailPage.orderItem('ban-phim-co')).toContainText('1.200.000')
    await expect(orderDetailPage.orderItem('ban-phim-co')).toContainText('2')
  })

  test('giá sản phẩm đổi sau khi đặt hàng → chi tiết vẫn giữ giá cũ', async ({ page }) => {
    // FR-002
    await clearOrders(USER_ID)
    const id = await seedOrder(USER_ID, 2400000)
    await seedOrderItem(id, 'ban-phim-co', 'Bàn phím cơ', 1200000, 2)
    try {
      await updateProductPrice('ban-phim-co', 9999999)
      await page.goto(`orders/${id}`)
      const orderDetailPage = new OrderDetailPage(page)
      await expect(orderDetailPage.orderItem('ban-phim-co')).toContainText('1.200.000')
      await expect(orderDetailPage.orderItem('ban-phim-co')).not.toContainText('9.999.999')
    } finally {
      await updateProductPrice('ban-phim-co', 1200000)
    }
  })

  test('link Xem chi tiết từ /orders dẫn đúng tới trang chi tiết', async ({ page }) => {
    // FR-003, SC-002
    await clearOrders(USER_ID)
    const id = await seedOrder(USER_ID, 1200000)
    await page.goto('orders')
    const ordersPage = new OrdersPage(page)
    await ordersPage.orderItemLink(id).click()
    await expect(page).toHaveURL(new RegExp(`/orders/${id}$`))
    const orderDetailPage = new OrderDetailPage(page)
    await expect(orderDetailPage.orderDetailPage).toBeVisible()
    await expect(orderDetailPage.notFoundPage).not.toBeVisible()
  })
})

// ---------------------------------------------------------------------------
// US2 — Chỉ Xem Được Chi Tiết Đơn Hàng Của Chính Mình
// ---------------------------------------------------------------------------

test.describe('US2 — Ownership & not-found', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('noah_bennett')
  })

  test('đơn hàng không tồn tại → not-found-page', async ({ page }) => {
    // FR-006, FR-007
    await page.goto('orders/999999')
    const orderDetailPage = new OrderDetailPage(page)
    await expect(orderDetailPage.notFoundPage).toBeVisible()
  })

  test('đơn hàng thuộc user khác → not-found-page', async ({ page }) => {
    // FR-006
    const idB = await seedOrder(OTHER_USER_ID, 900000)
    await page.goto(`orders/${idB}`)
    const orderDetailPage = new OrderDetailPage(page)
    await expect(orderDetailPage.notFoundPage).toBeVisible()
  })

  test('id không phải số hợp lệ → not-found-page', async ({ page }) => {
    // FR-007
    await page.goto('orders/abc')
    const orderDetailPage = new OrderDetailPage(page)
    await expect(orderDetailPage.notFoundPage).toBeVisible()
  })

  test('gọi API order-detail không có token → 401', async () => {
    // FR-008
    const response = await fetch(`${ORDER_DETAIL_URL}?id=1`, { headers: API_HEADERS })
    expect(response.status).toBe(401)
  })
})
