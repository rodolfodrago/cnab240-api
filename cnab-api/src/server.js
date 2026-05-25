'use strict';

const { buildApp } = require('./app');

const app = buildApp({ logger: true });

app.listen({ port: 3000, host: '0.0.0.0' }, (err) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
});
