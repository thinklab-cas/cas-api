const fs = require('fs');
const cmd = process.argv[2];
if (cmd === 'clean') fs.rmSync('dist', { recursive: true, force: true });
else if (cmd === 'mark-cjs') fs.writeFileSync('dist/cjs/package.json', '{"type":"commonjs"}\n');
