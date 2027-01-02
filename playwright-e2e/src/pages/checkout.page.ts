import { BasePage } from '../core/base/base.page';
import { Download, expect, FrameLocator, Locator, Page } from '@playwright/test';

export class CheckoutPage extends BasePage {
  private static readonly DEFAULT_SHIPPING_ADDRESS = '123 Buggy Lane';
  private static readonly DEFAULT_SHIPPING_CITY = 'Stack City';

  // Locators
  private get checkoutSummary(): Locator {
    return this.page.getByRole('main');
  }

  private get firstNameInput(): Locator {
    return this.page.locator('input[name="txt_f1"], input[name="firstName"]');
  }

  private get lastNameInput(): Locator {
    return this.page.locator('input[name="txt_f2"], input[name="lastName"]');
  }

  private get shippingAddressInput(): Locator {
    return this.page.locator('input[name="txt_addr_12"], input[placeholder="123 Buggy Lane"]');
  }

  private get cityInput(): Locator {
    return this.page.locator('input[name="txt_city_34"], input[placeholder="Stack City"]');
  }

  private get cardNumberInput(): Locator {
    return this.page.locator('input[name="creditCard"], input[name="txt_c99"], input[placeholder="16-digit card number"]');
  }

  private get directCardNumberInput(): Locator {
    return this.page.locator('input[name="txt_c99"]');
  }

  private get expiryInput(): Locator {
    return this.page.locator('input[name="txt_exp_56"], input[placeholder="MM/YY"]');
  }

  private get cvvInput(): Locator {
    return this.page.locator('input[name="txt_cvv_78"], input[placeholder="3 digits"]');
  }

  private get paymentCardIframeElement(): Locator {
    return this.page.locator('#payment-card-iframe');
  }

  private get paymentCardIframe(): FrameLocator {
    return this.page.frameLocator('#payment-card-iframe');
  }

  private get iframeCardNumberInput(): Locator {
    return this.paymentCardIframe.locator('#iframe-card-number');
  }

  private get iframeExpiryInput(): Locator {
    return this.paymentCardIframe.locator('#iframe-card-expiry');
  }

  private get iframeCvvInput(): Locator {
    return this.paymentCardIframe.locator('#iframe-card-cvv');
  }

  private get iframeFieldErrors(): Locator {
    return this.paymentCardIframe.locator('.field-error-msg');
  }

  private get threeDsModal(): Locator {
    return this.page.locator('#three-ds-modal');
  }

  private get threeDsIframe(): FrameLocator {
    return this.page.frameLocator('#payment-3ds-iframe');
  }

  private get threeDsOtpInput(): Locator {
    return this.threeDsIframe.locator('#iframe-3ds-otp');
  }

  private get threeDsSubmitButton(): Locator {
    return this.threeDsIframe.locator('#iframe-3ds-submit');
  }

  private get threeDsCancelButton(): Locator {
    return this.threeDsIframe.locator('#iframe-3ds-cancel');
  }

  private get threeDsIframeError(): Locator {
    return this.threeDsIframe.locator('#iframe-3ds-error');
  }

  private get threeDsErrorBanner(): Locator {
    return this.page.locator('#three-ds-error-banner');
  }

  private get nextStepButton(): Locator {
    return this.page.locator('button#wizard-next-btn');
  }

  private get finalSubmitButton(): Locator {
    return this.page.getByRole('button', { name: 'Complete Payment' });
  }

  private get orderConfirmationMessage(): Locator {
    return this.page.locator('.payment-success-card');
  }

  private get fieldErrorMessages(): Locator {
    return this.page.locator('.field-error-msg');
  }

  private get stepIndicator1(): Locator {
    return this.page.locator('#step-indicator-1');
  }

  private get stepIndicator2(): Locator {
    return this.page.locator('#step-indicator-2');
  }

  private get stepIndicator3(): Locator {
    return this.page.locator('#step-indicator-3');
  }

  private get backStepButton(): Locator {
    return this.page.locator('button#wizard-back-btn');
  }

  private get wizardStep1Content(): Locator {
    return this.page.locator('#wizard-step-1');
  }

  private get wizardStep2Content(): Locator {
    return this.page.locator('#wizard-step-2');
  }

  private get orderConfirmationId(): Locator {
    return this.page.locator('#order-confirmation-id');
  }

  private get copyOrderIdButton(): Locator {
    return this.page.locator('#copy-order-id-btn');
  }

  private get copyOrderIdStatus(): Locator {
    return this.page.locator('#copy-order-id-status');
  }

  private get downloadCsvButton(): Locator {
    return this.page.locator('#download-receipt-csv-btn');
  }

  private get downloadPdfButton(): Locator {
    return this.page.locator('#download-receipt-pdf-btn');
  }

