import { Page, Locator } from '@playwright/test'

export class RegisterErrorPage {
  readonly page: Page
  readonly errorPage: Locator
  readonly errorMessage: Locator
  readonly retryButton: Locator

  constructor(page: Page) {
    this.page = page
    this.errorPage = page.getByTestId('register-error-page')
    this.errorMessage = page.getByTestId('register-error-message')
    this.retryButton = page.getByTestId('register-error-retry')
  }

  async getErrorMessage(): Promise<string> {
    return (await this.errorMessage.textContent()) ?? ''
  }

  async clickRetry(): Promise<void> {
    await this.retryButton.click()
    await this.page.waitForURL('**/register')
  }
}
