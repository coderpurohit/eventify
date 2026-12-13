import { createApp } from './app';

/**
 * Serverless entrypoint for Vercel: export the Express app and let the platform handle requests.
 * Local development and plain Node hosting still use src/server.ts, which calls listen().
 */
export default createApp();
