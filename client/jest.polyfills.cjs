// React Router 7 needs TextEncoder, which jsdom doesn't provide. Kept outside src/ so the
// app's type check (browser types only) doesn't see Node's util module.
const { TextDecoder, TextEncoder } = require('node:util');

Object.assign(globalThis, { TextEncoder, TextDecoder });
