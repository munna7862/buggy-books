import type { PaymentData, ValidationErrors } from '../../utils/validators';

export const THREE_DS_DEMO_OTP = '123456';

export function createFrameChannelId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${prefix}-${hex}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

export function extractPaymentData(data: PaymentData): PaymentData {
  return {
    creditCard: data.creditCard,
    expiry: data.expiry,
    cvv: data.cvv,
  };
}

export interface PaymentReadyMessage {
  type: 'BB_PAYMENT_READY';
  channelId: string;
}

export interface PaymentChangeMessage {
  type: 'BB_PAYMENT_CHANGE';
  channelId: string;
  payload: PaymentData;
}

export interface PaymentSyncMessage {
  type: 'BB_PAYMENT_SYNC';
  channelId: string;
  data: PaymentData;
  errors: ValidationErrors;
  injectA11yViolations: boolean;
}

export interface PaymentMetaMessage {
  type: 'BB_PAYMENT_META';
  channelId: string;
  errors: ValidationErrors;
  injectA11yViolations: boolean;
}

export interface ThreeDSReadyMessage {
  type: 'BB_3DS_READY';
  channelId: string;
}

export interface ThreeDSInitMessage {
  type: 'BB_3DS_INIT';
  channelId: string;
  maskedCard: string;
  totalFormatted: string;
}

export interface ThreeDSResultMessage {
  type: 'BB_3DS_RESULT';
  channelId: string;
  status: 'approved' | 'cancelled';
}

export type PaymentFrameToParentMessage = PaymentReadyMessage | PaymentChangeMessage;
export type ParentToPaymentFrameMessage = PaymentSyncMessage | PaymentMetaMessage;
export type ThreeDSFrameToParentMessage = ThreeDSReadyMessage | ThreeDSResultMessage;
export type ParentToThreeDSFrameMessage = ThreeDSInitMessage;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPaymentData(value: unknown): value is PaymentData {
  if (!isRecord(value)) return false;
  return (
    typeof value.creditCard === 'string' &&
    typeof value.expiry === 'string' &&
    typeof value.cvv === 'string'
  );
}

function isValidationErrors(value: unknown): value is ValidationErrors {
  if (!isRecord(value)) return false;
  const allowedKeys = ['firstName', 'lastName', 'address', 'city', 'creditCard', 'expiry', 'cvv'];
  return Object.entries(value).every(
    ([key, val]) => allowedKeys.includes(key) && (val === undefined || typeof val === 'string'),
  );
}

export function isPaymentFrameMessage(
  data: unknown,
  channelId: string,
): data is PaymentFrameToParentMessage {
  if (!isRecord(data) || data.channelId !== channelId || !channelId) return false;
  if (data.type === 'BB_PAYMENT_READY') return true;
  if (data.type === 'BB_PAYMENT_CHANGE') return isPaymentData(data.payload);
  return false;
}

export function isParentPaymentMessage(
  data: unknown,
  channelId: string,
): data is ParentToPaymentFrameMessage {
  if (!isRecord(data) || data.channelId !== channelId || !channelId) return false;
  if (data.type === 'BB_PAYMENT_SYNC') {
    return (
      isPaymentData(data.data) &&
      isValidationErrors(data.errors) &&
      typeof data.injectA11yViolations === 'boolean'
    );
  }
  if (data.type === 'BB_PAYMENT_META') {
    return isValidationErrors(data.errors) && typeof data.injectA11yViolations === 'boolean';
  }
  return false;
}

export function isThreeDSFrameMessage(
  data: unknown,
  channelId: string,
): data is ThreeDSFrameToParentMessage {
  if (!isRecord(data) || data.channelId !== channelId || !channelId) return false;
  if (data.type === 'BB_3DS_READY') return true;
  if (data.type === 'BB_3DS_RESULT') {
    return data.status === 'approved' || data.status === 'cancelled';
  }
  return false;
}

export function isParentThreeDSMessage(
  data: unknown,
  channelId: string,
): data is ParentToThreeDSFrameMessage {
  if (!isRecord(data) || data.channelId !== channelId || !channelId) return false;
  if (data.type === 'BB_3DS_INIT') {
    return typeof data.maskedCard === 'string' && typeof data.totalFormatted === 'string';
  }
  return false;
}
