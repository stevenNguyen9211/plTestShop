import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { ProductDetailPage } from '../pages/ProductDetailPage'
import { clearCartItems } from './helpers/supabaseAdmin'

const USER_ID = 2

test.describe('US7 — Trang chi tiết sản phẩm', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('charlotte_reed')
    await clearCartItems(USER_ID)
  })

  test('trang chi tiết: hiển thị đầy đủ name/price/description/nút thêm vào giỏ', async ({ page }) => {
    // FR-011
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await expect(detailPage.productName).toBeVisible()
    await expect(detailPage.productPrice).toBeVisible()
    await expect(detailPage.productDescription).toBeVisible()
    await expect(detailPage.addToCartButton).toBeVisible()
    await expect(detailPage.addToCartButton).toBeEnabled()
  })

  test('testid: product-detail-name / price / description / add-to-cart đúng tên', async ({ page }) => {
    // FR-011
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await expect(page.getByTestId('product-detail-name')).toBeVisible()
    await expect(page.getByTestId('product-detail-price')).toBeVisible()
    await expect(page.getByTestId('product-detail-description')).toBeVisible()
    await expect(page.getByTestId('product-detail-add-to-cart')).toBeVisible()
  })

  test('thêm vào giỏ từ trang chi tiết → badge tăng lên 1', async ({ page }) => {
    // FR-011
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await expect(detailPage.addToCartButton).toBeVisible()
    await detailPage.addToCart()
    await expect(detailPage.successToast).toBeVisible()
    const count = await page.getByTestId('header-cart-count').textContent()
    expect(count).toBe('1')
  })

  test('giỏ đầy: cart-full-message hiển thị, nút add-to-cart disabled', async ({ page }) => {
    // FR-008, FR-011
    test.setTimeout(60_000)
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    await expect(detailPage.addToCartButton).toBeVisible()
    for (let i = 0; i < 10; i++) {
      await detailPage.addToCart()
      await expect(detailPage.successToast).toBeVisible()
      await expect(detailPage.successToast).toBeHidden({ timeout: 3000 })
    }
    await expect(page.getByTestId('cart-full-message')).toBeVisible()
    expect(await detailPage.isAddToCartDisabled()).toBe(true)
  })

  test('id không hợp lệ → not-found-page hiển thị (inline, URL giữ nguyên)', async ({ page }) => {
    // FR-012
    await page.goto('products/san-pham-khong-ton-tai')
    await expect(page.getByTestId('not-found-page')).toBeVisible()
    expect(page.url()).toContain('san-pham-khong-ton-tai')
  })
})
