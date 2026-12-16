# FidelPay Node.js SDK v0.4.0

Published by Fidel Platforms.

## Requirements

- Node.js 22 or later.
- Server-side JavaScript or TypeScript.
- A FidelPay secret API key.

## Installation

    npm install @fidelpay/node

## SDK capabilities

- Payment intent resources.
- Refund request resource.
- Webhook signature verification.
- Typed financial responses and API errors.
- ESM and CommonJS support.
- Experimental TEST-mode payment confirmation.

## Security

Keep secret API keys exclusively on trusted servers.

Publishable credentials are not accepted by this server-side SDK.
LIVE credentials require explicit opt-in. Experimental confirmation
requires explicit enablement and an idempotency key.

Webhook administration is subject to route-specific authentication
and authorization requirements.

Verify webhook signatures using the original request body.
Process duplicate events idempotently.

SDK method availability does not establish that a particular live
payment provider is available or that live fund movement is qualified.

See SECURITY.md for vulnerability reporting information.

## License

MIT. Copyright (c) 2026 Fidel Platforms.

The MIT license applies to this SDK, not to the proprietary FidelPay
service or backend infrastructure.
