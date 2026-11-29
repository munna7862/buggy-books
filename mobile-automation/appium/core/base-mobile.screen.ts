import assert from 'node:assert/strict';
import { $, browser } from '@wdio/globals';
import { addStep } from '@wdio/allure-reporter';
import { MOBILE_APP_ID } from '@buggybooks/contracts';
import { Status } from 'allure-js-commons';

export type RawMobileElement = Awaited<ReturnType<typeof $>>;
export type MobileElement = ReturnType<typeof $> | RawMobileElement;

/**
 * Base mobile screen object mirroring Playwright's `BasePage` architecture.
 * Encapsulates UiAutomator2 selector builders (`resourceId`, `accessibilityLabel`),
 * Allure step logging, resilient waits/scrolls, and assertion helpers.
 */
export class BaseMobileScreen {
  protected static readonly DEFAULT_TIMEOUT = 20000;
  private static readonly FALLBACK_PROBE_TIMEOUT = 2500;

  protected logStep(level: 'INFO' | 'PASS' | 'FAIL', message: string): void {
    const status = level === 'FAIL' ? Status.FAILED : Status.PASSED;
    try {
      void addStep(`[${level}] ${message}`, undefined, status).catch(() => undefined);
    } catch {
      // Safe outside active Allure test contexts (e.g., hooks or typecheck smoke calls)
    }
  }

  /** Selects a native element by React Native `testID` mapped to Android `resource-id`. */
  protected byTestId(testId: string): MobileElement {
    return $(`android=new UiSelector().resourceId("${testId}")`);
  }

  /** Selects a native element matching both React Native `testID` and visible text. */
  protected byTestIdWithText(testId: string, text: string): MobileElement {
    return $(`android=new UiSelector().resourceId("${testId}").text("${text}")`);
  }

  /** Selects a native element by React Native `accessibilityLabel` (Appium Accessibility ID). */
  protected byA11yLabel(label: string): MobileElement {
    return $(`~${label}`);
  }

  /** Selects a native element whose visible text contains `substring`. */
  protected byTextContains(substring: string): MobileElement {
    return $(`android=new UiSelector().textContains("${substring}")`);
  }

  /**
   * Resolves a baseline `testID` locator first, falling back to semantic `accessibilityLabel`
   * when `mobileObfuscatedIds` chaos swaps element IDs.
   */
  protected async resolveWithFallback(
    testId: string,
    a11yLabel: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<RawMobileElement> {
    const primary = await this.byTestId(testId);
    const probeTimeout = Math.min(BaseMobileScreen.FALLBACK_PROBE_TIMEOUT, timeoutMs);

    try {
      await primary.waitForDisplayed({ timeout: probeTimeout });
      return primary;
    } catch {
      this.logStep('INFO', `Falling back to accessibilityLabel "${a11yLabel}" for ${testId}`);
      const fallback = await this.byA11yLabel(a11yLabel);
      await fallback.waitForDisplayed({ timeout: timeoutMs });
      return fallback;
    }
  }

  public async waitForVisible(
    element: MobileElement,
    logMessage: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<void> {
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs });
  }

