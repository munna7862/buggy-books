import { BasePage } from '../core/base/base.page';
import { Download, expect, Locator, Page } from '@playwright/test';

export class ProfilePage extends BasePage {

  // Locators
  private get avatarPreview(): Locator {
    return this.page.locator('#profile-avatar-preview');
  }

  private get avatarInput(): Locator {
    return this.page.locator('#profile-avatar-input');
  }

  private get uploadButton(): Locator {
    return this.page.locator('#profile-upload-btn');
  }

  private get uploadStatusSuccess(): Locator {
    return this.page.locator('#upload-status');
  }

  private get uploadStatusError(): Locator {
    return this.page.locator('#upload-error');
  }

  private get navProfileLink(): Locator {
    return this.page.locator('#nav-profile-link');
  }

  private get headingUserProfile(): Locator {
    return this.page.getByRole('heading', { name: 'User Profile' });
  }

  private get profileInfoSection(): Locator {
    return this.page.locator('.profile-info-section');
  }

  private get profileOrdersSection(): Locator {
    return this.page.locator('#profile-orders-section');
  }

  private get profileOrdersList(): Locator {
    return this.page.locator('#profile-orders-list');
  }

  private orderRow(orderId: string): Locator {
    return this.page.locator(`.profile-order-row[data-order-id="${orderId}"]`);
  }

  private orderPopupButton(orderId: string): Locator {
    return this.page.getByTestId(`open-popup-${orderId}`);
  }

  private orderTabLink(orderId: string): Locator {
    return this.page.getByTestId(`open-tab-${orderId}`);
  }

  private orderDownloadCsvButton(orderId: string): Locator {
    return this.page.getByTestId(`download-csv-${orderId}`);
  }

  private orderCopyButton(orderId: string): Locator {
    return this.page.getByTestId(`copy-order-id-${orderId}`);
  }

  private orderCopyStatus(orderId: string): Locator {
    return this.page.getByTestId(`copy-status-${orderId}`);
  }

  constructor(page: Page) {
    super(page);
  }

  // Actions and Interaction Methods
  public async clickProfileLink(): Promise<void> {
    await this.ensureNavElementVisible(this.navProfileLink);
    await this.doClick(this.navProfileLink, "Clicking on Profile navbar link");
  }

  public async openProfile(): Promise<void> {
    const responsePromise = this.page.waitForResponse(res => res.url().includes('/api/profile') && res.status() === 200).catch(() => undefined);
    await this.clickProfileLink();
    await responsePromise;
    await this.headingUserProfile.waitFor({ state: 'visible', timeout: 10000 });
  }

  public async selectAvatarFile(filePath: string): Promise<void> {
    await this.logMessage('INFO', `Selecting file for avatar upload: ${filePath}`);
    await this.avatarInput.setInputFiles(filePath);
  }

  public async clickUploadButton(): Promise<void> {
    await this.doClick(this.uploadButton, "Clicking Upload Image button");
  }

  public async uploadAvatar(filePath: string): Promise<void> {
    await this.selectAvatarFile(filePath);
    await expect(this.uploadButton).toBeEnabled({ timeout: 5000 });
    const responsePromise = this.page.waitForResponse(res => res.url().includes('/api/profile/upload')).catch(() => undefined);
    await this.clickUploadButton();
    await responsePromise;
    // Wait for either success status or error banner to appear in DOM so React has finished state update
    await Promise.race([
      this.uploadStatusSuccess.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined),
      this.uploadStatusError.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined),
    ]);
  }

  public async getAvatarPreviewSrc(): Promise<string> {
    await this.logMessage('INFO', "Getting profile avatar preview image src");
    await this.avatarPreview.waitFor({ state: 'visible', timeout: 10000 });
    await expect(this.avatarPreview).toHaveAttribute('src', /\/uploads\//, { timeout: 5000 }).catch(() => undefined);
    return (await this.avatarPreview.getAttribute('src')) ?? '';
  }

  public async getSuccessMessageText(): Promise<string> {
    return await this.doGetText(this.uploadStatusSuccess, "Getting upload success message text");
  }

  public async getProfileInfoText(): Promise<string> {
    await this.profileInfoSection.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.profileInfoSection, "Getting profile info section text")) || '';
  }

  public async getErrorMessageText(): Promise<string> {
    return await this.doGetText(this.uploadStatusError, "Getting upload error message text");
  }

  public async waitForOrderInHistory(orderId: string): Promise<void> {
    await this.profileOrdersSection.waitFor({ state: 'visible', timeout: 15000 });
    await this.profileOrdersList.waitFor({ state: 'visible', timeout: 15000 });
    await this.orderRow(orderId).waitFor({ state: 'visible', timeout: 15000 });
  }

  public async openOrderReceiptPopupFromHistory(orderId: string): Promise<Page> {
    const [popup] = await Promise.all([
      this.page.waitForEvent('popup'),
      this.doClick(this.orderPopupButton(orderId), `Opening receipt popup for order ${orderId}`),
    ]);
    await popup.waitForLoadState('domcontentloaded');
    return popup;
  }

  public async openOrderReceiptTabFromHistory(orderId: string): Promise<Page> {
    const [newTab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.doClick(this.orderTabLink(orderId), `Opening receipt tab for order ${orderId}`),
    ]);
    await newTab.waitForLoadState('domcontentloaded');
    return newTab;
  }

  public async downloadOrderCsvFromHistory(orderId: string): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.doClick(this.orderDownloadCsvButton(orderId), `Downloading CSV receipt for order ${orderId}`),
    ]);
    return download;
  }

  public async copyOrderIdFromHistory(orderId: string): Promise<string> {
    await this.doClick(this.orderCopyButton(orderId), `Copying order ID ${orderId} from profile history`);
    const statusLocator = this.orderCopyStatus(orderId);
    await statusLocator.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(statusLocator, `Reading copy status for order ${orderId}`)).trim();
  }

}
