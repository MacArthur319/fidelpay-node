import test from 'node:test';
import assert from 'node:assert/strict';

import FidelPay, {
  FidelPayResponseError
} from '../../dist/esm/index.js';

function response(body, status = 200) {

  return new Response(
    JSON.stringify(body),
    {
      status,
      headers: {
        'Content-Type': 'application/json'
      }
    }
  );
}

function client(fetch) {

  return new FidelPay({
    apiKey: 'sk_test_sdk_fixture',
    fetch
  });
}

function page(
  limit,
  offset,
  data,
  hasMore
) {

  return {
    object: 'list',
    data,
    has_more: hasMore,
    limit,
    offset
  };
}

test('explicit pagination parameters forwarded', async () => {

  const sdk = client(async (url, request) => {

    assert.equal(
      url,
      'https://api.fidelpay.net/api/v1/external/payment-intents?limit=10&offset=20'
    );

    assert.equal(request.method, 'GET');

    return response(
      page(10, 20, [], false)
    );
  });

  const result = await sdk.paymentIntents.list({
    limit: 10,
    offset: 20
  });

  assert.equal(result.offset, 20);
});

test('invalid page limits rejected', async () => {

  let calls = 0;

  const sdk = client(async () => {

    calls++;
    return response({});
  });

  for (const limit of [
    0, -1, 101, 1.5, Infinity
  ]) {

    await assert.rejects(
      sdk.paymentIntents.list({ limit }),
      TypeError
    );
  }

  assert.equal(calls, 0);
});

test('invalid page offsets rejected', async () => {

  const sdk = client(async () => {
    assert.fail('Transport must not be called');
  });

  for (const offset of [
    -1, 1.5, 2147483648
  ]) {

    await assert.rejects(
      sdk.paymentIntents.list({ offset }),
      TypeError
    );
  }
});

test('unexpected list response rejected', async () => {

  const sdk = client(async () =>
    response({ unexpected: true })
  );

  await assert.rejects(
    sdk.paymentIntents.list(),
    FidelPayResponseError
  );
});

test('bounded iterator follows multiple pages', async () => {

  let requests = 0;

  const sdk = client(async url => {

    requests++;

    const offset = Number(
      new URL(url).searchParams.get('offset')
    );

    if (offset === 0) {

      return response(
        page(
          2,
          0,
          [
            { id: 'pi_1' },
            { id: 'pi_2' }
          ],
          true
        )
      );
    }

    return response(
      page(
        2,
        2,
        [{ id: 'pi_3' }],
        false
      )
    );
  });

  const ids = [];

  for await (
    const payment of
    sdk.paymentIntents.autoPagingIterator({
      limit: 2
    })
  ) {

    ids.push(payment.id);
  }

  assert.deepEqual(
    ids,
    ['pi_1', 'pi_2', 'pi_3']
  );

  assert.equal(requests, 2);
});

test('iterator rejects non-progressing page', async () => {

  const sdk = client(async () =>
    response(page(2, 0, [], true))
  );

  await assert.rejects(
    async () => {

      for await (
        const _item of
        sdk.paymentIntents.autoPagingIterator({
          limit: 2
        })
      ) {}
    },
    FidelPayResponseError
  );
});

test('iterator enforces request budget', async () => {

  let calls = 0;

  const sdk = client(async url => {

    calls++;

    const offset = Number(
      new URL(url).searchParams.get('offset')
    );

    return response(
      page(
        1,
        offset,
        [{ id: 'pi_' + offset }],
        true
      )
    );
  });

  await assert.rejects(
    async () => {

      for await (
        const _item of
        sdk.paymentIntents.autoPagingIterator(
          { limit: 1 },
          {},
          { maxPages: 2 }
        )
      ) {}
    },
    FidelPayResponseError
  );

  assert.equal(calls, 2);
});

test('refund response validation rejects invalid envelope', async () => {

  const sdk = client(async () =>
    response({ id: 're_fixture' })
  );

  await assert.rejects(
    sdk.refunds.retrieve('re_fixture'),
    FidelPayResponseError
  );
});

test('FidelPay-specific response request ID recognized', async () => {

  const sdk = client(async () =>
    new Response(
      '{}',
      {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'FidelPay-Request-Id': 'fp_fixture_request'
        }
      }
    )
  );

  await assert.rejects(
    sdk.paymentIntents.list(),
    error => {

      assert.equal(
        error.requestId,
        'fp_fixture_request'
      );

      return true;
    }
  );
});
