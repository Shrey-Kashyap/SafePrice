// Run independent Chromium E2E batches concurrently after the browser has been prepared.
import { spawn } from 'node:child_process';

const shardCount = Number(process.env.SAFEPRICE_BROWSER_SHARDS || 2);
if (!Number.isInteger(shardCount) || shardCount < 1 || shardCount > 8) {
 throw new Error('SAFEPRICE_BROWSER_SHARDS must be an integer between 1 and 8');
}

console.log(`Running ${shardCount} isolated Chromium E2E shards in parallel.`);

const results = await Promise.all(Array.from({ length: shardCount }, (_, shard) =>
 new Promise(resolve => {
  const child = spawn(process.execPath, ['--test', 'test/browser.e2e.mjs'], {
   stdio: 'inherit',
   env: {
    ...process.env,
    SAFEPRICE_BROWSER_SHARDS: String(shardCount),
    SAFEPRICE_BROWSER_SHARD: String(shard)
   }
  });
  child.once('error', error => {
   console.error(`Chromium shard ${shard + 1} failed to start:`, error);
   resolve({ shard, code: 1, signal: null });
  });
  child.once('exit', (code, signal) => resolve({ shard, code: code ?? 1, signal }));
 })
));

const failed = results.filter(result => result.code !== 0);
for (const result of results) {
 console.log(`Chromium shard ${result.shard + 1}/${shardCount}: ${result.code === 0 ? 'passed' : `failed (exit ${result.code}, signal ${result.signal ?? 'none'})`}`);
}
if (failed.length) process.exitCode = 1;
