const fs = require('fs');
module.exports = async () => {
  try { await globalThis.__PG__?.stop(); } catch {}
  try { fs.rmSync(globalThis.__PGDIR__, { recursive: true, force: true }); } catch {}
};
