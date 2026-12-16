import {
  webhooks
} from './webhooks/index.js';

import {
  resolveConfig
} from './configuration.js';

import type {
  FidelPayConfig,
  FidelPayEnvironment
} from './configuration.js';

import {
  HttpClient
} from './core/http-client.js';

import {
  PaymentIntentsResource
} from './resources/payment-intents.js';

import {
  RefundsResource
} from './resources/refunds.js';

export class FidelPay {

  readonly environment: FidelPayEnvironment;
  readonly paymentIntents: PaymentIntentsResource;
  readonly refunds: RefundsResource;
  readonly webhooks = webhooks;

  constructor(config: FidelPayConfig) {

    const resolved = resolveConfig(config);
    const http = new HttpClient(resolved);

    this.environment = resolved.environment;

    this.paymentIntents =
      new PaymentIntentsResource(http);

    this.refunds =
      new RefundsResource(http);
  }
}
