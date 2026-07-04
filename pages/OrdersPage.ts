import { Page, Locator } from '@playwright/test'

export class OrdersPage {
  readonly page: Page
  readonly ordersPage: Locator
  readonly emptyMessage: Locator
  readonly loadError: Locator
  readonly sessionExpiredDialog: Locator

  constructor(page: Page) {
    this.page = page
    this.ordersPage = page.getByTestId('orders-page')
    this.emptyMessage = page.getByTestId('orders-empty-message')
    this.loadError = page.getByTestId('orders-load-error')
    this.sessionExpiredDialog = page.getByTestId('session-expired-dialog')
  }

  orderItem(id: number): Locator {
    return this.page.getByTestId(`order-item-${id}`)
  }

  orderItemLink(id: number): Locator {
    return this.page.getByTestId(`order-item-link-${id}`)
  }

  async getOrderIds(): Promise<number[]> {
    const testIds = await this.page.locator('[data-testid^="order-item-"]').evaluateAll(
      (elements) =>
        elements
          .map((el) => el.getAttribute('data-testid'))
          .filter((id): id is string => !!id && /^order-item-\d+$/.test(id))
    )
    return testIds.map((id) => Number(id.replace('order-item-', '')))
  }
}
