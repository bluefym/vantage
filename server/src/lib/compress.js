'use strict';

// Smaller responses without another dependency. The client build writes .br and .gz copies of its
// files (client/vite.config.js); these are served as they are. Larger JSON is gzipped per request.

const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const zlib = require('zlib');

const gzip = promisify(zlib.gzip);
const MIN_BYTES = 1400; // below one network packet there is nothing to gain

const ENCODINGS = [
  ['br', '.br'],
  ['gzip', '.gz'],
];

// Only files found under dist at start are ever served, so a request path never reaches the disk.
function listFiles(dir, base = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = `${base}/${e.name}`;
    return e.isDirectory() ? listFiles(path.join(dir, e.name), rel) : [rel];
  });
}

// Build files carry a content hash in their name, so browsers may keep them for a year.
const cacheFor = (url) => (url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');

function precompressed(dist) {
  const files = new Set(listFiles(dist));
  return (req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || !files.has(req.path)) return next();
    const match = ENCODINGS.find(([name, ext]) => files.has(req.path + ext) && req.acceptsEncodings(name));
    if (!match) return next();
    res.type(path.extname(req.path));
    res.set({ 'Content-Encoding': match[0], 'Cache-Control': cacheFor(req.path) });
    res.vary('Accept-Encoding');
    res.sendFile(req.path.slice(1) + match[1], { root: dist, cacheControl: false });
  };
}

// For student-scoped routes only: their bodies carry no tokens or other secrets.
function gzipJson(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    const text = JSON.stringify(body);
    if (!text || text.length < MIN_BYTES || !req.acceptsEncodings('gzip')) return json(body);
    gzip(text, { level: 5 }).then(
      (data) => {
        if (res.headersSent || res.destroyed) return;
        res.type('json').set('Content-Encoding', 'gzip').vary('Accept-Encoding').send(data);
      },
      () => json(body),
    );
    return res;
  };
  next();
}

module.exports = { precompressed, gzipJson, cacheFor };
