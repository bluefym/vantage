'use strict';

// Local Ollama client. Calls are serialised through a small priority queue so the model
// is never asked to run several generations at once on a 16 GB machine; chat goes first.

const config = () => ({
  host: (process.env.OLLAMA_HOST || 'http://localhost:11434').replace(/\/$/, ''),
  model: process.env.OLLAMA_MODEL || 'llama3.2',
  timeoutMs: Number(process.env.LYRA_TIMEOUT_MS || 15000),
  // Replies a student is waiting for. Without a graphics card, reading a chat prompt alone can take a minute.
  chatTimeoutMs: Number(process.env.LYRA_CHAT_TIMEOUT_MS || 120000),
  concurrency: Math.max(1, Number(process.env.OLLAMA_CONCURRENCY || 1)),
});

const { chatQuietMs } = require('../config/thresholds').lyra;

const queues = { high: [], low: [] };
let active = 0;

// Cards and summaries wait until a chat has been quiet for a while. The model remembers one prompt at
// a time, so a card written between two messages makes it read all of the student's data again.
let quietUntil = 0;
let resume = null;
function chatActive() {
  quietUntil = Date.now() + chatQuietMs;
}
function backgroundReady() {
  const left = quietUntil - Date.now();
  if (left <= 0) return true;
  clearTimeout(resume);
  resume = setTimeout(pump, left);
  resume.unref?.();
  return false;
}

function pump() {
  const { concurrency } = config();
  while (active < concurrency && (queues.high.length || (queues.low.length && backgroundReady()))) {
    const job = queues.high.shift() || queues.low.shift();
    if (job.signal?.aborted) {
      job.reject(job.signal.reason || new Error('aborted'));
      continue;
    }
    active++;
    if (job.high) chatActive();
    job
      .run()
      .then(job.resolve, job.reject)
      .finally(() => {
        active--;
        if (job.high) chatActive();
        pump();
      });
  }
}

function schedule(run, { priority = 'low', signal } = {}) {
  return new Promise((resolve, reject) => {
    const high = priority === 'high';
    queues[high ? 'high' : 'low'].push({ run, resolve, reject, signal, high });
    pump();
  });
}

class LyraUnavailable extends Error {}

// The prompt the model read last. Ollama keeps it in memory, so a prompt that starts the same way
// is answered in seconds, while a new one has to be read from the beginning.
const KEEP_MS = 15 * 60000;
let lastRead = { prompt: '', at: 0 };
const isLoaded = (messages) => Date.now() - lastRead.at < KEEP_MS && lastRead.prompt.startsWith(JSON.stringify(messages).slice(0, -1));

/**
 * messages: [{ role: 'system'|'user'|'assistant', content }]
 * The timeout covers the generation itself, not time spent waiting in the queue.
 */
async function chat(messages, { maxTokens = 220, temperature = 0.3, priority = 'low', signal, warming = false } = {}) {
  const cfg = config();
  return schedule(
    async () => {
      if (warming && isLoaded(messages)) return '';
      const timeout = AbortSignal.timeout(priority === 'high' ? cfg.chatTimeoutMs : cfg.timeoutMs);
      const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
      let res;
      try {
        res = await fetch(`${cfg.host}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model: cfg.model,
            messages,
            stream: false,
            keep_alive: '15m',
            options: { temperature, num_predict: maxTokens, num_ctx: 4096 },
          }),
          signal: combined,
        });
      } catch (err) {
        if (signal?.aborted) throw err;
        throw new LyraUnavailable(timeout.aborted ? 'timeout' : err.message);
      }
      if (!res.ok) throw new LyraUnavailable(`ollama ${res.status}`);
      const body = await res.json();
      lastRead = { prompt: JSON.stringify(messages), at: Date.now() };
      if (warming) return '';
      const text = body?.message?.content?.trim();
      if (!text) throw new LyraUnavailable('empty response');
      return text;
    },
    { priority, signal },
  );
}

// Has the model read a prompt ahead of the question.
const warm = (messages) => chat(messages, { maxTokens: 1, priority: 'high', warming: true });

async function health() {
  const cfg = config();
  try {
    const res = await fetch(`${cfg.host}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return { available: false, model: cfg.model };
    const tags = await res.json();
    // A model name without a tag means ":latest" in Ollama.
    const norm = (n) => (String(n || '').includes(':') ? String(n) : `${n}:latest`);
    const has = (tags.models || []).some((m) => norm(m.name) === norm(cfg.model) || norm(m.model) === norm(cfg.model));
    return { available: has, model: cfg.model, model_pulled: has };
  } catch {
    return { available: false, model: cfg.model };
  }
}

module.exports = { chat, warm, health, LyraUnavailable, config };
