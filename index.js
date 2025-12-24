'use strict';
require('dotenv').config();

const Koa = require('koa');
const app = new Koa();
const logger = require('koa-logger');
const bodyParser = require('koa-bodyparser');
const cors = require('@koa/cors');
const router = require('./router');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

app
  .use(cors())
  .use(logger())
  .use(bodyParser())
  .use(router.routes())
  .use(router.allowedMethods());

if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`Koa server listening on http://${HOST}:${PORT}`);
  });
}

app.on('error', err => console.error(err));

module.exports = app;