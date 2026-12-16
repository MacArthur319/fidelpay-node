export interface FidelPayErrorOptions {
  status?: number;
  code?: string;
  requestId?: string;
  outcomeUnknown?: boolean;
}

export class FidelPayError extends Error {

  readonly status: number | undefined;
  readonly code: string | undefined;
  readonly requestId: string | undefined;
  readonly outcomeUnknown: boolean;

  constructor(
    message: string,
    options: FidelPayErrorOptions = {}
  ) {

    super(message);

    this.name = new.target.name;
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.outcomeUnknown =
      options.outcomeUnknown ?? false;
  }
}

export class FidelPayAuthenticationError
  extends FidelPayError {}

export class FidelPayPermissionError
  extends FidelPayError {}

export class FidelPayValidationError
  extends FidelPayError {}

export class FidelPayConflictError
  extends FidelPayError {}

export class FidelPayRateLimitError
  extends FidelPayError {}

export class FidelPayConnectionError
  extends FidelPayError {}

export class FidelPayTimeoutError
  extends FidelPayConnectionError {}

export class FidelPayResponseError
  extends FidelPayError {}

export class FidelPayAPIError
  extends FidelPayError {}
