import { MOBILE_TEST_IDS } from '@buggybooks/contracts';
import { BaseMobileScreen, type MobileElement } from '../core/base-mobile.screen.js';

const ids = MOBILE_TEST_IDS.checkout;
const FIRST_NAME_A11Y = 'First Name';
const LAST_NAME_A11Y = 'Last Name';
const CARD_A11Y = 'Credit Card Number';
const SUBMIT_A11Y = 'Place order';

export class CheckoutScreen extends BaseMobileScreen {
  private get screen(): MobileElement {
    return this.byTestId(ids.screen);
  }

  private get summaryTotal(): MobileElement {
    return this.byTestId(ids.summaryTotal);
  }

  private get retryBanner(): MobileElement {
    return this.byTestId(ids.retryBanner);
  }

  private get retryButton(): MobileElement {
    return this.byTestId(ids.retryButton);
  }

  private get confirmationCard(): MobileElement {
    return this.byTestId(ids.confirmation);
  }

  private get orderIdText(): MobileElement {
    return this.byTestId(ids.orderId);
  }

  private get continueShoppingButton(): MobileElement {
    return this.byTestId(ids.continueShopping);
  }

  public async waitForReady(timeoutMs?: number): Promise<void> {
    await this.waitForVisible(this.screen, 'Wait for Checkout screen', timeoutMs);
  }

  public async getSummaryTotal(): Promise<string> {
    return this.doGetText(this.summaryTotal, 'Read Checkout summary total');
  }

  public async fillCheckoutForm(firstName: string, lastName: string, creditCard: string): Promise<void> {
    const firstInput = await this.resolveWithFallback(ids.firstName, FIRST_NAME_A11Y);
    await this.doEnterText(firstInput, firstName, 'Enter checkout first name');

    const lastInput = await this.resolveWithFallback(ids.lastName, LAST_NAME_A11Y);
    await this.doEnterText(lastInput, lastName, 'Enter checkout last name');

    const cardInput = await this.resolveWithFallback(ids.creditCard, CARD_A11Y);
    await this.doEnterText(cardInput, creditCard, 'Enter checkout credit card number');
  }

  public async submitOrder(): Promise<void> {
    await this.scrollToA11yLabel(SUBMIT_A11Y, 'Scroll to Place Order button');
    const submitBtn = await this.resolveWithFallback(ids.submit, SUBMIT_A11Y);
    await this.doClick(submitBtn, 'Tap Place order');
  }

  public async waitForRetryBanner(timeoutMs?: number): Promise<void> {
    await this.scrollToTop('Scroll up to checkout retry banner');
    await this.waitForVisible(this.retryBanner, 'Wait for checkout retry banner', timeoutMs);
  }

  public async tapRetryPayment(): Promise<void> {
    await this.doClick(this.retryButton, 'Tap Retry payment on retry banner');
  }

  public async waitForConfirmation(timeoutMs?: number): Promise<string> {
    await this.waitForVisible(this.confirmationCard, 'Wait for Checkout order confirmation', timeoutMs);
    return this.doGetText(this.orderIdText, 'Read confirmed Order ID');
  }

  public async continueAfterConfirmation(): Promise<void> {
    await this.doClick(this.continueShoppingButton, 'Tap Continue after checkout confirmation');
  }
}