  private get openReceiptTabLink(): Locator {
    return this.page.locator('#open-receipt-tab-link');
  }

  private get openReceiptPopupButton(): Locator {
    return this.page.locator('#open-receipt-popup-btn');
  }

  constructor(page: Page) {
    super(page);
  }


  // Actions and Interaction Methods
  public async getOrderTotalAmountText(): Promise<string> {
    await this.logMessage('INFO', 'Getting checkout order total amount');
    await this.checkoutSummary.waitFor({ state: 'visible', timeout: 60000 });
    const text = await this.checkoutSummary.textContent() ?? '';
    await this.logMessage('INFO', `Checkout summary is visible, retrieving total amount text is: ${text}`);
    return text;
  }

  public async waitForOrderTotalAmount(expectedTotal: string): Promise<void> {
    await this.logMessage('INFO', `Waiting for checkout order total amount: ${expectedTotal}`);
    await expect(this.checkoutSummary).toContainText(expectedTotal, { timeout: 60000 });
  }

  public async enterFirstName(firstName: string): Promise<void> {
    await this.doEnterText(this.firstNameInput, firstName, `Entering first name: ${firstName}`);
  }

  public async enterLastName(lastName: string): Promise<void> {
    await this.doEnterText(this.lastNameInput, lastName, `Entering last name: ${lastName}`);
  }

  public async enterShippingAddress(address: string): Promise<void> {
    await this.doEnterText(this.shippingAddressInput, address, `Entering shipping address: ${address}`);
  }

  public async enterCity(city: string): Promise<void> {
    await this.doEnterText(this.cityInput, city, `Entering city: ${city}`);
  }

  public async enterCardNumber(cardNumber: string): Promise<void> {
    await this.doEnterText(this.cardNumberInput, cardNumber, 'Entering card number');
  }

  public async enterExpiry(expiry: string): Promise<void> {
    await this.doEnterText(this.expiryInput, expiry, `Entering card expiry: ${expiry}`);
  }

  public async enterCvv(cvv: string): Promise<void> {
    await this.doEnterText(this.cvvInput, cvv, `Entering card CVV: ${cvv}`);
  }

  public async clickNextStep(): Promise<void> {
    await this.doClick(this.nextStepButton, 'Clicking on Next Step button');
    await this.cardNumberInput.waitFor({ state: 'visible', timeout: 60000 });
  }

  public async clickNextStepWithoutValidationWait(): Promise<void> {
    await this.doClick(this.nextStepButton, 'Clicking on Next Step button to trigger validation');
  }

  public async getFieldErrors(): Promise<string[]> {
    await this.fieldErrorMessages.first().waitFor({ state: 'visible', timeout: 10000 });
    return await this.fieldErrorMessages.allTextContents();
  }

  public async isStepIndicatorActive(stepNumber: 1 | 2 | 3): Promise<boolean> {
    const locator = stepNumber === 1 ? this.stepIndicator1 : stepNumber === 2 ? this.stepIndicator2 : this.stepIndicator3;
    await locator.waitFor({ state: 'visible', timeout: 10000 });
    const classAttr = await locator.getAttribute('class') ?? '';
    return classAttr.includes('step-active');
  }

  public async isShippingStepVisible(): Promise<boolean> {
    return await this.wizardStep1Content.isVisible().catch(() => false);
  }

  public async isPaymentStepVisible(): Promise<boolean> {
    return await this.wizardStep2Content.isVisible().catch(() => false);
  }

  public async clickBackStep(): Promise<void> {
    await this.doClick(this.backStepButton, 'Clicking on Back step button');
  }

  public async getFirstNameInputValue(): Promise<string> {
    return await this.firstNameInput.inputValue();
  }

  public async getCardNumberInputValue(): Promise<string> {
    return await this.cardNumberInput.inputValue();
  }

  public async getExpiryInputValue(): Promise<string> {
    return await this.expiryInput.inputValue();
  }

  public async getCvvInputValue(): Promise<string> {
    return await this.cvvInput.inputValue();
  }


  public async clickFinalSubmit(): Promise<void> {
    if (await this.doesElementExist(this.nextStepButton, 'Checking if Next Step button is visible')) {
      await this.doClick(this.nextStepButton, 'Clicking on Next Step button on Payment page');
    } else {
      await this.doClick(this.finalSubmitButton, 'Clicking on Complete Payment button on Confirm page');
    }
  }

  private async fillShippingDetails(firstName: string, lastName: string): Promise<void> {
    await this.enterFirstName(firstName);
    await this.enterLastName(lastName);
    await this.enterShippingAddress(CheckoutPage.DEFAULT_SHIPPING_ADDRESS);
    await this.enterCity(CheckoutPage.DEFAULT_SHIPPING_CITY);
    await this.clickNextStep();
  }

