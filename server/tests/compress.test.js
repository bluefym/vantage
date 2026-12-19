'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const express = require('express');
const { precompressed, gzipJson } = require('../src/lib/compress');

let server;
let dist;
beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'vantage-dist-'));
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.writeFileSync(path.join(dist, 'assets/a-1.js'), 'let a = 1;');
  fs.writeFileSync(path.join(dist, 'assets/a-1.js.br'), zlib.brotliCompressSync('let a = 1;'));
  fs.writeFileSync(path.join(dist, 'assets/a-1.js.gz'), zlib.gzipSync('let a = 1;'));
  const app = express();
  app.use(precompressed(dist));
  app.get('/big', gzipJson, (_req, res) => res.status(201).json({ text: 'x'.repeat(5000) }));
  app.get('/small', gzipJson, (_req, res) => res.json({ ok: true }));
  app.use((_req, res) => res.status(404).end('next'));
  await new Promise((r) => {
    server = app.listen(0, '127.0.0.1', r);
  });
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  fs.rmSync(dist, { recursive: true });
});

const get = (url, encoding = '') =>
  new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port: server.address().port, path: url, agent: false, headers: { 'accept-encoding': encoding } }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      })
      .on('error', reject);
  });

test('serves the best copy the browser accepts, with its real type and a long cache', async () => {
  const br = await get('/assets/a-1.js', 'gzip, br');
  expect(br.headers).toMatchObject({ 'content-encoding': 'br', 'cache-control': 'public, max-age=31536000, immutable' });
  expect(br.headers['content-type']).toMatch(/javascript/);
  expect(zlib.brotliDecompressSync(br.body).toString()).toBe('let a = 1;');
  expect((await get('/assets/a-1.js', 'gzip')).headers['content-encoding']).toBe('gzip');
});

test('leaves everything else to the next handler', async () => {
  expect((await get('/assets/a-1.js')).status).toBe(404);
  expect((await get('/assets/missing.js', 'br')).status).toBe(404);
  expect((await get('/assets/..%2f..%2fpackage.json', 'br')).status).toBe(404);
});

test('gzips larger JSON only, and keeps the status', async () => {
  const big = await get('/big', 'gzip');
  expect(big).toMatchObject({ status: 201, headers: { 'content-encoding': 'gzip' } });
  expect(JSON.parse(zlib.gunzipSync(big.body)).text).toHaveLength(5000);
  expect((await get('/big')).headers['content-encoding']).toBeUndefined();
  expect((await get('/small', 'gzip')).headers['content-encoding']).toBeUndefined();
});
