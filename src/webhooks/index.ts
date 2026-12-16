import {
  createHmac,
  timingSafeEqual
} from 'node:crypto';

import { TextDecoder } from 'node:util';

import {
  FidelPayError
} from '../errors/index.js';

export type WebhookPayload =
  string | Uint8Array;

export interface WebhookVerificationOptions {
  toleranceSeconds?: number;
  timestampHeader?: string;
  maxPayloadBytes?: number;
}

export interface VerifiedWebhook {
  readonly timestamp: number;
  readonly signatureVersion: 'v1';
}

export type WebhookEvent =
  Readonly<Record<string, unknown>>;

export class FidelPayWebhookSignatureError
  extends FidelPayError {}

function invalid(): never {

  throw new FidelPayWebhookSignatureError(
    'FidelPay webhook signature verification failed.'
  );
}

function validateOptions(
  options: WebhookVerificationOptions
) {

  const toleranceSeconds =
    options.toleranceSeconds ?? 300;

  const maxPayloadBytes =
    options.maxPayloadBytes ?? 1048576;

  if (
    !Number.isSafeInteger(toleranceSeconds) ||
    toleranceSeconds < 1 ||
    toleranceSeconds > 3600
  ) {
    throw new TypeError(
      'Invalid webhook timestamp tolerance.'
    );
  }

  if (
    !Number.isSafeInteger(maxPayloadBytes) ||
    maxPayloadBytes < 1 ||
    maxPayloadBytes > 16777216
  ) {
    throw new TypeError(
      'Invalid webhook payload size limit.'
    );
  }

  return {
    toleranceSeconds,
    maxPayloadBytes
  };
}

function payloadBytes(
  payload: WebhookPayload,
  maximum: number
): Buffer {

  if (
    typeof payload !== 'string' &&
    !(payload instanceof Uint8Array)
  ) {
    throw new TypeError(
      'Webhook verification requires a raw request body.'
    );
  }

  const size = typeof payload === 'string'
    ? Buffer.byteLength(payload, 'utf8')
    : payload.byteLength;

  if (size === 0 || size > maximum) {
    invalid();
  }

  return typeof payload === 'string'
    ? Buffer.from(payload, 'utf8')
    : Buffer.from(payload);
}

export function verifySignature(
  payload: WebhookPayload,
  signatureHeader: string,
  signingSecret: string,
  options: WebhookVerificationOptions = {}
): VerifiedWebhook {

  const {
    toleranceSeconds,
    maxPayloadBytes
  } = validateOptions(options);

  if (
    typeof signingSecret !== 'string' ||
    signingSecret.trim().length === 0
  ) {
    throw new TypeError(
      'A webhook signing secret is required.'
    );
  }

  if (
    typeof signatureHeader !== 'string' ||
    signatureHeader.length > 256
  ) {
    invalid();
  }

  const match =
    /^t=([1-9][0-9]{0,12}),v1=([a-f0-9]{64})$/
      .exec(signatureHeader);

  if (!match || match[0] !== signatureHeader) {
    invalid();
  }

  const timestampText = match[1];
  const signatureText = match[2];

  if (
    timestampText === undefined ||
    signatureText === undefined
  ) {
    invalid();
  }

  const timestamp = Number(timestampText);

  if (!Number.isSafeInteger(timestamp)) {
    invalid();
  }

  if (
    options.timestampHeader !== undefined &&
    options.timestampHeader !== timestampText
  ) {
    invalid();
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    Math.abs(now - timestamp) >
    toleranceSeconds
  ) {
    invalid();
  }

  const bytes = payloadBytes(
    payload,
    maxPayloadBytes
  );

  const expected = createHmac(
    'sha256',
    Buffer.from(signingSecret, 'utf8')
  )
    .update(timestampText, 'utf8')
    .update('.', 'utf8')
    .update(bytes)
    .digest();

  const supplied = Buffer.from(
    signatureText,
    'hex'
  );

  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    invalid();
  }

  return Object.freeze({
    timestamp,
    signatureVersion: 'v1'
  });
}

export function constructEvent(
  payload: WebhookPayload,
  signatureHeader: string,
  signingSecret: string,
  options: WebhookVerificationOptions = {}
): WebhookEvent {

  const { maxPayloadBytes } =
    validateOptions(options);

  const bytes = payloadBytes(
    payload,
    maxPayloadBytes
  );

  verifySignature(
    bytes,
    signatureHeader,
    signingSecret,
    options
  );

  let parsed: unknown;

  try {

    parsed = JSON.parse(
      new TextDecoder(
        'utf-8',
        { fatal: true }
      ).decode(bytes)
    );

  } catch {
    invalid();
  }

  if (
    parsed === null ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed)
  ) {
    invalid();
  }

  return Object.freeze(
    parsed as Record<string, unknown>
  );
}

export const webhooks = Object.freeze({
  verifySignature,
  constructEvent
});
