import type {
  paths
} from '../generated/api-2026-09-11.js';

type JsonRequest<T> =
  T extends {
    requestBody?: infer B
  }
    ? NonNullable<B> extends {
        content: {
          'application/json': infer R
        }
      }
      ? R
      : unknown
    : unknown;

type JsonSuccess<T> =
  T extends {
    responses: {
      200: infer R
    }
  }
    ? R extends {
        content: {
          'application/json': infer B
        }
      }
      ? B
      : unknown
    : unknown;

type PaymentIntentOperation =
  paths[
    '/api/v1/external/payment-intents'
  ]['post'];

type RefundOperation =
  paths[
    '/api/v1/external/refunds'
  ]['post'];

export type CreatePaymentIntentParams =
  JsonRequest<PaymentIntentOperation>;

export type PaymentIntentResponse =
  JsonSuccess<PaymentIntentOperation>;

export type CreateRefundParams =
  JsonRequest<RefundOperation>;

export type RefundResponse =
  JsonSuccess<RefundOperation>;
