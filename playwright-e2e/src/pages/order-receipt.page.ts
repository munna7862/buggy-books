import { BasePage } from '../core/base/base.page';
import { Download, Locator, Page } from '@playwright/test';

export class OrderReceiptPage extends BasePage {
  private get receiptRoot(): Locator {
    return this.page.locator('#order-receipt-page');
  }

  private get viewBadge(): Locator {
    return this.page.locator('#receipt-view-badge');
  }

  private get orderIdValue(): Locator {
    return this.page.locator('#receipt-order-id');
  }

  private get customerNameValue(): Locator {
    return this.page.locator('#receipt-customer-name');
  }

  private get orderTotalValue(): Locator {
    return this.page.locator('#receipt-order-total');
  }

  private get itemRows(): Locator {
    return this.page.locator('#receipt-items-table tbody tr');
  }

  private get copyOrderIdButton(): Locator {
    return this.page.locator('#receipt-copy-id-btn');
  }

  private get copyStatusLabel(): Locator {
    return this.page.locator('#receipt-copy-status');
  }

  private get downloadCsvButton(): Locator {
    return this.page.locator('#receipt-download-csv-btn');
  }

  private get downloadPdfButton(): Locator {
    return this.page.locator('#receipt-download-pdf-btn');
  }

  private get closePopupButton(): Locator {
    return this.page.locator('#receipt-close-btn');
  }

  constructor(page: Page) {
    super(page);
  }

  public async waitForReceiptLoaded(): Promise<void> {
    await this.receiptRoot.waitFor({ state: 'visible', timeout: 30000 });
    await this.orderIdValue.waitFor({ state: 'visible', timeout: 30000 });
  }

  public async getViewBadgeText(): Promise<string> {
    return (await this.doGetText(this.viewBadge, 'Reading receipt view badge')).trim();
  }

  public async getOrderId(): Promise<string> {
    return (await this.doGetText(this.orderIdValue, 'Reading receipt order ID')).trim();
  }

  public async getCustomerName(): Promise<string> {
    return (await this.doGetText(this.customerNameValue, 'Reading receipt customer name')).trim();
  }

  public async getOrderTotal(): Promise<string> {
    return (await this.doGetText(this.orderTotalValue, 'Reading receipt order total')).trim();
  }

  public async getItemRowCount(): Promise<number> {
    await this.itemRows.first().waitFor({ state: 'visible', timeout: 10000 });
    return await this.itemRows.count();
  }

  public async copyOrderId(): Promise<string> {
    await this.doClick(this.copyOrderIdButton, 'Clicking Copy Order ID on receipt page');
    await this.copyStatusLabel.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.copyStatusLabel, 'Reading receipt copy status')).trim();
  }

  public async getCopyStatusText(): Promise<string> {
    await this.copyStatusLabel.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.copyStatusLabel, 'Reading receipt copy status')).trim();
  }

  public async downloadCsvReceipt(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.doClick(this.downloadCsvButton, 'Clicking Download CSV on receipt page'),
    ]);
    return download;
  }

  public async downloadPdfReceipt(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.doClick(this.downloadPdfButton, 'Clicking Download PDF on receipt page'),
    ]);
    return download;
  }

  public async closePopupWindow(): Promise<void> {
    await this.logMessage('INFO', 'Clicking Close Window inside receipt popup');
    await this.closePopupButton.waitFor({ state: 'visible', timeout: 10000 });
    const closePromise = this.page.waitForEvent('close');
    await Promise.all([
      closePromise,
      this.closePopupButton.click({ noWaitAfter: true, timeout: 10000 }).catch((err: unknown) => {
        if (this.page.isClosed()) return;
        const message = err instanceof Error ? err.message : String(err);
        if (/target page, context or browser has been closed/i.test(message)) return;
        throw err;
      }),
    ]);
  }
}
