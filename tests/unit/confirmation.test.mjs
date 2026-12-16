import test from 'node:test';
import assert from 'node:assert/strict';

import FidelPay, {
  FidelPayConnectionError,
  FidelPayPermissionError,
  FidelPayConflictError,
  FidelPayResponseError
} from '../../dist/esm/index.js';

const TEST_KEY = 'sk_test_confirmation_fixture';
const LIVE_KEY = 'sk_live_confirmation_fixture';

const ID = 'pi_confirmation_fixture';
const KEY = 'confirm-fixture-001';

function response(body, status = 200) {

  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'FidelPay-Request-Id':
          'confirmation-request-fixture'
      }
    }
  );
}

function enabled(fetch) {

  return new FidelPay({
    apiKey: TEST_KEY,
    enableExperimentalConfirmation: true,
    fetch
  });
}

test('confirmation sends exact backend request', async () => {

  let calls = 0;

  const sdk = enabled(async (url, request) => {

    calls++;

    assert.equal(
      url,
      'https://api.fidelpay.net/api/v1/external/payment-intents/' +
        ID + '/confirm'
    );

    assert.equal(request.method, 'POST');

    assert.equal(request.body, '{}');

    assert.equal(
      request.headers.get('Authorization'),
      `Bearer ${TEST_KEY}`
    );

    assert.equal(
      request.headers.get('Idempotency-Key'),
      KEY
    );

    assert.equal(
      request.redirect,
      'error'
    );

    return response({
      fixtureAccepted: true
    });
  });

  const result =
    await sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    });

  assert.equal(result.fixtureAccepted, true);
  assert.equal(calls, 1);
});

test('confirmation disabled by default', async () => {

  let calls = 0;

  const sdk = new FidelPay({

    apiKey: TEST_KEY,

    fetch: async () => {

      calls++;
      return response({});
    }
  });

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    TypeError
  );

  assert.equal(calls, 0);
});

test('LIVE confirmation opt-in rejected', () => {

  assert.throws(
    () => new FidelPay({

      apiKey: LIVE_KEY,
      allowLive: true,
      enableExperimentalConfirmation: true
    }),
    TypeError
  );
});

test('LIVE client cannot confirm payments', async () => {

  let calls = 0;

  const sdk = new FidelPay({

    apiKey: LIVE_KEY,
    allowLive: true,

    fetch: async () => {

      calls++;
      return response({});
    }
  });

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    TypeError
  );

  assert.equal(calls, 0);
});

test('invalid experimental setting rejected', () => {

  assert.throws(
    () => new FidelPay({
      apiKey: TEST_KEY,
      enableExperimentalConfirmation: 'true'
    }),
    TypeError
  );
});

test('confirmation requires options', () => {

  const sdk = enabled(async () => {
    assert.fail('Unexpected transport invocation');
  });

  for (const options of [
    undefined,
    null,
    [],
    'invalid',
    {}
  ]) {

    assert.throws(
      () => sdk.paymentIntents.confirm(
        ID,
        options
      ),
      TypeError
    );
  }
});

test('confirmation rejects unsafe identifiers', () => {

  const sdk = enabled(async () => {
    assert.fail('Unexpected transport invocation');
  });

  for (const id of [
    '',
    're_fixture',
    'pi_',
    'pi_a/b',
    'pi_a?x=1',
    'pi_a#fragment',
    'pi_a\n',
    'pi_' + 'a'.repeat(61)
  ]) {

    assert.throws(
      () => sdk.paymentIntents.confirm(id, {
        idempotencyKey: KEY
      }),
      TypeError
    );
  }
});

test('confirmation accepts identifier length boundary', async () => {

  const id = 'pi_' + 'a'.repeat(60);

  const sdk = enabled(async url => {

    assert.ok(
      url.endsWith(id + '/confirm')
    );

    return response({});
  });

  await sdk.paymentIntents.confirm(id, {
    idempotencyKey: KEY
  });
});

