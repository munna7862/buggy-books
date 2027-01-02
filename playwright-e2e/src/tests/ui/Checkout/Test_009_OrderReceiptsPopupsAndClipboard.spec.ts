import { readFile } from 'fs/promises';
import { test } from '../../../core/base/base.fixture';
import { envConfig } from '../../../config/env.config';
import { OrderReceiptPage } from '../../../pages/order-receipt.page';
import TestData from '../../../test-data/ui/Checkout/Test_009_OrderReceiptsPopupsAndClipboard.json';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Order Receipts, Downloads, Popups & Clipboard', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
    await request.post(`${envConfig.apiBaseUrl}/api/test/config`, {
      data: { checkoutFailureRate: 0, inventoryLockingRate: 0 },
    });
  });

  test.afterEach(async ({ request }) => {
    await request.post(`${envConfig.apiBaseUrl}/api/test/reset`);
  });

  test('UI_REC_01: Download Valid CSV and PDF Order Receipts After Checkout @smoke @regression', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);
    let orderId = '';

    await test.step('Register user, add a book to cart, and complete checkout', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.completePaymentSuccessfully(
        TestData.SHIPPING.firstName,
        TestData.SHIPPING.lastName,
        TestData.PAYMENT.cardNumber,
        TestData.EXPECTED_CONFIRMATION,
        3,
      );
      orderId = await checkoutPage.getOrderConfirmationId();
      await commonFunctions.verifyCondition(orderId.length > 0, 'Verifying checkout confirmation exposes order ID');
    });

    await test.step('Download CSV receipt and validate filename and contents', async () => {
      const csvDownload = await checkoutPage.downloadCsvReceipt();
      await commonFunctions.verifyValue(
        csvDownload.suggestedFilename(),
        `buggybooks-receipt-${orderId}.csv`,
        'Verifying CSV suggested filename matches order ID',
      );
      const csvPath = await csvDownload.path();
      const csvContent = csvPath ? await readFile(csvPath, 'utf-8') : '';
      await commonFunctions.verifyCondition(
        csvContent.includes(TestData.EXPECTED_CSV_HEADER),
        'Verifying CSV download contains expected header row',
      );
      await commonFunctions.verifyCondition(
        csvContent.includes(orderId),
        'Verifying CSV download contains order ID',
      );
      await commonFunctions.verifyCondition(
        csvContent.includes(`${TestData.SHIPPING.firstName} ${TestData.SHIPPING.lastName}`),
        'Verifying CSV download contains customer name',
      );
    });

    await test.step('Download PDF receipt and validate PDF 1.4 structure and order metadata', async () => {
      const pdfDownload = await checkoutPage.downloadPdfReceipt();
      await commonFunctions.verifyValue(
        pdfDownload.suggestedFilename(),
        `buggybooks-receipt-${orderId}.pdf`,
        'Verifying PDF suggested filename matches order ID',
      );
      const pdfPath = await pdfDownload.path();
      const pdfContent = pdfPath ? await readFile(pdfPath, 'latin1') : '';
      await commonFunctions.verifyCondition(
        pdfContent.startsWith('%PDF-1.4\n'),
        'Verifying PDF download begins with %PDF-1.4 header',
      );
      await commonFunctions.verifyCondition(
        pdfContent.includes('xref\n'),
        'Verifying PDF download includes xref table',
      );
      await commonFunctions.verifyCondition(
        pdfContent.includes('%%EOF\n'),
        'Verifying PDF download ends with %%EOF marker',
      );
      await commonFunctions.verifyCondition(
        pdfContent.includes(`Order ID: ${orderId}`),
        'Verifying PDF download contains order ID',
      );
      await commonFunctions.verifyCondition(
        pdfContent.includes('Total: $'),
        'Verifying PDF download contains order total',
      );
    });
  });

  test('UI_REC_02: Copy Order ID to Clipboard and Verify Clipboard Contents @regression', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    commonFunctions,
    page,
    context,
    browserName,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);
    if (browserName === 'chromium') {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    }

    let orderId = '';

    await test.step('Register user, add a book to cart, and complete checkout', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.completePaymentSuccessfully(
        TestData.SHIPPING.firstName,
        TestData.SHIPPING.lastName,
        TestData.PAYMENT.cardNumber,
        TestData.EXPECTED_CONFIRMATION,
        3,
      );
      orderId = await checkoutPage.getOrderConfirmationId();
    });

    await test.step('Copy order ID and verify status feedback and clipboard payload', async () => {
      const statusText = await checkoutPage.copyOrderId();
      if (browserName === 'chromium') {
        await commonFunctions.verifyValue(
          statusText,
          TestData.EXPECTED_COPIED_STATUS,
          'Verifying copy button displays Copied! status',
        );
        const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
        await commonFunctions.verifyValue(
          clipboardText,
          orderId,
          'Verifying clipboard contains exact order ID on Chromium',
        );
      } else {
        await commonFunctions.verifyCondition(
          statusText === TestData.EXPECTED_COPIED_STATUS || statusText === 'Copy failed',
          'Verifying copy button displays feedback status on non-Chromium browser',
        );
      }
    });
  });

  test('UI_REC_03: Multi-Tab Receipt Navigation, Profile Order History, and Popup Window Download @smoke @regression', async ({
    signUpPage,
    catalogPage,
    cartPage,
    checkoutPage,
    profilePage,
    commonFunctions,
    page,
  }) => {
    const testUser = TestData.USER_PREFIX + commonFunctions.generateRandomString(6);
    let orderId = '';

    await test.step('Register user, add a book to cart, and complete checkout', async () => {
      await page.goto(envConfig.baseUrl);
      await signUpPage.clickSignUp();
      await signUpPage.registerNewUser(`Full ${testUser}`, testUser, TestData.PASSWORD, TestData.PASSWORD);

      await catalogPage.navigateToCatalog(envConfig.baseUrl);
      await catalogPage.getBooksCount();
      await catalogPage.addBookToCart(1);

      await cartPage.openCart();
      await cartPage.proceedToCheckout();

      await checkoutPage.completePaymentSuccessfully(
        TestData.SHIPPING.firstName,
        TestData.SHIPPING.lastName,
        TestData.PAYMENT.cardNumber,
        TestData.EXPECTED_CONFIRMATION,
        3,
      );
      orderId = await checkoutPage.getOrderConfirmationId();
    });

    await test.step('Open printable receipt in a new tab and verify order metadata', async () => {
      const receiptTab = await checkoutPage.openReceiptInNewTab();
      try {
        const receiptPage = new OrderReceiptPage(receiptTab);
        await receiptPage.waitForReceiptLoaded();

        await commonFunctions.verifyValue(
          await receiptPage.getViewBadgeText(),
          TestData.EXPECTED_PRINTABLE_BADGE,
          'Verifying new-tab receipt shows Printable View badge',
        );
        await commonFunctions.verifyValue(
          await receiptPage.getOrderId(),
          orderId,
          'Verifying new-tab receipt matches order ID',
        );
        await commonFunctions.verifyValue(
          await receiptPage.getCustomerName(),
          `${TestData.SHIPPING.firstName} ${TestData.SHIPPING.lastName}`,
          'Verifying new-tab receipt matches customer name',
        );
        await commonFunctions.verifyCondition(
          (await receiptPage.getItemRowCount()) >= 1,
          'Verifying new-tab receipt lists purchased book rows',
        );
      } finally {
        if (!receiptTab.isClosed()) {
          await receiptTab.close();
        }
      }
    });

    await test.step('Navigate to Profile, open receipt popup from Order History, download CSV, and close popup', async () => {
      await profilePage.openProfile();
      await profilePage.waitForOrderInHistory(orderId);

      const popup = await profilePage.openOrderReceiptPopupFromHistory(orderId);
      try {
        const popupReceiptPage = new OrderReceiptPage(popup);
        await popupReceiptPage.waitForReceiptLoaded();

        await commonFunctions.verifyValue(
          await popupReceiptPage.getViewBadgeText(),
          TestData.EXPECTED_POPUP_BADGE,
          'Verifying popup receipt shows Popup Window badge',
        );
        await commonFunctions.verifyValue(
          await popupReceiptPage.getOrderId(),
          orderId,
          'Verifying popup receipt matches order ID',
        );

        const popupCsvDownload = await popupReceiptPage.downloadCsvReceipt();
        await commonFunctions.verifyValue(
          popupCsvDownload.suggestedFilename(),
          `buggybooks-receipt-${orderId}.csv`,
          'Verifying CSV downloaded from popup matches order ID',
        );
        const popupCsvPath = await popupCsvDownload.path();
        const popupCsvContent = popupCsvPath ? await readFile(popupCsvPath, 'utf-8') : '';
        await commonFunctions.verifyCondition(
          popupCsvContent.includes(orderId),
          'Verifying popup CSV content contains order ID',
        );

        await popupReceiptPage.closePopupWindow();
        await commonFunctions.verifyValue(
          popup.isClosed(),
          true,
          'Verifying popup window closes cleanly',
        );
      } finally {
        if (!popup.isClosed()) {
          await popup.close();
        }
      }
    });
  });
});
