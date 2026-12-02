/**
 * @file api/index.js
 * @description Vercel Serverless Function entry point.
 * Forwards all incoming `/api/*` and `/uploads/*` requests from Vercel's serverless
 * runtime to the main Node.js HTTP request handler in root `server.js`.
 */

const app = require('../server');

module.exports = app;