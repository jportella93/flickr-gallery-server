const axios = require('axios');

const apiKey = process.env.FLICKR_KEY;

const flickr = axios.create({
  baseURL: 'https://api.flickr.com/services/rest/',
  timeout: 10_000,
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let idx = 0;

  async function worker() {
    while (idx < items.length) {
      const current = idx;
      idx += 1;
      results[current] = await mapper(items[current], current);
    }
  }

  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function flickrGet(params) {
  const { data } = await flickr.get('', { params: { ...params, format: 'json', nojsoncallback: 1 } });
  if (data?.stat === 'fail') {
    const err = new Error(data?.message || 'Flickr API error');
    err.status = 502;
    err.details = data;
    throw err;
  }
  return data;
}

module.exports.getPictures = async (ctx) => {
  if (!apiKey) {
    ctx.status = 500;
    ctx.body = { error: 'Server is missing FLICKR_KEY env var' };
    return;
  }

  const perPageRaw = Number(ctx.query.per_page);
  const perPage = Number.isFinite(perPageRaw) ? Math.max(1, Math.min(50, perPageRaw)) : 30;

  // Retry a few times to smooth over transient Flickr errors.
  let recent;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      recent = await flickrGet({
        method: 'flickr.photos.getRecent',
        api_key: apiKey,
        per_page: perPage,
      });
      break;
    } catch (err) {
      if (attempt === 2) throw err;
      await sleep(200 * (attempt + 1));
    }
  }

  const pictureList = recent?.photos?.photo;
  if (!Array.isArray(pictureList)) {
    ctx.status = 502;
    ctx.body = { error: 'Unexpected response from Flickr' };
    return;
  }

  // Limit concurrency to avoid hammering Flickr and tripping rate limits.
  const pictures = await mapLimit(pictureList, 5, async (p) => {
    const [photo, ownerInfo] = await Promise.all([
      flickrGet({ method: 'flickr.photos.getSizes', api_key: apiKey, photo_id: p.id }),
      flickrGet({ method: 'flickr.profile.getProfile', api_key: apiKey, user_id: p.owner }),
    ]);

    return {
      ...photo,
      ownerInfo,
      ...p,
    };
  });

  ctx.status = 200;
  ctx.body = pictures;
}