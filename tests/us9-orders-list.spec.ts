import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { OrdersPage } from '../pages/OrdersPage'
import { clearOrders, seedOrder } from './helpers/supabaseAdmin'

const USER_ID = 33
const OTHER_USER_ID = 34
const ORDERS_LIST_URL = `${process.env.VITE_SUPABASE_URL}/functions/v1/orders-list`
const API_HEADERS = {
  apikey: process.env.VITE_SUPABASE_ANON_KEY as string,
  'Content-Type': 'application/json',
}

// ---------------------------------------------------------------------------
// US1 — Xem Danh Sách Đơn Hàng Đã Đặt
// ---------------------------------------------------------------------------

test.describe('US1 — Xem danh sách đơn hàng', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('sophia_clark')
  })

  test('danh sách hiển thị đúng mã đơn/tổng tiền/trạng thái/thời điểm', async ({ page }) => {
    // FR-001, FR-002
    await clearOrders(USER_ID)
    const id = await seedOrder(USER_ID, 1200000)
    await page.goto('orders')
    const ordersPage = new OrdersPage(page)
    await expect(ordersPage.orderItem(id)).toBeVisible()
    await expect(ordersPage.orderItem(id)).toContainText(`#${id}`)
    await expect(ordersPage.orderItem(id)).toContainText('1.200.000')
    await expect(ordersPage.orderItem(id)).toContainText('completed')
  })

  test('nhiều đơn hàng → thứ tự mới nhất trước', async ({ page }) => {
    // FR-003
    await clearOrders(USER_ID)
    const idOld = await seedOrder(USER_ID, 500000, '2026-07-01T00:00:00Z')
    const idNew = await seedOrder(USER_ID, 800000, '2026-07-03T00:00:00Z')
    await page.goto('orders')
    const ordersPage = new OrdersPage(page)
    await expect(ordersPage.orderItem(idNew)).toBeVisible()
    expect(await ordersPage.getOrderIds()).toEqual([idNew, idOld])
  })

  test('user chưa có đơn hàng nào → thông báo rỗng', async ({ page }) => {
    // FR-004
    await clearOrders(USER_ID)
    await page.goto('orders')
    const ordersPage = new OrdersPage(page)
    await expect(ordersPage.emptyMessage).toBeVisible()
    await expect(ordersPage.loadError).not.toBeVisible()
  })

  test('mỗi đơn có link dẫn đúng tới /orders/:id', async ({ page }) => {
    // FR-005
    await clearOrders(USER_ID)
    const id = await seedOrder(USER_ID, 1200000)
    await page.goto('orders')
    const ordersPage = new OrdersPage(page)
    await expect(ordersPage.orderItemLink(id)).toHaveAttribute('href', new RegExp(`/orders/${id}$`))
  })

  test('Header có link Đơn hàng của tôi dẫn đúng tới /orders', async ({ page }) => {
    // SC-005
    await page.goto('products')
    await page.getByTestId('header-orders-link').click()
    await expect(page).toHaveURL(/\/orders$/)
  })
})

// ---------------------------------------------------------------------------
// US2 — Chỉ Xem Được Đơn Hàng Của Chính Mình
// ---------------------------------------------------------------------------

test.describe('US2 — Ownership & auth', () => {
  test('gọi API orders-list không có token → 401', async () => {
    // FR-008
    const response = await fetch(ORDERS_LIST_URL, { headers: API_HEADERS })
    expect(response.status).toBe(401)
  })

  test('user A không thấy đơn hàng của user B trong danh sách', async ({ page }) => {
    // FR-006, FR-007
    await clearOrders(USER_ID)
    await clearOrders(OTHER_USER_ID)
    const idA = await seedOrder(USER_ID, 1200000)
    const idB = await seedOrder(OTHER_USER_ID, 900000)

    const loginPage = new LoginPage(page)
    await loginPage.loginAsUser('sophia_clark')
    const session = await loginPage.getSession()
    const response = await fetch(ORDERS_LIST_URL, {
      headers: { ...API_HEADERS, Authorization: `Bearer ${session?.token}` },
    })
    const data = (await response.json()) as Array<{ id: number }>
    const ids = data.map((o) => o.id)
    expect(ids).toContain(idA)
    expect(ids).not.toContain(idB)
  })
})
