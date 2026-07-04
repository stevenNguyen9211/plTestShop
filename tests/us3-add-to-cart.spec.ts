import { test, expect } from '../fixtures'
import { LoginPage } from '../pages/LoginPage'
import { ProductsPage } from '../pages/ProductsPage'
import { ProductDetailPage } from '../pages/ProductDetailPage'
import { CartPage } from '../pages/CartPage'
import { addProductToCart } from './helpers/cartFlow'
import { clearCartItems } from './helpers/supabaseAdmin'

const USER_ID = 1

test.describe('US3 — Kiểm chứng thêm vào giỏ và badge', () => {
  test.beforeEach(async ({ page }) => {
    await new LoginPage(page).loginAsUser('oliver_hayes')
    await clearCartItems(USER_ID)
  })

  test('thêm sản phẩm lần đầu → badge từ 0 lên 1', async ({ page }) => {
    // FR-005, FR-006
    const productsPage = new ProductsPage(page)
    await page.goto('products')
    expect(await productsPage.getCartCount()).toBe('0')
    await addProductToCart(page, 'ban-phim-co')
    expect(await productsPage.getCartCount()).toBe('1')
  })

  test('thêm lại cùng sản phẩm → badge cộng dồn, không tạo dòng mới', async ({ page }) => {
    // FR-005, FR-006
    const productsPage = new ProductsPage(page)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
    expect(await productsPage.getCartCount()).toBe('2')
    await productsPage.goToCart()
    const cartPage = new CartPage(page)
    await expect(cartPage.cartItem('ban-phim-co')).toHaveCount(1)
  })

  test('giỏ hàng giữ nguyên sau khi tải lại trang', async ({ page }) => {
    // FR-009
    const productsPage = new ProductsPage(page)
    await addProductToCart(page, 'ban-phim-co')
    await addProductToCart(page, 'ban-phim-co')
    await page.reload()
    await page.waitForLoadState('networkidle')
    expect(await productsPage.getCartCount()).toBe('2')
  })

  test('nút Thêm vào giỏ disabled khi sản phẩm đạt 10 trong giỏ', async ({ page }) => {
    // FR-008
    for (let i = 0; i < 10; i++) {
      await addProductToCart(page, 'ban-phim-co')
    }
    const detailPage = new ProductDetailPage(page)
    await detailPage.navigate('ban-phim-co')
    expect(await detailPage.isAddToCartDisabled()).toBe(true)
  })
})
