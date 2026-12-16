import test from 'node:test';
import assert from 'node:assert/strict';

import FidelPay, {
  FidelPayConnectionError,
  FidelPayAPIError
} from '../../dist/esm/index.js';

const KEY = 'sk_test_sdk_fixture';

function response(body, status = 200) {

  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'sdk-financial-fixture'
      }
    }
  );
}

test('payment intent retrieval', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async (url, request) => {

      assert.equal(
        url,
        'https://api.fidelpay.net/api/v1/external/payment-intents/pi_fixture_001'
      );

      assert.equal(request.method, 'GET');
      assert.equal(request.body, undefined);

      assert.equal(
        request.headers.get('Authorization'),
        `Bearer ${KEY}`
      );

      assert.equal(
        request.headers.has('Content-Type'),
        false
      );

      return response({
        id: 'pi_fixture_001'
      });
    }
  });

  const result =
    await client.paymentIntents.retrieve(
      'pi_fixture_001'
    );

  assert.equal(
    result.id,
    'pi_fixture_001'
  );
});

test('payment intent default listing', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async (url, request) => {

      assert.equal(
        url,
        'https://api.fidelpay.net/api/v1/external/payment-intents'
      );

      assert.equal(request.method, 'GET');
      assert.equal(request.body, undefined);

      // Synthetic envelope; not an assertion
      // about FidelPay's actual response shape.

      return response({
        object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0
      });
    }
  });

  assert.deepEqual(
    await client.paymentIntents.list(),
    { object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0 }
  );
});

test('refund retrieval', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async (url, request) => {

      assert.equal(
        url,
        'https://api.fidelpay.net/api/v1/external/refunds/re_fixture_001'
      );

      assert.equal(request.method, 'GET');
      assert.equal(request.body, undefined);

      return response({
        id: 're_fixture_001',
        object: 'refund',
        payment_id: 'pi_fixture_001',
        amount: 100,
        currency: 'UGX',
        status: 'SUCCEEDED',
        reason: null,
        provider_reference: null,
        created_at: '2026-12-16T00:00:00Z',
        updated_at: '2026-12-16T00:00:00Z'
      });
    }
  });

  const result = await client.refunds.retrieve(
    're_fixture_001'
  );

  assert.equal(result.id, 're_fixture_001');
});

test('refund request uses backend paymentId field', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async (_url, request) => {

      assert.deepEqual(
        JSON.parse(request.body),
        {
          paymentId: 'pi_fixture_001',
          amount: 100,
          currency: 'UGX',
          reason: 'fixture'
        }
      );

      return response({
        fixtureAccepted: true
      });
    }
  });

  const result = await client.refunds.create({
    paymentId: 'pi_fixture_001',
    amount: 100,
    currency: 'UGX',
    reason: 'fixture'
  });

  assert.equal(result.fixtureAccepted, true);
});

test('unsafe financial resource identifiers rejected', async () => {

  let calls = 0;

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async () => {

      calls++;
      return response({
        object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0
      });
    }
  });

  for (const id of [
    '',
    '../refunds',
    'id?other=value',
    'id#fragment',
    'id/confirm',
    'https://example.com',
    '%2f',
    'id with spaces'
  ]) {

    assert.throws(
      () => client.paymentIntents.retrieve(id),
      TypeError
    );

    assert.throws(
      () => client.refunds.retrieve(id),
      TypeError
    );
  }

  assert.equal(calls, 0);
});

test('explicit API version forwarded', async () => {

  const client = new FidelPay({

    apiKey: KEY,
    apiVersion: '2026-09-11',

    fetch: async (_url, request) => {

      assert.equal(
        request.headers.get('FidelPay-Version'),
        '2026-09-11'
      );

      return response({
        object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0
      });
    }
  });

  await client.paymentIntents.list();
});

test('API version omitted by default', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async (_url, request) => {

      assert.equal(
        request.headers.has('FidelPay-Version'),
        false
      );

      return response({
        object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0
      });
    }
  });

  await client.paymentIntents.list();
});

test('unqualified future API version rejected', () => {

  assert.throws(
    () => new FidelPay({
      apiKey: KEY,
      apiVersion: '2027-03-15'
    }),
    TypeError
  );
});

test('GET operation rejects idempotency key', async () => {

  let calls = 0;

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async () => {

      calls++;
      return response({
        object: 'list',
        data: [],
        has_more: false,
        limit: 20,
        offset: 0
      });
    }
  });

  await assert.rejects(
    client.paymentIntents.list({
      idempotencyKey: 'read-fixture'
    }),
    TypeError
  );

  assert.equal(calls, 0);
});

test('read-only connection failure has no mutation uncertainty', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async () => {
      throw new Error('Synthetic interruption');
    }
  });

  await assert.rejects(
    client.paymentIntents.list(),
    error => {

      assert.ok(
        error instanceof FidelPayConnectionError
      );

      assert.equal(
        error.outcomeUnknown,
        false
      );

      return true;
    }
  );
});

test('read-only server error has no mutation uncertainty', async () => {

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async () =>
      response({}, 503)
  });

  await assert.rejects(
    client.refunds.retrieve('re_fixture_001'),
    error => {

      assert.ok(
        error instanceof FidelPayAPIError
      );

      assert.equal(error.status, 503);
      assert.equal(error.outcomeUnknown, false);

      return true;
    }
  );
});

test('GET requests are not automatically retried', async () => {

  let attempts = 0;

  const client = new FidelPay({

    apiKey: KEY,

    fetch: async () => {

      attempts++;

      return response({}, 503);
    }
  });

  await assert.rejects(
    client.paymentIntents.list()
  );

  assert.equal(attempts, 1);
});
