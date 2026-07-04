import { Page, Locator } from '@playwright/test'

export class RegisterPage {
  readonly page: Page
  readonly registerPage: Locator
  readonly usernameInput: Locator
  readonly passwordInput: Locator
  readonly confirmPasswordInput: Locator
  readonly submitButton: Locator
  readonly errorMessage: Locator
  readonly loginLink: Locator

  constructor(page: Page) {
    this.page = page
    this.registerPage = page.getByTestId('register-page')
    this.usernameInput = page.getByTestId('register-username')
    this.passwordInput = page.getByTestId('register-password')
    this.confirmPasswordInput = page.getByTestId('register-confirm-password')
    this.submitButton = page.getByTestId('register-submit')
    this.errorMessage = page.getByTestId('register-error')
    this.loginLink = page.getByTestId('register-login-link')
  }

  async fillForm(username: string, password: string, confirm: string): Promise<void> {
    await this.usernameInput.fill(username)
    await this.passwordInput.fill(password)
    await this.confirmPasswordInput.fill(confirm)
  }

  async submit(): Promise<void> {
    await this.submitButton.click()
  }

  async submitForm(username: string, password: string, confirm: string): Promise<void> {
    await this.fillForm(username, password, confirm)
    await this.submit()
  }

  async getErrorMessage(): Promise<string> {
    return (await this.errorMessage.textContent()) ?? ''
  }

  async isAt(): Promise<boolean> {
    return this.page.url().includes('/register')
  }
}
