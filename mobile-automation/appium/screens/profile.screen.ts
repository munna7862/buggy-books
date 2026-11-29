import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.profile;

export class ProfileScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get usernameText(): MobileElement {
    return this.byTestId(ids.username);
  }

  private get fullNameText(): MobileElement {
    return this.byTestId(ids.fullName);
  }

  private get uploadButton(): MobileElement {
    return this.byTestId(ids.uploadButton);
  }

  private get uploadSuccessBanner(): MobileElement {
    return this.byTestId(ids.uploadSuccess);
  }

  private get logoutButton(): MobileElement {
    return this.byTestId(ids.logout);
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Profile screen', timeoutMs);
    await this.waitForVisible(this.usernameText, 'Wait for Profile username', timeoutMs);
  }

  public async getUsername(): Promise<string> {
    return this.doGetText(this.usernameText, 'Read Profile username');
  }

  public async getFullName(): Promise<string> {
    return this.doGetText(this.fullNameText, 'Read Profile full name');
  }

  public async uploadAvatarAndWait(): Promise<void> {
    await this.doClick(this.uploadButton, 'Tap Upload Avatar button');
    await this.waitForVisible(this.uploadSuccessBanner, 'Wait for Avatar upload success message');
  }

  public async logout(): Promise<void> {
    await this.doClick(this.logoutButton, 'Tap Sign Out button on Profile');
  }
}
