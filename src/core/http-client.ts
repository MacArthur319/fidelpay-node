import { randomUUID } from 'node:crypto';

import type {
  ResolvedConfig,
  RequestOptions
} from '../configuration.js';

import {
  FidelPayAuthenticationError,
  FidelPayPermissionError,
  FidelPayValidationError,
  FidelPayConflictError,
  FidelPayRateLimitError,
  FidelPayConnectionError,
  FidelPayTimeoutError,
  FidelPayResponseError,
  FidelPayAPIError
} from '../errors/index.js';

import type {
  FidelPayErrorOptions
} from '../errors/index.js';

const BASE_URL = 'https://api.fidelpay.net';

function allowedOperation(
  method: 'GET' | 'POST',
  path: string
): boolean {

  if (method === 'POST') {

    return (
      path === '/api/v1/external/payment-intents' ||
      path === '/api/v1/external/refunds' ||
      /^\/api\/v1\/external\/payment-intents\/pi_[A-Za-z0-9_-]{1,60}\/confirm$/.test(path)
    );
  }

  if (method !== 'GET') {
    return false;
  }

  if (path === '/api/v1/external/payment-intents') {
    return true;
  }

  return (
    /^\/api\/v1\/external\/payment-intents\/[A-Za-z0-9_-]{1,200}$/.test(path) ||
    /^\/api\/v1\/external\/refunds\/[A-Za-z0-9_-]{1,200}$/.test(path)
  );
}

function safeIdentifier(
  value: string | null
): string | undefined {

  if (
    value &&
    /^[A-Za-z0-9_.:-]{1,200}$/.test(value) &&
    !/(sk|pk)_(test|live)_/.test(value)
  ) {
    return value;
  }

  return undefined;
}

function httpError(
  status: number,
  requestId: string | undefined,
  method: 'GET' | 'POST'
): Error {

  const options: FidelPayErrorOptions = {
    status,
    outcomeUnknown:
      method === 'POST' &&
      (
        status >= 500 ||
        status === 408 ||
        status === 409
      )
  };

  if (requestId !== undefined) {
    options.requestId = requestId;
  }

  switch (status) {

    case 400:
    case 422:
      return new FidelPayValidationError(
        'FidelPay rejected the request.',
        options
      );

    case 401:
      return new FidelPayAuthenticationError(
        'FidelPay authentication failed.',
        options
      );

    case 403:
      return new FidelPayPermissionError(
        'FidelPay denied this operation.',
        options
      );

    case 409:
      return new FidelPayConflictError(
        'FidelPay reported a request conflict.',
        options
      );

    case 429:
      return new FidelPayRateLimitError(
        'FidelPay rate limit exceeded.',
        options
      );

    default:
      return new FidelPayAPIError(
        `FidelPay returned HTTP ${status}.`,
        options
      );
  }
}

export class HttpClient {

  readonly #config: ResolvedConfig;

  constructor(config: ResolvedConfig) {
    this.#config = config;
  }

