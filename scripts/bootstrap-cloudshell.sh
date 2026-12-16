#!/usr/bin/env bash

set -Eeuo pipefail
umask 077

SDK="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$SDK"

if [ -x node_modules/.bin/tsc ] \
    && [ -x node_modules/.bin/openapi-typescript ]; then

    echo "SDK_TOOLCHAIN_ALREADY_AVAILABLE=true"
    exit 0

fi

if [ -L node_modules ]; then

    unlink node_modules

elif [ -e node_modules ]; then

    echo "Existing node_modules is not a symlink."
    echo "Inspect it before rebuilding."
    exit 2

fi

TOOLS="$(mktemp -d /tmp/fidelpay-sdk-tools.XXXXXXXX)"

AVAILABLE="$(df -Pk "$TOOLS" | awk 'NR==2 {print $4}')"

test "$AVAILABLE" -ge 307200

cp package.json package-lock.json "$TOOLS/"

npm --prefix "$TOOLS" ci \
    --cache "$TOOLS/npm-cache" \
    --ignore-scripts \
    --no-audit \
    --no-fund

ln -s "$TOOLS/node_modules" "$SDK/node_modules"

echo "SDK_TOOLCHAIN_RESTORED=true"
echo "TEMPORARY_TOOLCHAIN=$TOOLS"
