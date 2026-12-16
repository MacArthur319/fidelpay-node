# Changelog

## 0.4.0 - 2026-12-16

- Add experimental TEST-only payment confirmation.
- Require explicit experimental feature opt-in.
- Require caller-supplied confirmation idempotency keys.
- Enforce backend payment identifier constraints.
- Transmit an empty JSON confirmation body.
- Reject LIVE confirmation locally.
- Preserve financial mutation retry safeguards.
- Qualify authenticated TEST execution in isolated
  integration environments.
- Preserve the restriction on LIVE confirmation.
- Complete public MIT distribution preparation.


## 0.3.0 - Internal development

- Add merchant webhook signature verification.
- Add explicit payment pagination.
- Add bounded asynchronous payment iteration.
- Validate payment list and refund response envelopes.
- Recognize FidelPay-Request-Id response headers.
- Preserve existing SDK security safeguards.
- Defer unqualified financial lifecycle operations.


## 0.2.0 - Internal development

- Add payment intent retrieval.
- Add default payment intent listing.
- Add refund retrieval.
- Add backend-derived refund request fields.
- Add optional API version selection.
- Add method-specific HTTP route validation.
- Distinguish read-only transport failures from
  uncertain financial mutation outcomes.
- Preserve secret-key and LIVE opt-in safeguards.


## 0.1.0 - Internal development

- Initialize the official FidelPay Node.js SDK.
- Import versioned upstream API contracts.
- Establish the TypeScript development workspace.