  private async fillPaymentDetails(cardNumber: string): Promise<void> {
    await this.enterCardNumber(cardNumber);
    await this.enterExpiry('12/30');
    await this.enterCvv('123');
  }

  private async waitForConfirmationMessage(expectedMessage: string): Promise<void> {
    await this.logMessage('INFO', `Waiting for confirmation message containing: ${expectedMessage}`);
    await expect(this.orderConfirmationMessage).toBeVisible({ timeout: 60000 });
    const cardText = (await this.orderConfirmationMessage.textContent() || '').replace(/\s+/g, ' ');
    expect(cardText).toContain('Payment Successful');
    expect(cardText).toContain('Thank you for your order');
  }

  private async submitPaymentUntilConfirmation(expectedMessage: string, maxAttempts: number, successMessage: string): Promise<void> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await this.clickFinalSubmit();
      try {
        await this.waitForConfirmationMessage(expectedMessage);
        await this.logMessage('INFO', successMessage);
        return;
      } catch (error: unknown) {
        if (attempt === maxAttempts) {
          throw error;
        }
        await this.logMessage('WARN', `Payment attempt ${attempt} did not complete successfully. Retrying payment.`);
      }
    }
  }

  public async getOrderConfirmationMessage(): Promise<string> {
    const text = await this.doGetText(this.orderConfirmationMessage, 'Getting order confirmation message');
    return text.replace(/\s+/g, ' ').trim();
  }

  public async waitForOrderConfirmationMessage(expectedMessage: string): Promise<void> {
    await this.logMessage('INFO', `Waiting for order confirmation message: ${expectedMessage}`);
    await expect(this.orderConfirmationMessage).toBeVisible({ timeout: 60000 });
    const cardText = (await this.orderConfirmationMessage.textContent() || '').replace(/\s+/g, ' ');
    expect(cardText).toContain('Payment Successful');
    expect(cardText).toContain('Thank you for your order');
  }

  public async completePaymentSuccessfully(firstName: string, lastName: string, cardNumber: string, expectedMessage: string, maxAttempts: number = 3): Promise<void> {
    await this.fillShippingDetails(firstName, lastName);
    await this.fillPaymentDetails(cardNumber);
    if (await this.doesElementExist(this.nextStepButton, 'Checking if Next Step button is visible on Payment page')) {
      await this.doClick(this.nextStepButton, 'Advancing from Payment page to Review & Confirm step');
      await this.waitForStepActive(3);
    }
    await this.submitPaymentUntilConfirmation(expectedMessage, maxAttempts, 'Payment completed successfully and order confirmation message is displayed.');
  }

  public async completePaymentAfterInvalidCardRetry(firstName: string, lastName: string, invalidCardNumber: string, validCardNumber: string, expectedMessage: string, retryAttempts: number = 3): Promise<void> {
    await this.fillShippingDetails(firstName, lastName);
    await this.enterCardNumber(invalidCardNumber);
    await this.enterExpiry('12/30');
    await this.enterCvv('123');
    await this.clickFinalSubmit();
    await this.logMessage('WARN', 'Invalid card entered; retrying with valid card number');
    await this.fillPaymentDetails(validCardNumber);
    if (await this.doesElementExist(this.nextStepButton, 'Checking if Next Step button is visible on Payment page')) {
      await this.doClick(this.nextStepButton, 'Advancing from Payment page to Review & Confirm step');
      await this.waitForStepActive(3);
    }
    await this.submitPaymentUntilConfirmation(expectedMessage, retryAttempts, 'Payment completed successfully after correcting card number.');
  }

  public async getNextStepButtonMarginLeft(): Promise<string> {
    return await this.nextStepButton.evaluate(el => getComputedStyle(el).marginLeft);
  }

  public async waitForNextStepButton(): Promise<void> {
    await this.nextStepButton.waitFor({ state: 'visible', timeout: 30000 });
  }

  public async waitForPaymentIframeVisible(): Promise<void> {
    await this.logMessage('INFO', 'Waiting for sandboxed payment card iframe and inputs to load');
    await this.paymentCardIframeElement.waitFor({ state: 'visible', timeout: 30000 });
    await this.iframeCardNumberInput.waitFor({ state: 'visible', timeout: 30000 });
  }

  public async isDirectCardInputPresent(): Promise<boolean> {
    return await this.doesElementExist(this.directCardNumberInput, 'Checking if direct card input is present');
  }

  private async clickInFrame(locator: Locator, logMessage: string): Promise<void> {
    await this.logMessage('INFO', logMessage);
    await locator.click({ timeout: 30000 });
  }

  public async waitForStepActive(stepNumber: 1 | 2 | 3): Promise<void> {
    const locator = stepNumber === 1 ? this.stepIndicator1 : stepNumber === 2 ? this.stepIndicator2 : this.stepIndicator3;
    await expect(locator).toHaveClass(/step-active/, { timeout: 15000 });
  }

  public async enterIframePaymentDetails(cardNumber: string, expiry: string, cvv: string): Promise<void> {
    await this.doEnterText(this.iframeCardNumberInput, cardNumber, 'Entering card number inside payment iframe');
    await this.doEnterText(this.iframeExpiryInput, expiry, `Entering expiry inside payment iframe: ${expiry}`);
    await this.doEnterText(this.iframeCvvInput, cvv, 'Entering CVV inside payment iframe');
  }

  public async getIframeCardNumberValue(): Promise<string> {
    return await this.iframeCardNumberInput.inputValue();
  }

  public async getIframeExpiryValue(): Promise<string> {
    return await this.iframeExpiryInput.inputValue();
  }

  public async getIframeCvvValue(): Promise<string> {
    return await this.iframeCvvInput.inputValue();
  }

  public async getIframeFieldErrors(): Promise<string[]> {
    await this.iframeFieldErrors.first().waitFor({ state: 'visible', timeout: 10000 });
    return await this.iframeFieldErrors.allTextContents();
  }

  public async clickCompletePayment(): Promise<void> {
    await this.doClick(this.finalSubmitButton, 'Clicking Complete Payment button');
  }

  public async waitForThreeDsModalVisible(): Promise<void> {
    await this.logMessage('INFO', 'Waiting for 3DS challenge modal and OTP iframe to be visible');
    await this.threeDsModal.waitFor({ state: 'visible', timeout: 30000 });
    await this.threeDsOtpInput.waitFor({ state: 'visible', timeout: 30000 });
  }

  public async waitForThreeDsModalHidden(): Promise<void> {
    await this.logMessage('INFO', 'Waiting for 3DS challenge modal to close');
    await this.threeDsModal.waitFor({ state: 'hidden', timeout: 30000 });
  }

  public async submitThreeDsOtp(otp: string): Promise<void> {
    await this.doEnterText(this.threeDsOtpInput, otp, 'Entering 3DS OTP code inside iframe');
    await this.clickInFrame(this.threeDsSubmitButton, 'Clicking Verify & Authorize inside 3DS iframe');
  }

  public async getThreeDsIframeErrorText(): Promise<string> {
    await this.threeDsIframeError.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.threeDsIframeError, 'Reading 3DS iframe error message')).trim();
  }

  public async cancelThreeDsChallenge(): Promise<void> {
    await this.clickInFrame(this.threeDsCancelButton, 'Clicking Cancel inside 3DS iframe');
  }

  public async getThreeDsErrorBannerText(): Promise<string> {
    await this.threeDsErrorBanner.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.threeDsErrorBanner, 'Reading 3DS cancellation error banner')).trim();
  }

  public async isThreeDsErrorBannerVisible(): Promise<boolean> {
    return await this.doesElementExist(this.threeDsErrorBanner, 'Checking if 3DS error banner is visible');
  }

  public async getOrderConfirmationId(): Promise<string> {
    await this.orderConfirmationId.waitFor({ state: 'visible', timeout: 15000 });
    return (await this.doGetText(this.orderConfirmationId, 'Reading order confirmation ID')).trim();
  }

  public async copyOrderId(): Promise<string> {
    await this.doClick(this.copyOrderIdButton, 'Clicking Copy Order ID on checkout confirmation');
    await this.copyOrderIdStatus.waitFor({ state: 'visible', timeout: 10000 });
    return (await this.doGetText(this.copyOrderIdStatus, 'Reading checkout copy status')).trim();
  }

  public async downloadCsvReceipt(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.doClick(this.downloadCsvButton, 'Clicking Download CSV Receipt on checkout confirmation'),
    ]);
    return download;
  }

  public async downloadPdfReceipt(): Promise<Download> {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.doClick(this.downloadPdfButton, 'Clicking Download PDF Receipt on checkout confirmation'),
    ]);
    return download;
  }

  public async openReceiptInNewTab(): Promise<Page> {
    const [newTab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.doClick(this.openReceiptTabLink, 'Opening printable receipt in a new tab'),
    ]);
    await newTab.waitForLoadState('domcontentloaded');
    return newTab;
  }

  public async openReceiptPopup(): Promise<Page> {
    const [popup] = await Promise.all([
      this.page.waitForEvent('popup'),
      this.doClick(this.openReceiptPopupButton, 'Opening receipt popup window'),
    ]);
    await popup.waitForLoadState('domcontentloaded');
    return popup;
  }
}
