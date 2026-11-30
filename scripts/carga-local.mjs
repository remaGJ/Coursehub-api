import { performance } from 'node:perf_hooks';

const port = Number(process.argv[2] ?? 3030);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Puerto inválido.');
const url = `http://127.0.0.1:${port}/v1/courses?page=1&limit=1`;
const limit = 12;
const concurrency = 2;
const times = [];
const statuses = {};
let sent = 0;
let failures = 0;

async function worker() {
  while (!failures && sent < limit) {
    sent++;
    const start = performance.now();
    try {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(3000) });
      statuses[res.status] = (statuses[res.status] ?? 0) + 1;
      if (res.status !== 200) throw Error('HTTP ' + res.status);
      const page = await res.json();
      if (!Array.isArray(page.items) || page.meta?.limit !== 1) throw Error('Respuesta inesperada');
    } catch (error) {
      failures++;
      console.error(error.message);
    } finally {
      times.push(performance.now() - start);
    }
  }
}

const start = performance.now();
await Promise.all(Array.from({ length: concurrency }, worker));
const duration = performance.now() - start;
times.sort((a, b) => a - b);
const percentile = p => Number(times[Math.ceil(p * times.length) - 1].toFixed(1));
console.log(JSON.stringify({ url, sent, concurrency, statuses, failures,
  durationMs: Number(duration.toFixed(1)), p50Ms: percentile(0.5), p95Ms: percentile(0.95),
  maxMs: percentile(1), node: process.version }, null, 2));
process.exitCode = failures ? 1 : 0;
