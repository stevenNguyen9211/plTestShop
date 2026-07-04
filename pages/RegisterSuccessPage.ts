import { Page, Locator } from '@playwright/test'

export class RegisterSuccessPage {
  readonly page: Page
  readonly successPage: Locator
  readonly successMessage: Locator
  readonly goToLoginButton: Locator

  constructor(page: Page) {
    this.page = page
    this.successPage = page.getByTestId('register-success-page')
    this.successMessage = page.getByTestId('register-success-message')
    this.goToLoginButton = page.getByTestId('register-success-go-login')
  }

  async clickGoToLogin(): Promise<void> {
    await this.goToLoginButton.click()
    await this.page.waitForURL('**/login')
  }
}
