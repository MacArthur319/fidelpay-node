export {
  FidelPay,
  FidelPay as default
} from './client.js';

export type {
  FidelPayConfig,
  FidelPayEnvironment,
  RequestOptions
} from './configuration.js';

export type {
  CreatePaymentIntentParams,
  PaymentIntentResponse,
  CreateRefundParams,
  RefundResponse
} from './types/api.js';

export * from './errors/index.js';

export const SDK_NAME = '@fidelpay/node';
export const SDK_VERSION = '0.4.0';


export type {
  FinancialResourceId,
  CreateRefundRequest,
  PaymentIntentDetails,
  RefundDetails,
  PaymentIntentListResponse
} from './types/financial.js';


export {
  webhooks,
  verifySignature,
  constructEvent,
  FidelPayWebhookSignatureError
} from './webhooks/index.js';

export type {
  WebhookPayload,
  WebhookEvent,
  WebhookVerificationOptions,
  VerifiedWebhook
} from './webhooks/index.js';

export type {
  PaymentIntentListParams,
  AutoPagingOptions
} from './types/financial.js';


export type {
  ConfirmPaymentIntentOptions,
  PaymentConfirmationResponse
} from './types/financial.js';
