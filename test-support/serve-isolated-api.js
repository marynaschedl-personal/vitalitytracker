import bcrypt from 'bcryptjs';
import { createTestApp } from './isolated-api.js';

const { app, database } = await createTestApp({ adminIds: '5000' });
const passwordHash = await bcrypt.hash('Synthetic-password', 10);
await database.query(`INSERT INTO users (id, email, password) VALUES (5000, $1, $2)`,
  ['browser-operations@example.test', passwordHash]);
await database.query("INSERT INTO feedback (message, rating) VALUES ('Synthetic browser feedback', 4)");
const server = app.listen(3100, '127.0.0.1');

function stop() {
  server.close(async () => {
    await database.close();
  });
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);
