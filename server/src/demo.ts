import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { zipSync } from 'fflate';
const root = fileURLToPath(new URL('../../examples/ecommerce-demo/', import.meta.url));
const files: Record<string, Buffer> = {};
for (const name of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
  if (name.endsWith('.ts'))
    files['ecommerce-demo/' + name.replaceAll('\\', '/')] = readFileSync(join(root, name));
}
export const demo = Buffer.from(zipSync(files));
