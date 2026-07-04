import { Page, Locator } from '@playwright/test'

export class NotFoundPage {
  readonly page: Page
  readonly notFoundPage: Locator
  readonly backLink: Locator

  constructor(page: Page) {
    this.page = page
    this.notFoundPage = page.getByTestId('not-found-page')
    this.backLink = page.getByRole('link', { name: '← Về danh sách sản phẩm' })
  }

  async isAt(): Promise<boolean> {
    return this.notFoundPage.isVisible()
  }

  async clickBackLink(): Promise<void> {
    await this.backLink.click()
    await this.page.waitForURL('**/products')
  }
}
