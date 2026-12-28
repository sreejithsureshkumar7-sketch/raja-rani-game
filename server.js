'use strict';
/* Raja Rani Game — entry point. PORT/HOST from the host (Render sets PORT).
   DATABASE_URL set = Neon Postgres; unset = local SQLite file. */

const { createApp } = require('./src/app');

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
const { server, store } = createApp();

server.listen(port, host, () => {
  console.log(`Raja Rani Game listening on http://${host}:${port} (db: ${store.kind})`);
});
