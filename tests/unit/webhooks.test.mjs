import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createHmac
} from 'node:crypto';

import {
  webhooks,
  FidelPayWebhookSignatureError
} from '../../dist/esm/index.js';

const SECRET = 'synthetic-sdk-webhook-secret';

const BODY = '{"id":"evt_fixture","data":{"amount":100}}';

function signature(
  body = BODY,
  timestamp = Math.floor(Date.now() / 1000),
  secret = SECRET
) {

  const digest = createHmac(
    'sha256',
    secret
  )
    .update(String(timestamp) + '.')
    .update(body)
    .digest('hex');

  return `t=${timestamp},v1=${digest}`;
}

test('valid webhook signature accepted', () => {

  const result = webhooks.verifySignature(
    BODY,
    signature(),
    SECRET
  );

  assert.equal(
    result.signatureVersion,
    'v1'
  );
});

test('verified webhook parsed as JSON', () => {

  const event = webhooks.constructEvent(
    BODY,
    signature(),
    SECRET
  );

  assert.equal(event.id, 'evt_fixture');
  assert.ok(Object.isFrozen(event));
});

test('binary raw payload accepted', () => {

  const event = webhooks.constructEvent(
    Buffer.from(BODY, 'utf8'),
    signature(),
    SECRET
  );

  assert.equal(event.id, 'evt_fixture');
});

test('UTF-8 webhook payload accepted', () => {

  const body = '{"description":"Paiement confirmé"}';

  assert.equal(
    webhooks.constructEvent(
      body,
      signature(body),
      SECRET
    ).description,
    'Paiement confirmé'
  );
});

test('tampered payload rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY.replace('100', '900'),
      signature(),
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('incorrect signing secret rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(),
      'incorrect-secret'
    ),
    FidelPayWebhookSignatureError
  );
});

test('expired webhook timestamp rejected', () => {

  const timestamp =
    Math.floor(Date.now() / 1000) - 301;

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(BODY, timestamp),
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('future webhook timestamp rejected', () => {

  const timestamp =
    Math.floor(Date.now() / 1000) + 301;

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(BODY, timestamp),
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('duplicate signature fields rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature() + ',t=12345',
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('malformed signature rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      't=12345,v1=invalid',
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('separate timestamp header checked', () => {

  const timestamp =
    Math.floor(Date.now() / 1000);

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(BODY, timestamp),
      SECRET,
      {
        timestampHeader:
          String(timestamp + 1)
      }
    ),
    FidelPayWebhookSignatureError
  );
});

test('signed malformed JSON rejected', () => {

  const body = '{invalid-json';

  assert.throws(
    () => webhooks.constructEvent(
      body,
      signature(body),
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('signed array is not accepted as event object', () => {

  const body = '[]';

  assert.throws(
    () => webhooks.constructEvent(
      body,
      signature(body),
      SECRET
    ),
    FidelPayWebhookSignatureError
  );
});

test('oversized webhook rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(),
      SECRET,
      { maxPayloadBytes: 8 }
    ),
    FidelPayWebhookSignatureError
  );
});

test('parsed JSON is not a valid raw payload', () => {

  assert.throws(
    () => webhooks.verifySignature(
      JSON.parse(BODY),
      signature(),
      SECRET
    ),
    TypeError
  );
});

test('invalid timestamp tolerance rejected', () => {

  assert.throws(
    () => webhooks.verifySignature(
      BODY,
      signature(),
      SECRET,
      { toleranceSeconds: 0 }
    ),
    TypeError
  );
});
