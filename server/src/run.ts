import { Worker } from 'node:worker_threads';
import type { analyze } from './analysis/analyze.ts';
import { Problem } from './analysis/error.ts';
import { limits } from '../../shared/model.ts';

let busy = 0;
export async function run(buffer: Buffer) {
  if (busy >= 2) throw new Problem(503, 'BUSY', 'Analysis capacity reached. Retry shortly.');
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    execArgv: [],
    workerData: buffer,
    resourceLimits: { maxOldGenerationSizeMb: 256 },
  });
  busy++;
  let timer: NodeJS.Timeout | undefined;
  try {
    return await new Promise<Awaited<ReturnType<typeof analyze>>>((resolve, reject) => {
      timer = setTimeout(
        () => reject(new Problem(504, 'TIMEOUT', 'Analysis exceeded 30 seconds.')),
        limits.seconds * 1000,
      );
      worker.once('message', ({ result, error }) =>
        error ? reject(new Problem(error.status, error.code, error.message)) : resolve(result),
      );
      worker.once('error', () =>
        reject(new Problem(503, 'WORKER', 'Analysis stopped. Try a smaller repository.')),
      );
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
    busy--;
  }
}
