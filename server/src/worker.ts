import { parentPort, workerData } from 'node:worker_threads';
import { analyze } from './analysis/analyze.ts';
import { Problem } from './analysis/error.ts';
try {
  const result = await analyze(Buffer.from(workerData));
  if (Buffer.byteLength(JSON.stringify(result)) > 12 * 1024 ** 2)
    throw new Problem(413, 'RESULT_LIMIT', 'Analysis metadata exceeds 12 MiB.');
  parentPort!.postMessage({ result });
} catch (e) {
  if (!(e instanceof Problem)) throw e;
  parentPort!.postMessage({ error: { status: e.status, code: e.code, message: e.message } });
}