  async request<T>(
    method: 'GET' | 'POST',
    path: string,
    body: unknown,
    options: RequestOptions = {},
    query?: Readonly<{
      limit?: number;
      offset?: number;
    }>
  ): Promise<T> {

    if (
      !allowedOperation(method, path)
    ) {
      throw new TypeError(
        'Unsupported SDK operation.'
      );
    }

    const confirmation =
      method === 'POST' &&
      /^\/api\/v1\/external\/payment-intents\/pi_[A-Za-z0-9_-]{1,60}\/confirm$/.test(path);

    if (confirmation) {

      if (
        this.#config.environment !== 'TEST' ||
        !this.#config.enableExperimentalConfirmation
      ) {
        throw new TypeError(
          'Experimental confirmation is not enabled.'
        );
      }

      if (
        typeof options.idempotencyKey !== 'string' ||
        !/^[A-Za-z0-9_.:-]{1,128}$/.test(
          options.idempotencyKey
        ) ||
        /[\r\n]/.test(options.idempotencyKey)
      ) {
        throw new TypeError(
          'A valid confirmation idempotency key is required.'
        );
      }

      if (query !== undefined) {
        throw new TypeError(
          'Confirmation does not accept query parameters.'
        );
      }

      if (
        body === null ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Reflect.ownKeys(body).length !== 0
      ) {
        throw new TypeError(
          'Confirmation requires an empty JSON object.'
        );
      }
    }

    const url = new URL(BASE_URL + path);

    if (query !== undefined) {

      if (
        method !== 'GET' ||
        path !== '/api/v1/external/payment-intents'
      ) {
        throw new TypeError(
          'Query parameters are not supported.'
        );
      }

      for (const key of Object.keys(query)) {

        if (key !== 'limit' && key !== 'offset') {
          throw new TypeError(
            'Unsupported pagination parameter.'
          );
        }
      }

      if (query.limit !== undefined) {

        if (
          !Number.isSafeInteger(query.limit) ||
          query.limit < 1 ||
          query.limit > 100
        ) {
          throw new TypeError(
            'Payment list limit must be between 1 and 100.'
          );
        }

        url.searchParams.set(
          'limit',
          String(query.limit)
        );
      }

      if (query.offset !== undefined) {

        if (
          !Number.isSafeInteger(query.offset) ||
          query.offset < 0 ||
          query.offset > 2147483647
        ) {
          throw new TypeError(
            'Invalid payment list offset.'
          );
        }

        url.searchParams.set(
          'offset',
          String(query.offset)
        );
      }
    }

    let encoded: string | undefined;

    if (method === 'POST') {

      if (
        body === null ||
        typeof body !== 'object' ||
        Array.isArray(body)
      ) {
        throw new TypeError(
          'A JSON request object is required.'
        );
      }

      encoded = confirmation
        ? '{}'
        : JSON.stringify(body);

      if (encoded === undefined) {
        throw new TypeError(
          'Request body is not serializable.'
        );
      }

    } else if (body !== undefined) {

      throw new TypeError(
        'GET requests cannot contain a body.'
      );
    }

    const headers = new Headers({
      Authorization:
        `Bearer ${this.#config.apiKey}`,

      Accept: 'application/json',

      'Content-Type': 'application/json',

      'User-Agent': 'fidelpay-node/0.4.0',

      'X-Request-ID': randomUUID()
    });

    if (this.#config.apiVersion !== undefined) {

      headers.set(
        'FidelPay-Version',
        this.#config.apiVersion
      );
    }

    if (
      method === 'GET' &&
      options.idempotencyKey !== undefined
    ) {
      throw new TypeError(
        'Idempotency keys are not used for GET requests.'
      );
    }

    if (method === 'GET') {
      headers.delete('Content-Type');
    }

    if (options.idempotencyKey !== undefined) {

      if (
        typeof options.idempotencyKey !== 'string' ||
        !/^[A-Za-z0-9_.:-]{1,200}$/.test(
          options.idempotencyKey
        )
      ) {
        throw new TypeError(
          'Invalid idempotency key.'
        );
      }

      headers.set(
        'Idempotency-Key',
        options.idempotencyKey
      );
    }

    if (options.signal?.aborted) {
      throw new FidelPayConnectionError(
        'Request cancelled before submission.',
        { outcomeUnknown: false }
      );
    }

    const timeout = AbortSignal.timeout(
      this.#config.timeoutMs
    );

    const signal = options.signal
      ? AbortSignal.any([timeout, options.signal])
      : timeout;

    const request: RequestInit = {
      method,
      headers,
      ...(encoded !== undefined
        ? { body: encoded }
        : {}),
      signal,
      redirect: 'error'
    };

    let response: Response;

    try {

      response = await this.#config.fetch(
        url.toString(),
        request
      );

    } catch {

      if (timeout.aborted) {
        throw new FidelPayTimeoutError(
          'Request timed out; operation outcome may be unknown.',
          { outcomeUnknown: method === 'POST' }
        );
      }

      throw new FidelPayConnectionError(
        'Request failed; operation outcome may be unknown.',
        { outcomeUnknown: method === 'POST' }
      );
    }

    const requestId =
      safeIdentifier(
        response.headers.get('fidelpay-request-id')
      ) ??
      safeIdentifier(
        response.headers.get('x-request-id')
      );

    if (!response.ok) {

      if (response.body) {
        void response.body.cancel().catch(() => {});
      }

      throw httpError(
        response.status,
        requestId,
        method
      );
    }

    const contentType = (
      response.headers.get('content-type') ?? ''
    ).split(';')[0]?.trim().toLowerCase();

    if (
      contentType !== 'application/json' &&
      !contentType?.endsWith('+json')
    ) {

      if (response.body) {
        void response.body.cancel().catch(() => {});
      }

      throw new FidelPayResponseError(
        'Unexpected FidelPay response format.',
        {
          status: response.status,
          outcomeUnknown: method === 'POST'
        }
      );
    }

    try {

      const result: unknown = await response.json();

      return result as T;

    } catch {

      if (timeout.aborted) {
        throw new FidelPayTimeoutError(
          'Response timed out; operation outcome may be unknown.',
          { outcomeUnknown: method === 'POST' }
        );
      }

      throw new FidelPayResponseError(
        'Unreadable FidelPay JSON response.',
        {
          status: response.status,
          outcomeUnknown: method === 'POST'
        }
      );
    }
  }
}
