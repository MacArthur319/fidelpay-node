# Contributing to FidelPay Node.js SDK

Thank you for your interest in contributing to the official
FidelPay Node.js SDK, maintained by Fidel Platforms.

## Requirements

- Node.js 22 or later
- npm
- Git

## Development

Run the following commands in order:

    npm ci --ignore-scripts
    npm run typecheck
    npm run build
    npm test

The SDK must be built before running its unit tests.

## Pull requests

- Create a dedicated branch for each change.
- Keep changes focused and independently reviewable.
- Include tests for new features and bug fixes.
- Preserve backward compatibility where possible.
- Update relevant documentation.
- Ensure all required CI checks pass.

## Financial operation safeguards

Preserve authentication, idempotency, request validation,
environment separation and mutation uncertainty handling.

Do not introduce automatic financial mutation retries
without an explicitly reviewed safety contract.

Never use production credentials or real financial
transactions in automated tests.

## Security

Report vulnerabilities privately according to SECURITY.md.

Never commit credentials, signing secrets, customer data,
private API contracts or operational information.

## Releases

Official SDK releases are managed by Fidel Platforms.

Contributors must not publish the package independently.

## License

Contributions are provided under the repository MIT license.
