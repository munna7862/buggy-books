import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.login;

export class LoginScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get usernameInput(): MobileElement {
    return this.byTestId(ids.username);
  }

  private get passwordInput(): MobileElement {
    return this.byTestId(ids.password);
  }

  private get submitButton(): MobileElement {
    return this.byTestId(ids.submit);
  }

  private get errorBanner(): MobileElement {
    return this.byTestId(ids.error);
  }

  private get registerLink(): MobileElement {
    return this.byTestId(ids.registerLink);
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Login screen', timeoutMs);
  }

  public async login(username: string, password: string): Promise<void> {
    await this.waitForReady();
    await this.doEnterText(this.usernameInput, username, `Enter username "${username}"`);
    await this.doEnterText(this.passwordInput, password, 'Enter password');
    await this.doClick(this.submitButton, 'Tap Sign in button');
  }

  public async getErrorText(): Promise<string> {
    return this.doGetText(this.errorBanner, 'Read Login error banner');
  }

  public async goToRegister(): Promise<void> {
    await this.doClick(this.registerLink, 'Tap Create account link');
  }
}
