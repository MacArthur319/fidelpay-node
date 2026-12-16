# FidelPay Node.js SDK

The official server-side JavaScript and TypeScript SDK
for integrating applications with FidelPay.

Developed and maintained by Fidel Platforms.

## Installation

    npm install @fidelpay/node

## Requirements

- Node.js 22 or later.
- JavaScript or TypeScript.
- A FidelPay secret API credential.

## Getting started

    import FidelPay from '@fidelpay/node';

    const fidelpay = new FidelPay({
        apiKey: process.env.FIDELPAY_SECRET_KEY
    });

The SDK supports ES modules and CommonJS and includes
TypeScript declarations with no runtime dependencies.

## Capabilities

- Payment intent creation, retrieval and listing.
- Payment pagination and asynchronous iteration.
- Refund request and retrieval resources.
- Webhook signature verification.
- Versioned API contracts.
- Typed errors and financial response models.
- Experimental TEST-mode payment confirmation.

## Experimental payment confirmation

Payment confirmation requires explicit experimental
enablement, a TEST secret API key and a caller-supplied
idempotency key.

LIVE payment confirmation is intentionally disabled.

Authenticated confirmation and webhook delivery have been
qualified in isolated integration environments. This does
not certify live provider availability or production
merchant fund movement.

## Security

Keep secret credentials exclusively on trusted servers.
Never include them in browser applications or public
frontend bundles.

Verify webhook signatures against the original request
body and process duplicate events idempotently.

See SECURITY.md for security reporting guidance.

## Resources

Website: https://www.fidelpay.net

See RELEASE-NOTES.md for additional usage boundaries.

## License

MIT

Copyright (c) 2026 Fidel Platforms.