test('confirmation rejects invalid idempotency keys', () => {

  const sdk = enabled(async () => {
    assert.fail('Unexpected transport invocation');
  });

  for (const idempotencyKey of [
    '',
    null,
    123,
    'bad key',
    'bad\r\nkey',
    'key\n',
    'a'.repeat(129)
  ]) {

    assert.throws(
      () => sdk.paymentIntents.confirm(ID, {
        idempotencyKey
      }),
      TypeError
    );
  }
});

test('confirmation accepts 128 character idempotency key', async () => {

  const key = 'a'.repeat(128);

  const sdk = enabled(async (_url, request) => {

    assert.equal(
      request.headers.get('Idempotency-Key'),
      key
    );

    return response({});
  });

  await sdk.paymentIntents.confirm(ID, {
    idempotencyKey: key
  });
});

test('confirmation rejects additional payment fields', () => {

  const sdk = enabled(async () => {
    assert.fail('Unexpected transport invocation');
  });

  for (const additional of [
    { amount: 100 },
    { provider: 'fixture' },
    { body: {} },
    { metadata: {} },
    { paymentMethod: 'fixture' },
    { query: { test: true } }
  ]) {

    assert.throws(
      () => sdk.paymentIntents.confirm(ID, {

        idempotencyKey: KEY,
        ...additional
      }),
      TypeError
    );
  }
});

test('confirmation cancellation before submission', async () => {

  let calls = 0;

  const controller = new AbortController();

  controller.abort();

  const sdk = enabled(async () => {

    calls++;
    return response({});
  });

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY,
      signal: controller.signal
    }),
    error => {

      assert.ok(
        error instanceof FidelPayConnectionError
      );

      assert.equal(error.outcomeUnknown, false);

      return true;
    }
  );

  assert.equal(calls, 0);
});

test('confirmation is not retried after interruption', async () => {

  let calls = 0;

  const sdk = enabled(async () => {

    calls++;

    throw new Error(
      'Synthetic network interruption'
    );
  });

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    error => {

      assert.ok(
        error instanceof FidelPayConnectionError
      );

      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );

  assert.equal(calls, 1);
});

test('confirmation permission failure preserved', async () => {

  const sdk = enabled(async () =>
    response({}, 403)
  );

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    error => {

      assert.ok(
        error instanceof FidelPayPermissionError
      );

      assert.equal(error.status, 403);

      assert.equal(
        error.requestId,
        'confirmation-request-fixture'
      );

      return true;
    }
  );
});

test('confirmation conflict preserves uncertainty', async () => {

  const sdk = enabled(async () =>
    response({}, 409)
  );

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    error => {

      assert.ok(
        error instanceof FidelPayConflictError
      );

      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );
});

test('confirmation server failure preserves uncertainty', async () => {

  const sdk = enabled(async () =>
    response({}, 503)
  );

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    error => {

      assert.equal(error.status, 503);
      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );
});

test('confirmation rejects unexpected HTML response', async () => {

  const sdk = enabled(async () =>

    new Response(
      '<html>Unexpected gateway response</html>',
      {
        status: 200,
        headers: {
          'Content-Type': 'text/html'
        }
      }
    )
  );

  await assert.rejects(
    sdk.paymentIntents.confirm(ID, {
      idempotencyKey: KEY
    }),
    error => {

      assert.ok(
        error instanceof FidelPayResponseError
      );

      assert.equal(error.outcomeUnknown, true);

      return true;
    }
  );
});

test('caller-controlled confirmation replay retains same key', async () => {

  const keys = [];

  const sdk = enabled(async (_url, request) => {

    keys.push(
      request.headers.get('Idempotency-Key')
    );

    return response({
      synthetic: true
    });
  });

  await sdk.paymentIntents.confirm(ID, {
    idempotencyKey: KEY
  });

  await sdk.paymentIntents.confirm(ID, {
    idempotencyKey: KEY
  });

  assert.deepEqual(keys, [KEY, KEY]);
});
