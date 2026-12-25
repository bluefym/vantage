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

const queues = { high: [], low: [] };
let active = 0;

function pump() {
  const { concurrency } = config();
  while (active < concurrency && (queues.high.length || queues.low.length)) {
    const job = queues.high.shift() || queues.low.shift();
    if (job.signal?.aborted) {
      job.reject(job.signal.reason || new Error('aborted'));
      continue;
    }
    active++;
    job
      .run()
      .then(job.resolve, job.reject)
      .finally(() => {
        active--;
        pump();
      });
  }
}

function schedule(run, { priority = 'low', signal } = {}) {
  return new Promise((resolve, reject) => {
    queues[priority === 'high' ? 'high' : 'low'].push({ run, resolve, reject, signal });
    pump();
  });
}

class LyraUnavailable extends Error {}

/**
 * messages: [{ role: 'system'|'user'|'assistant', content }]
 * The timeout covers the generation itself, not time spent waiting in the queue.
 */
async function chat(messages, { maxTokens = 220, temperature = 0.3, priority = 'low', signal } = {}) {
  const cfg = config();
  return schedule(
    async () => {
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
      const text = body?.message?.content?.trim();
      if (!text) throw new LyraUnavailable('empty response');
      return text;
    },
    { priority, signal },
  );
}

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

module.exports = { chat, health, LyraUnavailable, config };
