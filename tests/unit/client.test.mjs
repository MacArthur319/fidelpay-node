import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import FidelPay, {
  FidelPayAuthenticationError,
  FidelPayPermissionError,
  FidelPayValidationError,
  FidelPayConflictError,
  FidelPayRateLimitError,
  FidelPayConnectionError,
  FidelPayTimeoutError,
  FidelPayResponseError
} from '../../dist/esm/index.js';

const TEST_KEY = 'sk_test_sdk_fixture';
const LIVE_KEY = 'sk_live_sdk_fixture';

function jsonResponse(body, status = 200) {

  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'sdk-test-request'
      }
    }
  );
}

function makeClient(fetch) {

  return new FidelPay({
    apiKey: TEST_KEY,
    fetch
  });
}

test('TEST key initialization', () => {

  const client = new FidelPay({
    apiKey: TEST_KEY
  });

  assert.equal(client.environment, 'TEST');
});

test('invalid and publishable keys rejected', () => {

  for (const key of [
    '',
    'invalid',
    'sk_test_',
    'sk_test_bad key',
    'pk_test_fixture',
    'pk_live_fixture'
  ]) {

    assert.throws(
      () => new FidelPay({ apiKey: key }),
      TypeError
    );
  }
});

test('LIVE key requires explicit opt-in', () => {

  assert.throws(
    () => new FidelPay({ apiKey: LIVE_KEY }),
    TypeError
  );

  const client = new FidelPay({
    apiKey: LIVE_KEY,
    allowLive: true
  });

  assert.equal(client.environment, 'LIVE');
});

test('invalid timeout configuration rejected', () => {

  for (const timeoutMs of [
    0, -1, Infinity, 300001
  ]) {

    assert.throws(
      () => new FidelPay({
        apiKey: TEST_KEY,
        timeoutMs
      }),
      TypeError
    );
  }
});

test('payment creation transport contract', async () => {

  let attempts = 0;

  const client = makeClient(
    async (url, request) => {

      attempts++;

      assert.equal(
        url,
        'https://api.fidelpay.net/api/v1/external/payment-intents'
      );

      assert.equal(request.method, 'POST');

      assert.equal(
        request.headers.get('Authorization'),
        `Bearer ${TEST_KEY}`
      );

      assert.equal(
        request.headers.get('Idempotency-Key'),
        'payment-fixture-001'
      );

      assert.equal(request.redirect, 'error');

      assert.deepEqual(
        JSON.parse(request.body),
        { fixture: 'payment-transport-test' }
      );

      return jsonResponse({
        fixtureAccepted: true
      });
    }
  );

  const result = await client.paymentIntents.create(
    { fixture: 'payment-transport-test' },
    { idempotencyKey: 'payment-fixture-001' }
  );

  assert.equal(result.fixtureAccepted, true);
  assert.equal(attempts, 1);
});

test('refund creation transport contract', async () => {

  const client = makeClient(
    async (url, request) => {

      assert.equal(
        url,
        'https://api.fidelpay.net/api/v1/external/refunds'
      );

      assert.equal(request.method, 'POST');

      return jsonResponse({
        fixtureAccepted: true
      });
    }
  );

  const result = await client.refunds.create(
    { fixture: 'refund-transport-test' }
  );

  assert.equal(result.fixtureAccepted, true);
});

test('unsafe idempotency headers rejected', async () => {

  const client = makeClient(async () => {
    assert.fail('Transport must not be invoked');
  });

  await assert.rejects(
    client.paymentIntents.create(
      {},
      { idempotencyKey: 'bad\r\nheader' }
    ),
    TypeError
  );
});

test('invalid request body rejected', async () => {

  const client = makeClient(async () => {
    assert.fail('Transport must not be invoked');
  });

  for (const body of [null, [], 'invalid', 42]) {

    await assert.rejects(
      client.paymentIntents.create(body),
      TypeError
    );
  }
});

