import { test, expect } from '../../../core/base/base.fixture';
import { envConfig } from '../../../config/env.config';
import TestData from '../../../test-data/ui/Checkout/Test_008_PaymentIframeAnd3DS.json';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Sandboxed Payment iFrame & 3DS Challenge', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test.afterEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test('UI_IFRAME_01: Complete Checkout via Sandboxed Payment iFrame and 3DS Approval @smoke @regression @chaos', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    commonFunctions,
    page,
    request,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Enable usePaymentIframe chaos flag for this isolated session', async () => {
      const res = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
        data: { usePaymentIframe: true },
      });
      await commonFunctions.verifyValue(res.status(), 200, 'Verifying chaos config update returns 200');
    });

    await test.step('Register user, add book to cart, and navigate to checkout', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();
    });

    await test.step('Complete shipping step and verify isolated payment iframe is active', async () => {
      await checkoutPage.enterFirstName(TestData.SHIPPING.firstName);
      await checkoutPage.enterLastName(TestData.SHIPPING.lastName);
      await checkoutPage.enterShippingAddress(TestData.SHIPPING.address);
      await checkoutPage.enterCity(TestData.SHIPPING.city);
      await checkoutPage.clickNextStepWithoutValidationWait();

      await checkoutPage.waitForPaymentIframeVisible();
      await commonFunctions.verifyValue(
        await checkoutPage.isDirectCardInputPresent(),
        false,
        'Verifying direct card input is replaced by payment iframe',
      );
    });

    await test.step('Enter card details inside iframe and advance to Review & Confirm', async () => {
      await checkoutPage.enterIframePaymentDetails(
        TestData.VALID_PAYMENT.creditCard,
        TestData.VALID_PAYMENT.expiry,
        TestData.VALID_PAYMENT.cvv,
      );
      await checkoutPage.clickNextStepWithoutValidationWait();
      await checkoutPage.waitForStepActive(3);
      await commonFunctions.verifyValue(
        await checkoutPage.isStepIndicatorActive(3),
        true,
        'Verifying Step 3 indicator is active after iframe card entry',
      );
    });

    await test.step('Complete 3DS OTP challenge inside modal iframe and confirm order success', async () => {
      await checkoutPage.clickCompletePayment();
      await checkoutPage.waitForThreeDsModalVisible();
      await checkoutPage.submitThreeDsOtp(TestData.THREE_DS.validOtp);
      await checkoutPage.waitForThreeDsModalHidden();
      await checkoutPage.waitForOrderConfirmationMessage(TestData.EXPECTED_SUCCESS);
    });
  });

  test('UI_IFRAME_02: Payment iFrame Validation Errors and Back-Step State Preservation @regression @chaos', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    commonFunctions,
    page,
    request,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Enable usePaymentIframe chaos flag and reach Step 2', async () => {
      const res = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
        data: { usePaymentIframe: true },
      });
      await commonFunctions.verifyValue(res.status(), 200, 'Verifying chaos config update returns 200');

      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.enterFirstName(TestData.SHIPPING.firstName);
      await checkoutPage.enterLastName(TestData.SHIPPING.lastName);
      await checkoutPage.enterShippingAddress(TestData.SHIPPING.address);
      await checkoutPage.enterCity(TestData.SHIPPING.city);
      await checkoutPage.clickNextStepWithoutValidationWait();
      await checkoutPage.waitForPaymentIframeVisible();
    });

    await test.step('Submit invalid card data inside iframe and verify inline validation errors', async () => {
      await checkoutPage.enterIframePaymentDetails(
        TestData.INVALID_PAYMENT.creditCard,
        TestData.INVALID_PAYMENT.expiry,
        TestData.INVALID_PAYMENT.cvv,
      );
      await checkoutPage.clickNextStepWithoutValidationWait();

      const iframeErrors = await checkoutPage.getIframeFieldErrors();
      await commonFunctions.verifyCondition(
        iframeErrors.includes(TestData.ERRORS.creditCard),
        'Verifying credit card 16-digit error inside iframe',
      );
      await commonFunctions.verifyCondition(
        iframeErrors.includes(TestData.ERRORS.expiry),
        'Verifying expiry MM/YY error inside iframe',
      );
      await commonFunctions.verifyCondition(
        iframeErrors.includes(TestData.ERRORS.cvv),
        'Verifying CVV 3-digit error inside iframe',
      );
    });

    await test.step('Enter valid details, go Back to Step 1, return to Step 2, and assert state persists', async () => {
      await checkoutPage.enterIframePaymentDetails(
        TestData.VALID_PAYMENT.creditCard,
        TestData.VALID_PAYMENT.expiry,
        TestData.VALID_PAYMENT.cvv,
      );
      await checkoutPage.clickBackStep();
      await checkoutPage.waitForStepActive(1);
      await commonFunctions.verifyValue(
        await checkoutPage.isShippingStepVisible(),
        true,
        'Verifying returned to Step 1 shipping view',
      );

      await checkoutPage.clickNextStepWithoutValidationWait();
      await checkoutPage.waitForPaymentIframeVisible();

      await expect.poll(async () => checkoutPage.getIframeCardNumberValue()).toBe(TestData.VALID_PAYMENT.creditCard);
      await commonFunctions.verifyValue(
        await checkoutPage.getIframeExpiryValue(),
        TestData.VALID_PAYMENT.expiry,
        'Verifying iframe expiry persisted across Back/Next',
      );
      await commonFunctions.verifyValue(
        await checkoutPage.getIframeCvvValue(),
        TestData.VALID_PAYMENT.cvv,
        'Verifying iframe CVV persisted across Back/Next',
      );
    });
  });

  test('UI_IFRAME_03: 3DS Challenge Invalid OTP Rejection and Cancellation Recovery @regression @chaos', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    commonFunctions,
    page,
    request,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Enable usePaymentIframe chaos flag and reach Step 3 Confirm', async () => {
      const res = await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
        data: { usePaymentIframe: true },
      });
      await commonFunctions.verifyValue(res.status(), 200, 'Verifying chaos config update returns 200');

      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.enterFirstName(TestData.SHIPPING.firstName);
      await checkoutPage.enterLastName(TestData.SHIPPING.lastName);
      await checkoutPage.enterShippingAddress(TestData.SHIPPING.address);
      await checkoutPage.enterCity(TestData.SHIPPING.city);
      await checkoutPage.clickNextStepWithoutValidationWait();
      await checkoutPage.waitForPaymentIframeVisible();

      await checkoutPage.enterIframePaymentDetails(
        TestData.VALID_PAYMENT.creditCard,
        TestData.VALID_PAYMENT.expiry,
        TestData.VALID_PAYMENT.cvv,
      );
      await checkoutPage.clickNextStepWithoutValidationWait();
      await checkoutPage.waitForStepActive(3);
      await commonFunctions.verifyValue(
        await checkoutPage.isStepIndicatorActive(3),
        true,
        'Verifying Step 3 reached before 3DS challenge',
      );
    });

    await test.step('Reject invalid OTP inside 3DS iframe and keep modal open', async () => {
      await checkoutPage.clickCompletePayment();
      await checkoutPage.waitForThreeDsModalVisible();
      await checkoutPage.submitThreeDsOtp(TestData.THREE_DS.invalidOtp);

      const otpError = await checkoutPage.getThreeDsIframeErrorText();
      await commonFunctions.verifyValue(
        otpError,
        TestData.ERRORS.threeDsInvalidOtp,
        'Verifying invalid OTP error message inside 3DS iframe',
      );
    });

    await test.step('Cancel 3DS challenge and verify cancellation banner on checkout', async () => {
      await checkoutPage.cancelThreeDsChallenge();
      await checkoutPage.waitForThreeDsModalHidden();

      const bannerText = await checkoutPage.getThreeDsErrorBannerText();
      await commonFunctions.verifyValue(
        bannerText,
        TestData.ERRORS.threeDsCancelled,
        'Verifying cancellation error banner displayed on checkout',
      );
    });

    await test.step('Retry payment with valid OTP, confirm banner cleared, and complete order', async () => {
      await checkoutPage.clickCompletePayment();
      await checkoutPage.waitForThreeDsModalVisible();
      await commonFunctions.verifyValue(
        await checkoutPage.isThreeDsErrorBannerVisible(),
        false,
        'Verifying cancellation banner clears on retry',
      );
      await checkoutPage.submitThreeDsOtp(TestData.THREE_DS.validOtp);
      await checkoutPage.waitForThreeDsModalHidden();
      await checkoutPage.waitForOrderConfirmationMessage(TestData.EXPECTED_SUCCESS);
    });
  });

  test('UI_IFRAME_04: Activate Payment iFrame Mode via Chaos Control Dashboard @regression @chaos', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    chaosDashboardPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);

    await test.step('Enable Sandboxed Payment iFrame & 3DS from Chaos Control Dashboard', async () => {
      await chaosDashboardPage.navigateToDashboard(envConfig.baseUrl);
      await chaosDashboardPage.togglePaymentIframe(true);
      await commonFunctions.verifyValue(
        await chaosDashboardPage.isPaymentIframeToggleChecked(),
        true,
        'Verifying payment iframe toggle is enabled in Chaos Dashboard',
      );
      await chaosDashboardPage.applyChaosConfig();
    });

    await test.step('Register user, add book, and confirm Step 2 renders the payment iframe', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.enterFirstName(TestData.SHIPPING.firstName);
      await checkoutPage.enterLastName(TestData.SHIPPING.lastName);
      await checkoutPage.enterShippingAddress(TestData.SHIPPING.address);
      await checkoutPage.enterCity(TestData.SHIPPING.city);
      await checkoutPage.clickNextStepWithoutValidationWait();

      await checkoutPage.waitForPaymentIframeVisible();
      await commonFunctions.verifyValue(
        await checkoutPage.isDirectCardInputPresent(),
        false,
        'Verifying direct card input is hidden when enabled from Chaos Dashboard',
      );
    });
  });
});
