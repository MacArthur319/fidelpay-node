export type FinancialResourceId = string;

export interface CreateRefundRequest {
  paymentId: FinancialResourceId;
  amount: number;
  currency?: string;
  reason?: string;
}

export interface PaymentIntentListParams {
  limit?: number;
  offset?: number;
}

export interface AutoPagingOptions {
  maxPages?: number;
}

export type PaymentIntentDetails =
  Readonly<Record<string, unknown>>;

export interface RefundDetails {
  readonly id: string;
  readonly object: 'refund';
  readonly payment_id: string;
  readonly amount: number;
  readonly currency: string;
  readonly status: string;
  readonly reason: string | null;
  readonly provider_reference: string | null;
  readonly created_at: unknown;
  readonly updated_at: unknown;
}

export interface PaymentIntentListResponse {
  readonly object: 'list';
  readonly data: readonly PaymentIntentDetails[];
  readonly has_more: boolean;
  readonly limit: number;
  readonly offset: number;
}


/**
 * Confirmation accepts no payment body parameters.
 * A caller-supplied idempotency key is mandatory.
 */
export interface ConfirmPaymentIntentOptions {
  idempotencyKey: string;
  signal?: AbortSignal;
}

/**
 * Confirmation response schemas are not yet fully
 * qualified against authenticated backend execution.
 */
export type PaymentConfirmationResponse =
  unknown;
