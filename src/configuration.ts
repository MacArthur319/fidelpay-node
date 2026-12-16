export type FidelPayEnvironment = 'TEST' | 'LIVE';

export interface FidelPayConfig {
  apiKey: string;
  allowLive?: boolean;

  /**
   * Enable experimental TEST payment confirmation.
   *
   * This does not enable LIVE confirmation.
   * Public routing remains subject to qualification.
   */
  enableExperimentalConfirmation?: boolean;

  /**
   * Explicit API version selection.
   * Omit to retain backend/application defaults.
   */
  apiVersion?: '2026-09-11';
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}

export interface RequestOptions {
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export interface ResolvedConfig {
  apiKey: string;
  environment: FidelPayEnvironment;
  enableExperimentalConfirmation: boolean;
  apiVersion: '2026-09-11' | undefined;
  timeoutMs: number;
  fetch: typeof globalThis.fetch;
}

export function resolveConfig(
  config: FidelPayConfig
): ResolvedConfig {

  if (
    !config ||
    typeof config.apiKey !== 'string' ||
    !/^sk_(test|live)_[^\s]+$/.test(config.apiKey)
  ) {
    throw new TypeError(
      'A FidelPay server-side secret API key is required.'
    );
  }

  const environment: FidelPayEnvironment =
    config.apiKey.startsWith('sk_live_')
      ? 'LIVE'
      : 'TEST';

  if (
    environment === 'LIVE' &&
    config.allowLive !== true
  ) {
    throw new TypeError(
      'LIVE API keys require allowLive: true.'
    );
  }

  const timeoutMs = config.timeoutMs ?? 30000;

  if (
    !Number.isSafeInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 300000
  ) {
    throw new TypeError('Invalid request timeout.');
  }

  if (
    config.fetch !== undefined &&
    typeof config.fetch !== 'function'
  ) {
    throw new TypeError('Invalid HTTP transport.');
  }

  if (
    config.apiVersion !== undefined &&
    config.apiVersion !== '2026-09-11'
  ) {
    throw new TypeError(
      'Unsupported FidelPay API version.'
    );
  }

  if (
    config.enableExperimentalConfirmation !== undefined &&
    typeof config.enableExperimentalConfirmation !== 'boolean'
  ) {
    throw new TypeError(
      'Invalid experimental confirmation configuration.'
    );
  }

  if (
    environment === 'LIVE' &&
    config.enableExperimentalConfirmation === true
  ) {
    throw new TypeError(
      'Experimental payment confirmation requires TEST.'
    );
  }

  return {
    apiKey: config.apiKey,
    enableExperimentalConfirmation:
      config.enableExperimentalConfirmation === true,
    apiVersion: config.apiVersion,
    environment,
    timeoutMs,
    fetch: config.fetch ??
      globalThis.fetch.bind(globalThis)
  };
}
