'use strict';

const fastify = require('fastify');
const multipart = require('@fastify/multipart');

function buildApp(opts = {}) {
  const app = fastify(opts);
  app.register(multipart);
  app.register(require('./routes/cnab'));
  return app;
}

module.exports = { buildApp };
