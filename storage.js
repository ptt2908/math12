// Data storage: local files (default) or a Turso database (when running online).
// Turso is used when both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are set.

const fs = require('fs');
const path = require('path');

const MIME_BY_EXT = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };

function fileStore(dataDir) {
  const dbFile = path.join(dataDir, 'db.json');
  const uploadDir = path.join(dataDir, 'uploads');
  return {
    kind: 'file',
    describe: `local files (${dataDir})`,
    async init() { fs.mkdirSync(uploadDir, { recursive: true }); },
    async loadDb() { return fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : null; },
    async writeDb(obj) {
      const tmp = dbFile + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(obj, null, 1));
      fs.renameSync(tmp, dbFile);
    },
    writeDbSync(obj) { this.writeDb(obj); },
    async putFile(name, mime, buf) { fs.writeFileSync(path.join(uploadDir, path.basename(name)), buf); },
    async getFile(name) {
      const f = path.join(uploadDir, path.basename(name));
      if (!fs.existsSync(f)) return null;
      return { mime: MIME_BY_EXT[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', buf: fs.readFileSync(f) };
    },
  };
}

function tursoStore(rawUrl, token) {
  const url = rawUrl.replace(/^(libsql|turso|wss?):\/\//, 'https://').replace(/\/+$/, '');
  async function exec(stmts) {
    const body = {
      requests: [
        ...stmts.map(s => ({ type: 'execute', stmt: { sql: s.sql, args: (s.args || []).map(a => a === null ? { type: 'null' } : { type: 'text', value: String(a) }) } })),
        { type: 'close' },
      ],
    };
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(url + '/v2/pipeline', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(`Turso returned HTTP ${r.status}: ${(await r.text()).slice(0, 300)}`);
        const j = await r.json();
        return j.results.slice(0, stmts.length).map(x => {
          if (x.type !== 'ok') throw new Error('Turso: ' + ((x.error && x.error.message) || 'unknown error'));
          return x.response.result;
        });
      } catch (e) {
        lastErr = e;
        if (/HTTP 40[13]/.test(e.message)) break; // bad token: retrying will not help
        await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastErr;
  }
  const val = cell => (cell && cell.type !== 'null' ? cell.value : null);
  return {
    kind: 'turso',
    describe: `Turso database (${url.replace(/^https:\/\//, '')})`,
    async init() {
      await exec([
        { sql: 'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)' },
        { sql: 'CREATE TABLE IF NOT EXISTS files (name TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL)' },
      ]);
    },
    async loadDb() {
      const [res] = await exec([{ sql: 'SELECT v FROM kv WHERE k = ?', args: ['db'] }]);
      const v = res.rows.length ? val(res.rows[0][0]) : null;
      return v ? JSON.parse(v) : null;
    },
    async writeDb(obj) {
      await exec([{ sql: 'INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', args: ['db', JSON.stringify(obj)] }]);
    },
    async putFile(name, mime, buf) {
      await exec([{ sql: 'INSERT INTO files (name, mime, data) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET mime = excluded.mime, data = excluded.data', args: [name, mime, buf.toString('base64')] }]);
    },
    async getFile(name) {
      const [res] = await exec([{ sql: 'SELECT mime, data FROM files WHERE name = ?', args: [name] }]);
      if (!res.rows.length) return null;
      return { mime: val(res.rows[0][0]), buf: Buffer.from(val(res.rows[0][1]), 'base64') };
    },
  };
}

function createStore(dataDir) {
  const url = process.env.TURSO_DATABASE_URL, token = process.env.TURSO_AUTH_TOKEN;
  if (url && token) return tursoStore(url, token);
  if (url || token) console.warn('Warning: set BOTH TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Falling back to local files.');
  return fileStore(dataDir);
}

module.exports = { createStore, MIME_BY_EXT };
