import { Page, Locator } from '@playwright/test'

export class ProductDetailPage {
  readonly page: Page
  readonly detailPage: Locator
  readonly productName: Locator
  readonly productPrice: Locator
  readonly productDescription: Locator
  readonly addToCartButton: Locator
  readonly cartFullMessage: Locator
  readonly breadcrumbLink: Locator
  readonly successToast: Locator
  readonly addError: Locator
  readonly headerCartCount: Locator
  readonly sessionExpiredDialog: Locator
  readonly sessionExpiredLoginButton: Locator

  constructor(page: Page) {
    this.page = page
    this.detailPage = page.getByTestId('product-detail-page')
    this.productName = page.getByTestId('product-detail-name')
    this.productPrice = page.getByTestId('product-detail-price')
    this.productDescription = page.getByTestId('product-detail-description')
    this.addToCartButton = page.getByTestId('product-detail-add-to-cart')
    this.cartFullMessage = page.getByTestId('cart-full-message')
    this.breadcrumbLink = page.getByRole('link', { name: '← Sản phẩm' })
    this.successToast = page.getByTestId('cart-add-success-toast')
    this.addError = page.getByTestId('cart-add-error')
    this.headerCartCount = page.getByTestId('header-cart-count')
    this.sessionExpiredDialog = page.getByTestId('session-expired-dialog')
    this.sessionExpiredLoginButton = page.getByTestId('session-expired-login-button')
  }

  async navigate(productId: string): Promise<void> {
    await this.page.goto(`products/${productId}`)
  }

  async addToCart(): Promise<void> {
    await this.addToCartButton.click()
  }

  async isAddToCartDisabled(): Promise<boolean> {
    return this.addToCartButton.isDisabled()
  }

  async getProductName(): Promise<string> {
    return (await this.productName.textContent()) ?? ''
  }

  async getProductPrice(): Promise<string> {
    return (await this.productPrice.textContent()) ?? ''
  }

  async clickBreadcrumb(): Promise<void> {
    await this.breadcrumbLink.click()
    await this.page.waitForURL('**/products')
  }

  async clickSessionExpiredLogin(): Promise<void> {
    await this.sessionExpiredLoginButton.click()
    await this.page.waitForURL('**/login')
  }
}