  public async waitForHidden(
    element: MobileElement,
    logMessage: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<void> {
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs, reverse: true });
  }

  public async doClick(
    element: MobileElement,
    logMessage: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<void> {
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs });
    await target.click();
  }

  public async doEnterText(
    element: MobileElement,
    value: string,
    logMessage: string,
    options: { hideKeyboardAfter?: boolean; timeoutMs?: number } = {},
  ): Promise<void> {
    const { hideKeyboardAfter = true, timeoutMs = BaseMobileScreen.DEFAULT_TIMEOUT } = options;
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs });
    await target.click();
    await target.clearValue();
    await target.setValue(value);
    if (hideKeyboardAfter) {
      await this.dismissKeyboard();
    }
  }

  public async clearAndSetInputValue(element: MobileElement, value: string): Promise<void> {
    const target = await element;
    await target.waitForDisplayed({ timeout: BaseMobileScreen.DEFAULT_TIMEOUT });
    await target.click();
    await target.clearValue();
    await target.setValue(value);
    await this.dismissKeyboard();
  }

  public async doGetText(
    element: MobileElement,
    logMessage: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<string> {
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs });
    return (await target.getText()) ?? '';
  }

  public async doGetAttribute(
    element: MobileElement,
    attribute: string,
    logMessage: string,
    timeoutMs: number = BaseMobileScreen.DEFAULT_TIMEOUT,
  ): Promise<string | null> {
    this.logStep('INFO', logMessage);
    const target = await element;
    await target.waitForDisplayed({ timeout: timeoutMs });
    return target.getAttribute(attribute);
  }

  public async doesElementExist(
    element: MobileElement,
    logMessage: string,
    timeoutMs: number = 2500,
  ): Promise<boolean> {
    try {
      const target = await element;
      await target.waitForDisplayed({ timeout: timeoutMs });
      this.logStep('INFO', `${logMessage} - visible`);
      return true;
    } catch {
      this.logStep('INFO', `${logMessage} - not visible`);
      return false;
    }
  }

  /**
   * Scrolls cleanly to bring an element identified by `accessibilityLabel` into view
   * (resilient to both keyboard occlusion and `mobileObfuscatedIds`).
   */
  public async scrollToA11yLabel(label: string, logMessage: string = `Scroll to "${label}"`): Promise<RawMobileElement> {
    this.logStep('INFO', logMessage);
    const direct = await this.byA11yLabel(label);
    if (await direct.isDisplayed().catch(() => false)) {
      return direct;
    }
    const scrollable = await $(
      `android=new UiScrollable(new UiSelector().scrollable(true)).scrollIntoView(new UiSelector().description("${label}"))`,
    );
    try {
      await scrollable.waitForDisplayed({ timeout: BaseMobileScreen.DEFAULT_TIMEOUT });
      return scrollable;
    } catch {
      const target = await this.byA11yLabel(label);
      await target.waitForDisplayed({ timeout: BaseMobileScreen.DEFAULT_TIMEOUT });
      return target;
    }
  }

  /** Scrolls the active scrollable container back to the top (e.g., after bottom form submission). */
  public async scrollToTop(logMessage: string = 'Scroll to top of view'): Promise<void> {
    this.logStep('INFO', logMessage);
    try {
      const container = await $(`android=new UiScrollable(new UiSelector().scrollable(true)).scrollToBeginning(5)`);
      await container.isExisting();
    } catch {
      // View may not be scrollable on larger viewports
    }
  }

  /** Backgrounds and resumes the app cleanly, triggering `AppState` `'active'` listeners. */
  public async backgroundAndResume(seconds: number = 1): Promise<void> {
    this.logStep('INFO', `Background app for ${seconds}s to trigger resume handlers`);
    await browser.background(seconds);
  }

  /** Dismisses the Android soft keyboard if currently shown. */
  public async dismissKeyboard(): Promise<void> {
    try {
      if (await browser.isKeyboardShown()) {
        await browser.hideKeyboard();
      }
    } catch {
      // Soft keyboard may already be closed
    }
  }

  public async setOrientation(orientation: 'PORTRAIT' | 'LANDSCAPE'): Promise<void> {
    this.logStep('INFO', `Set screen orientation to ${orientation}`);
    await browser.setOrientation(orientation);
  }

  /**
   * Terminates and relaunches the app cleanly, clearing app storage when requested
   * and retrying transient Android 14 cold-start races against `readyTestId`.
   */
  public async relaunchApp(readyTestId: string, options: { clearData?: boolean; maxAttempts?: number } = {}): Promise<void> {
    const { clearData = false, maxAttempts = 3 } = options;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      this.logStep('INFO', `Relaunch app attempt ${attempt}/${maxAttempts} (clearData=${clearData})`);
      await browser.terminateApp(MOBILE_APP_ID);
      if (clearData) {
        await browser.execute('mobile: clearApp', { appId: MOBILE_APP_ID });
      }
      await browser.activateApp(MOBILE_APP_ID);

      try {
        const readyEl = await this.byTestId(readyTestId);
        await readyEl.waitForDisplayed({ timeout: 15000 });
        return;
      } catch (error) {
        if (attempt === maxAttempts) {
          throw error;
        }
      }
    }
  }

  public async verifyValue<T>(actual: T, expected: T, description: string): Promise<void> {
    try {
      assert.strictEqual(actual, expected, `${description} (expected ${String(expected)}, received ${String(actual)})`);
      this.logStep('PASS', `${description} - matched [${String(actual)}]`);
    } catch (error) {
      this.logStep('FAIL', `${description} - expected [${String(expected)}], received [${String(actual)}]`);
      throw error;
    }
  }

  public async verifyCondition(condition: boolean, description: string): Promise<void> {
    if (!condition) {
      this.logStep('FAIL', `${description} - condition was false`);
      assert.fail(description);
    }
    this.logStep('PASS', `${description} - condition met`);
  }
}
