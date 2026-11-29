import path from 'node:path';
import type {} from '@wdio/types';
import { browser } from '@wdio/globals';
import { addAttachment } from '@wdio/allure-reporter';
import { MOBILE_APP_ID } from '@buggybooks/contracts';

const appiumRoot = __dirname;
const reportsDir = path.join(appiumRoot, 'reports');
const apkPath = process.env.APPIUM_APP_PATH ? path.resolve(process.env.APPIUM_APP_PATH) : undefined;
const useExternalAppium = process.env.APPIUM_EXTERNAL === '1';

export const config: WebdriverIO.Config = {
  runner: 'local',
  tsConfigPath: path.resolve(appiumRoot, '..', 'tsconfig.json'),
  specs: [path.join(appiumRoot, 'specs/**/*.spec.ts')],
  exclude: [],
  maxInstances: 1,
  hostname: process.env.APPIUM_HOST ?? '127.0.0.1',
  port: Number(process.env.APPIUM_PORT ?? 4723),
  path: '/',

  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': process.env.APPIUM_DEVICE_NAME ?? 'Android Emulator',
      ...(process.env.ANDROID_SERIAL ? { 'appium:udid': process.env.ANDROID_SERIAL } : {}),
      'appium:appPackage': MOBILE_APP_ID,
      'appium:appActivity': '.MainActivity',
      ...(apkPath ? { 'appium:app': apkPath } : {}),
      'appium:noReset': false,
      'appium:fullReset': false,
      'appium:autoGrantPermissions': true,
      'appium:newCommandTimeout': 120,
      'appium:uiautomator2ServerInstallTimeout': 60000,
      'appium:uiautomator2ServerLaunchTimeout': 60000,
    },
  ],

  logLevel: 'warn',
  bail: 0,
  waitforTimeout: 20000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 3,

  services: useExternalAppium
    ? []
    : [
        [
          'appium',
          {
            logPath: reportsDir,
            args: {
              address: process.env.APPIUM_HOST ?? '127.0.0.1',
              port: Number(process.env.APPIUM_PORT ?? 4723),
              basePath: '/',
            },
          },
        ],
      ],

  framework: 'mocha',
  mochaOpts: {
    ui: 'bdd',
    timeout: 180000,
  },

  reporters: [
    'spec',
    [
      'allure',
      {
        outputDir: path.join(reportsDir, 'allure-results'),
        disableWebdriverStepsReporting: true,
        disableWebdriverScreenshotsReporting: false,
      },
    ],
  ],

  afterTest: async function (_test, _context, { passed }) {
    if (!passed) {
      try {
        const screenshot = await browser.takeScreenshot();
        await addAttachment('Failure Screenshot', Buffer.from(screenshot, 'base64'), 'image/png');
      } catch {
        // Ignore if session already terminated
      }
    }
  },
};
