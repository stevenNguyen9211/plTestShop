import { Page, Locator } from '@playwright/test'

export class OrderDetailPage {
  readonly page: Page
  readonly orderDetailPage: Locator
  readonly orderId: Locator
  readonly total: Locator
  readonly status: Locator
  readonly createdAt: Locator
  readonly loadError: Locator
  readonly sessionExpiredDialog: Locator
  readonly notFoundPage: Locator

  constructor(page: Page) {
    this.page = page
    this.orderDetailPage = page.getByTestId('order-detail-page')
    this.orderId = page.getByTestId('order-detail-id')
    this.total = page.getByTestId('order-detail-total')
    this.status = page.getByTestId('order-detail-status')
    this.createdAt = page.getByTestId('order-detail-date')
    this.loadError = page.getByTestId('order-detail-load-error')
    this.sessionExpiredDialog = page.getByTestId('session-expired-dialog')
    this.notFoundPage = page.getByTestId('not-found-page')
  }

  orderItem(productId: string): Locator {
    return this.page.getByTestId(`order-detail-item-${productId}`)
  }
}
