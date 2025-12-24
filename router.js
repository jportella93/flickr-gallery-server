'use strict';
const Router = require('koa-router');

const router = new Router();

const controller = require('./controller');

router.get('/healthz', (ctx) => {
  ctx.status = 200;
  ctx.body = { ok: true };
});

router.get('/pictures', controller.getPictures);

module.exports = router;
