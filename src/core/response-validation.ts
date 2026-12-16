import {
  FidelPayResponseError
} from '../errors/index.js';

import type {
  PaymentIntentDetails,
  PaymentIntentListResponse,
  RefundDetails
} from '../types/financial.js';

function fail(): never {

  throw new FidelPayResponseError(
    'FidelPay returned an unexpected resource response.',
    { outcomeUnknown: false }
  );
}

function object(
  value: unknown
): Record<string, unknown> {

  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    fail();
  }

  return value as Record<string, unknown>;
}

export function validatePayment(
  value: unknown
): PaymentIntentDetails {

  return object(value);
}

export function validatePaymentPage(
  value: unknown
): PaymentIntentListResponse {

  const body = object(value);

  if (
    body.object !== 'list' ||
    !Array.isArray(body.data) ||
    typeof body.has_more !== 'boolean' ||
    typeof body.limit !== 'number' ||
    !Number.isSafeInteger(body.limit) ||
    body.limit < 1 ||
    body.limit > 100 ||
    typeof body.offset !== 'number' ||
    !Number.isSafeInteger(body.offset) ||
    body.offset < 0 ||
    body.offset > 2147483647 ||
    body.data.length > body.limit
  ) {
    fail();
  }

  for (const item of body.data) {
    validatePayment(item);
  }

  return body as unknown as
    PaymentIntentListResponse;
}

export function validateRefund(
  value: unknown
): RefundDetails {

  const body = object(value);

  if (
    body.object !== 'refund' ||
    typeof body.id !== 'string' ||
    typeof body.payment_id !== 'string' ||
    typeof body.amount !== 'number' ||
    !Number.isFinite(body.amount) ||
    typeof body.currency !== 'string' ||
    typeof body.status !== 'string' ||
    (
      body.reason !== null &&
      typeof body.reason !== 'string'
    ) ||
    (
      body.provider_reference !== null &&
      typeof body.provider_reference !== 'string'
    ) ||
    !Object.hasOwn(body, 'created_at') ||
    !Object.hasOwn(body, 'updated_at')
  ) {
    fail();
  }

  return body as unknown as RefundDetails;
}
