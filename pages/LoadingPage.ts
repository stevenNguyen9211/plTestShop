import { Page, Locator } from '@playwright/test'

export class LoadingPage {
  readonly page: Page
  readonly loadingPage: Locator
  readonly spinner: Locator
  readonly loadingText: Locator

  constructor(page: Page) {
    this.page = page
    this.loadingPage = page.getByTestId('loading-page')
    this.spinner = page.getByTestId('loading-spinner')
    this.loadingText = page.getByTestId('loading-text')
  }

  async isAt(): Promise<boolean> {
    return this.page.url().includes('/loading')
  }
}
