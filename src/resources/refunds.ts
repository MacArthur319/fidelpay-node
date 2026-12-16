import {
  validateRefund
} from '../core/response-validation.js';

import type {
  HttpClient
} from '../core/http-client.js';

import {
  resourceId
} from '../core/resource-path.js';

import type {
  RequestOptions
} from '../configuration.js';

import type {
  CreateRefundRequest,
  RefundDetails
} from '../types/financial.js';

import type {
  RefundResponse
} from '../types/api.js';

export class RefundsResource {

  readonly #http: HttpClient;

  constructor(http: HttpClient) {
    this.#http = http;
  }

  /**
   * Refund creation is documented in the upstream
   * OpenAPI contract.
   *
   * Public routing and successful financial execution
   * remain subject to authenticated qualification.
   */
  create(
    params: CreateRefundRequest,
    options: RequestOptions = {}
  ): Promise<RefundResponse> {

    return this.#http.request<RefundResponse>(
      'POST',
      '/api/v1/external/refunds',
      params,
      options
    );
  }

  retrieve(
    id: string,
    options: RequestOptions = {}
  ): Promise<RefundDetails> {

    return this.#http.request<unknown>(
      'GET',
      '/api/v1/external/refunds/' +
        resourceId(id),
      undefined,
      options
    ).then(validateRefund);
  }
}
