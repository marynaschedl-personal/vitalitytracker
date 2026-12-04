import { createTestApp } from './isolated-api.js';

const { app, database } = await createTestApp();
const server = app.listen(3100, '127.0.0.1');

function stop() {
  server.close(async () => {
    await database.close();
  });
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
