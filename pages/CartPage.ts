import { Page, Locator } from '@playwright/test'

export class CartPage {
  readonly page: Page
  readonly cartEmptyMessage: Locator
  readonly cartTotal: Locator
  readonly cartCheckoutButton: Locator
  readonly cartLoadError: Locator
  readonly selectAllControl: Locator
  readonly sessionExpiredDialog: Locator
  readonly sessionExpiredLoginButton: Locator

  constructor(page: Page) {
    this.page = page
    this.cartEmptyMessage = page.getByTestId('cart-empty-message')
    this.cartTotal = page.getByTestId('cart-total')
    this.cartCheckoutButton = page.getByTestId('cart-checkout')
    this.cartLoadError = page.getByTestId('cart-load-error')
    this.selectAllControl = page.getByTestId('cart-select-all')
    this.sessionExpiredDialog = page.getByTestId('session-expired-dialog')
    this.sessionExpiredLoginButton = page.getByTestId('session-expired-login-button')
  }

  cartItem(productId: string): Locator {
    return this.page.getByTestId(`cart-item-${productId}`)
  }

  itemQuantity(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-quantity')
  }

  itemSubtotal(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-subtotal')
  }

  itemSelect(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-select')
  }

  itemIncrease(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-increase')
  }

  itemDecrease(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-decrease')
  }

  itemUpdateError(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-update-error')
  }

  itemMaxMessage(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-full-message')
  }

  itemRemove(productId: string): Locator {
    return this.cartItem(productId).getByTestId('cart-item-remove')
  }

  async removeItem(productId: string): Promise<void> {
    await this.itemRemove(productId).click()
  }

  async isRemoveDisabled(productId: string): Promise<boolean> {
    return this.itemRemove(productId).isDisabled()
  }

  async increaseQuantity(productId: string): Promise<void> {
    await this.itemIncrease(productId).click()
  }

  async decreaseQuantity(productId: string): Promise<void> {
    await this.itemDecrease(productId).click()
  }

  async isIncreaseDisabled(productId: string): Promise<boolean> {
    return this.itemIncrease(productId).isDisabled()
  }

  async isDecreaseDisabled(productId: string): Promise<boolean> {
    return this.itemDecrease(productId).isDisabled()
  }

  async toggleItem(productId: string): Promise<void> {
    await this.itemSelect(productId).click()
  }

  async toggleSelectAll(): Promise<void> {
    await this.selectAllControl.click()
  }

  async isItemSelected(productId: string): Promise<boolean> {
    return this.itemSelect(productId).isChecked()
  }

  async getTotal(): Promise<string> {
    return (await this.cartTotal.textContent()) ?? ''
  }

  async getQuantity(productId: string): Promise<number> {
    const text = await this.itemQuantity(productId).textContent()
    return parseInt(text ?? '0', 10)
  }

  async goToCheckout(): Promise<void> {
    await this.cartCheckoutButton.click()
    await this.page.waitForURL('**/checkout')
  }

  async isCheckoutDisabled(): Promise<boolean> {
    return this.cartCheckoutButton.isDisabled()
  }

  async isEmpty(): Promise<boolean> {
    try {
      await this.cartEmptyMessage.waitFor({ state: 'visible', timeout: 5000 })
      return true
    } catch {
      return false
    }
  }

  async getCartCount(): Promise<string> {
    return (await this.page.getByTestId('header-cart-count').textContent()) ?? '0'
  }
}
