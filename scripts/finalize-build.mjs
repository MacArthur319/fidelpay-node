import {
  mkdirSync,
  writeFileSync
} from 'node:fs';

mkdirSync('dist/cjs', {
  recursive: true
});

writeFileSync(
  'dist/cjs/package.json',
  JSON.stringify({
    type: 'commonjs'
  }, null, 2) + '\n'
);

writeFileSync(
  'dist/cjs/require.cjs',
  `const sdk = require('./index.js');
module.exports = Object.assign(sdk.default, sdk);
`
);

writeFileSync(
  'dist/cjs/require.d.cts',
  `import { FidelPay } from './index.js';
declare const sdk: typeof FidelPay &
  typeof import('./index.js');
export = sdk;
`
);

console.log('DUAL_MODULE_BUILD_FINALIZED=true');