const errorCases = [
  [400, FidelPayValidationError],
  [401, FidelPayAuthenticationError],
  [403, FidelPayPermissionError],
  [409, FidelPayConflictError],
  [422, FidelPayValidationError],
  [429, FidelPayRateLimitError]
];

for (const [status, ErrorType] of errorCases) {

  test(`HTTP ${status} error mapping`, async () => {

    const client = makeClient(
      async () => jsonResponse(
        {
          error: 'synthetic failure',
          sensitive: TEST_KEY
        },
        status
      )
    );

    await assert.rejects(
      client.paymentIntents.create({}),
      error => {

        assert.ok(error instanceof ErrorType);
        assert.equal(error.status, status);

        assert.equal(
          error.requestId,
          'sdk-test-request'
        );

        assert.ok(
          !error.message.includes(TEST_KEY)
        );

        return true;
      }
    );
  });
}

test('financial mutation is never automatically retried', async () => {

  let attempts = 0;

  const client = makeClient(async () => {

    attempts++;

    throw new Error(
      'Synthetic network interruption'
    );
  });

  await assert.rejects(
    client.paymentIntents.create({}),
    error => {

      assert.ok(
        error instanceof FidelPayConnectionError
      );

      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );

  assert.equal(attempts, 1);
});

test('server failure marks outcome uncertain', async () => {

  const client = makeClient(
    async () => jsonResponse(
      { error: 'synthetic failure' },
      503
    )
  );

  await assert.rejects(
    client.paymentIntents.create({}),
    error => {

      assert.equal(error.status, 503);
      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );
});

test('request cancelled before submission', async () => {

  const controller = new AbortController();

  controller.abort();

  const client = makeClient(async () => {
    assert.fail('Transport must not be invoked');
  });

  await assert.rejects(
    client.paymentIntents.create(
      {},
      { signal: controller.signal }
    ),
    error => {

      assert.equal(error.outcomeUnknown, false);

      return true;
    }
  );
});

test('request timeout', async () => {

  const client = new FidelPay({

    apiKey: TEST_KEY,
    timeoutMs: 20,

    fetch: async (_url, options) => {

      return await new Promise(
        (resolve, reject) => {

          const timer = setTimeout(
            () => resolve(jsonResponse({})),
            1000
          );

          options.signal.addEventListener(
            'abort',
            () => {

              clearTimeout(timer);
              reject(options.signal.reason);
            },
            { once: true }
          );
        }
      );
    }
  });

  await assert.rejects(
    client.paymentIntents.create({}),
    error => {

      assert.ok(
        error instanceof FidelPayTimeoutError
      );

      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );
});

test('HTML responses rejected', async () => {

  const client = makeClient(
    async () => new Response(
      '<html>Gateway error</html>',
      {
        status: 200,
        headers: {
          'Content-Type': 'text/html'
        }
      }
    )
  );

  await assert.rejects(
    client.paymentIntents.create({}),
    FidelPayResponseError
  );
});

test('malformed JSON rejected', async () => {

  const client = makeClient(
    async () => new Response(
      '{invalid',
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    )
  );

  await assert.rejects(
    client.paymentIntents.create({}),
    FidelPayResponseError
  );
});

test('CommonJS package exports constructor', () => {

  const require = createRequire(import.meta.url);

  const CommonJSFidelPay = require(
    '@fidelpay/node'
  );

  const client = new CommonJSFidelPay({
    apiKey: TEST_KEY
  });

  assert.equal(client.environment, 'TEST');

  assert.equal(
    typeof client.paymentIntents.create,
    'function'
  );

  assert.equal(
    typeof CommonJSFidelPay.FidelPayError,
    'function'
  );
});

test('ESM package self-import', async () => {

  const sdk = await import('@fidelpay/node');

  const client = new sdk.default({
    apiKey: TEST_KEY
  });

  assert.equal(client.environment, 'TEST');

  assert.equal(sdk.SDK_VERSION, '0.4.0');
});
