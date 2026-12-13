import { prisma } from './config/db';
import { env } from './config/env';
import { createApp } from './app';

const server = createApp().listen(env.PORT, () => {
  console.log(`Eventify API listening on http://localhost:${env.PORT}/api (${env.NODE_ENV})`);
});

// Close the HTTP server and database pool cleanly on Ctrl+C or container stop.
async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
