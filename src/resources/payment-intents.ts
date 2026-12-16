import type {
  HttpClient
} from '../core/http-client.js';

import {
  resourceId
} from '../core/resource-path.js';

import {
  validatePayment,
  validatePaymentPage
} from '../core/response-validation.js';

import {
  FidelPayResponseError
} from '../errors/index.js';

import type {
  RequestOptions
} from '../configuration.js';

import type {
  CreatePaymentIntentParams,
  PaymentIntentResponse
} from '../types/api.js';

import type {
  PaymentIntentDetails,
  PaymentIntentListResponse,
  PaymentIntentListParams,
  AutoPagingOptions,
  ConfirmPaymentIntentOptions,
  PaymentConfirmationResponse
} from '../types/financial.js';

export class PaymentIntentsResource {

  readonly #http: HttpClient;

  constructor(http: HttpClient) {
    this.#http = http;
  }

  create(
    params: CreatePaymentIntentParams,
    options: RequestOptions = {}
  ): Promise<PaymentIntentResponse> {

    return this.#http.request<PaymentIntentResponse>(
      'POST',
      '/api/v1/external/payment-intents',
      params,
      options
    );
  }

  /**
   * Experimental TEST-only confirmation.
   *
   * Public gateway and authenticated financial
   * execution have not yet been qualified.
   *
   * Requires a caller-supplied idempotency key.
   * Never automatically retries a confirmation.
   *
   * No additional payment body fields are accepted.
   *
   * @experimental
   */
  confirm(
    id: string,
    options: ConfirmPaymentIntentOptions
  ): Promise<PaymentConfirmationResponse> {

    if (
      typeof id !== 'string' ||
      !/^pi_[A-Za-z0-9_-]{1,60}$/.test(id) ||
      /[\r\n]/.test(id)
    ) {
      throw new TypeError(
        'Invalid payment confirmation identifier.'
      );
    }

    if (
      options === null ||
      typeof options !== 'object' ||
      Array.isArray(options)
    ) {
      throw new TypeError(
        'Confirmation options are required.'
      );
    }

    for (const key of Reflect.ownKeys(options)) {

      if (
        key !== 'idempotencyKey' &&
        key !== 'signal'
      ) {
        throw new TypeError(
          'Unsupported payment confirmation option.'
        );
      }
    }

    const idempotencyKey = options.idempotencyKey;

    if (
      typeof idempotencyKey !== 'string' ||
      !/^[A-Za-z0-9_.:-]{1,128}$/.test(
        idempotencyKey
      ) ||
      /[\r\n]/.test(idempotencyKey)
    ) {
      throw new TypeError(
        'A valid confirmation idempotency key is required.'
      );
    }

    const requestOptions: RequestOptions = {
      idempotencyKey
    };

    if (options.signal !== undefined) {
      requestOptions.signal = options.signal;
    }

    return this.#http.request<unknown>(
      'POST',
      '/api/v1/external/payment-intents/' +
        id + '/confirm',
      {},
      requestOptions
    );
  }

  retrieve(
    id: string,
    options: RequestOptions = {}
  ): Promise<PaymentIntentDetails> {

    const path =
      '/api/v1/external/payment-intents/' +
      resourceId(id);

    return this.#http.request<unknown>(
      'GET',
      path,
      undefined,
      options
    ).then(validatePayment);
  }

  list(
    options?: RequestOptions
  ): Promise<PaymentIntentListResponse>;

  list(
    params: PaymentIntentListParams,
    options?: RequestOptions
  ): Promise<PaymentIntentListResponse>;

  async list(
    first: PaymentIntentListParams |
      RequestOptions = {},
    second?: RequestOptions
  ): Promise<PaymentIntentListResponse> {

    const keys = Object.keys(first);

    const pagination =
      second !== undefined ||
      keys.some(
        key => key === 'limit' ||
          key === 'offset'
      );

    const permitted = pagination
      ? ['limit', 'offset']
      : ['signal', 'idempotencyKey'];

    if (
      keys.some(
        key => !permitted.includes(key)
      )
    ) {
      throw new TypeError(
        'Unsupported payment listing option.'
      );
    }

    const params = pagination
      ? first as PaymentIntentListParams
      : {};

    const options = pagination
      ? second ?? {}
      : first as RequestOptions;

    const result =
      await this.#http.request<unknown>(
        'GET',
        '/api/v1/external/payment-intents',
        undefined,
        options,
        params
      );

    const page = validatePaymentPage(result);

    if (
      (
        params.limit !== undefined &&
        page.limit !== params.limit
      ) ||
      (
        params.offset !== undefined &&
        page.offset !== params.offset
      )
    ) {
      throw new FidelPayResponseError(
        'Unexpected payment pagination coordinates.',
        { outcomeUnknown: false }
      );
    }

    return page;
  }

  async *autoPagingIterator(
    params: PaymentIntentListParams = {},
    options: RequestOptions = {},
    paging: AutoPagingOptions = {}
  ): AsyncGenerator<PaymentIntentDetails> {

    const maxPages = paging.maxPages ?? 100;

    if (
      !Number.isSafeInteger(maxPages) ||
      maxPages < 1 ||
      maxPages > 1000
    ) {
      throw new TypeError(
        'Invalid maximum page count.'
      );
    }

    let offset = params.offset ?? 0;
    const limit = params.limit ?? 100;

    for (
      let page = 0;
      page < maxPages;
      page++
    ) {

      const result = await this.list(
        { limit, offset },
        options
      );

      if (
        result.has_more &&
        result.data.length === 0
      ) {
        throw new FidelPayResponseError(
          'Payment pagination cannot make progress.',
          { outcomeUnknown: false }
        );
      }

      for (const item of result.data) {
        yield item;
      }

      if (!result.has_more) {
        return;
      }

      offset += result.data.length;
    }

    throw new FidelPayResponseError(
      'Payment pagination page limit reached.',
      { outcomeUnknown: false }
    );
  }
}
