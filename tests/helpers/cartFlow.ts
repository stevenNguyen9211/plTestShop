import type { Page } from '@playwright/test'
import { ProductsPage } from '../../pages/ProductsPage'
import { ProductDetailPage } from '../../pages/ProductDetailPage'

export async function addProductToCart(page: Page, productId: string): Promise<void> {
  await page.goto('products')
  const productsPage = new ProductsPage(page)
  await productsPage.viewDetail(productId)
  const detailPage = new ProductDetailPage(page)
  await detailPage.addToCart()
  await detailPage.successToast.waitFor()
}
