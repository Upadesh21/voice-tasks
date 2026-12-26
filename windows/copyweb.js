// Copies the shared web app (same files as the Android app) into ./web for packaging.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), dst = path.join(__dirname, 'web');
fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log('web copied');
