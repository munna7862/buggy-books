# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ui/Profile/Test_006_ProfileSummaryAndOrderHistory.spec.ts >> Profile Summary and Order History >> UI_PROF_01: Verify user account profile summary and avatar preview render correctly @smoke @regression
- Location: src/tests/ui/Profile/Test_006_ProfileSummaryAndOrderHistory.spec.ts:27:7

# Error details

```
TimeoutError: locator.textContent: Timeout 15000ms exceeded.
Call log:
  - waiting for locator('//a[text()=\'Checkout\']')

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - link [ref=e5] [cursor=pointer]:
      - /url: /
      - heading "BuggyBooks" [level=2] [ref=e6]
    - navigation [ref=e7]:
      - link "Catalog" [ref=e8] [cursor=pointer]:
        - /url: /
      - link "Chaos Control" [ref=e9] [cursor=pointer]:
        - /url: /admin/chaos
      - link "Login" [ref=e10] [cursor=pointer]:
        - /url: /login
      - link "Sign Up" [ref=e11] [cursor=pointer]:
        - /url: /register
      - button "Toggle notifications" [ref=e13] [cursor=pointer]:
        - text: 🔔
        - 'generic "Live Feed: Connected" [ref=e14]'
  - main [ref=e15]:
    - generic [ref=e17]:
      - generic [ref=e18]:
        - heading "Join BuggyBooks" [level=1] [ref=e19]
        - paragraph [ref=e20]: Create an account to start your journey.
      - generic [ref=e21]: Failed to fetch
      - generic [ref=e24]:
        - generic [ref=e25]:
          - generic [ref=e26]: Full Name
          - textbox "John Doe" [ref=e27]: Profile Summary User
        - generic [ref=e28]:
          - generic [ref=e29]: Username
          - textbox "johndoe88" [ref=e30]: profile_user_1798828758774_5573a127
        - generic [ref=e31]:
          - generic [ref=e32]: Password
          - textbox "••••••••" [ref=e33]: Password123!
          - generic [ref=e34]: Strong
        - generic [ref=e41]:
          - generic [ref=e42]: Confirm Password
          - textbox "••••••••" [ref=e43]: Password123!
        - button "Create Account" [ref=e44] [cursor=pointer]
      - generic [ref=e45]:
        - text: Already have an account?
        - link "Sign in here" [ref=e46] [cursor=pointer]:
          - /url: /login
```

# Test source

```ts
  1  | import { Page, Locator } from '@playwright/test';
  2  | import { CommonFunctions } from '../../utils/common.util';
  3  | import { envConfig } from '../../config/env.config';
  4  | 
  5  | export class BasePage extends CommonFunctions {
  6  |   private static readonly DEFAULT_TIMEOUT = envConfig.timeout;
  7  | 
  8  |   constructor(protected page: Page) {
  9  |     super();
  10 |   }
  11 | 
  12 |   public async ensureNavElementVisible(targetLocator?: Locator): Promise<void> {
  13 |     try {
  14 |       const btnMobileMenu = this.page.locator('#mobile-menu-toggle');
  15 |       if (await btnMobileMenu.isVisible()) {
  16 |         const isExpanded = (await btnMobileMenu.getAttribute('aria-expanded')) === 'true';
  17 |         if (!isExpanded) {
  18 |           await btnMobileMenu.click();
  19 |           if (targetLocator) {
  20 |             await targetLocator.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined);
  21 |           }
  22 |         }
  23 |       }
  24 |     } catch {
  25 |       // Non-blocking fallback
  26 |     }
  27 |   }
  28 | 
  29 |   public async doClick(locator: Locator, sLogMessage: string): Promise<void> {
  30 |     await this.logMessage('INFO', sLogMessage);
  31 |     await this.ensureNavElementVisible(locator);
  32 |     await locator.click({ timeout: BasePage.DEFAULT_TIMEOUT });
  33 |   }
  34 | 
  35 |   public async doEnterText(locator: Locator, sValue: string, sLogMessage: string): Promise<void> {
  36 |     await this.logMessage('INFO', sLogMessage);
  37 |     await locator.fill(sValue, { timeout: BasePage.DEFAULT_TIMEOUT });
  38 |   }
  39 | 
  40 |   public async doGetText(locator: Locator, sLogMessage: string): Promise<string> {
  41 |     await this.logMessage('INFO', sLogMessage);
> 42 |     return (await locator.textContent({ timeout: BasePage.DEFAULT_TIMEOUT })) ?? '';
     |                           ^ TimeoutError: locator.textContent: Timeout 15000ms exceeded.
  43 |   }
  44 | 
  45 |   public async doGetAttribute(locator: Locator, sAttribute: string, sLogMessage: string): Promise<string | null> {
  46 |     await this.logMessage('INFO', sLogMessage);
  47 |     const value = await locator.getAttribute(sAttribute, { timeout: BasePage.DEFAULT_TIMEOUT });
  48 |     await this.logMessage('INFO', `Attribute ${sAttribute} has value: ${value}`);
  49 |     return value;
  50 |   }
  51 | 
  52 |   public async mouseHover(locator: Locator, sLogMessage: string): Promise<void> {
  53 |     await this.logMessage('INFO', sLogMessage);
  54 |     await locator.hover({ timeout: BasePage.DEFAULT_TIMEOUT });
  55 |   }
  56 | 
  57 |   public async clearAndSetInputValue(inputField: Locator, inputValue: string): Promise<void> {
  58 |     await inputField.click({ timeout: BasePage.DEFAULT_TIMEOUT });
  59 |     await inputField.fill('', { timeout: BasePage.DEFAULT_TIMEOUT });
  60 |     await this.logMessage('INFO', 'Cleared input value');
  61 |     await inputField.fill(inputValue, { timeout: BasePage.DEFAULT_TIMEOUT });
  62 |     await this.logMessage('INFO', `Set input value to ${inputValue}`);
  63 |   }
  64 | 
  65 |   public async addTextFieldValue(value: string, fieldLocator: Locator): Promise<void> {
  66 |     await fieldLocator.click({ timeout: BasePage.DEFAULT_TIMEOUT });
  67 |     await fieldLocator.pressSequentially(value, { timeout: BasePage.DEFAULT_TIMEOUT });
  68 |   }
  69 | 
  70 |   public async doesElementExist(locator: Locator, sLogMessage: string): Promise<boolean> {
  71 |     const isVisible = await locator.isVisible();
  72 |     await this.logMessage('INFO', `${sLogMessage} - Element ${isVisible ? 'is' : 'is not'} visible`);
  73 |     return isVisible;
  74 |   }
  75 | }
  76 | 
```