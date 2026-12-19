import { posix } from 'node:path';
import { crc32 } from 'node:zlib';
import yauzl from 'yauzl';
import { limits, extensions } from '../../../shared/model.ts';
import { Problem, limit } from './error.ts';

const ignored = new Set(
  'node_modules .git dist build coverage .next .nuxt .cache .turbo vendor out .vscode .idea'.split(
    ' ',
  ),
);
function invalid(): never {
  throw new Problem(
    400,
    'INVALID_ARCHIVE',
    'Invalid or unsafe ZIP. Check paths, encryption and archive integrity.',
  );
}
export function normalize(name: string) {
  const parts = name.replaceAll('\\', '/').split('/');
  if (!parts[0] || parts.includes('..') || /[\u0000-\u001f:]/u.test(name) || name.length > 512)
    invalid();
  const path = posix.normalize(parts.join('/')).replace(/\/$/, '').normalize('NFC');
  if (path.split('/').length > limits.depth + (name.endsWith('/') ? 0 : 1))
    limit('Directory nesting exceeds 25.');
  return path;
}
function supported(path: string) {
  const pieces = path.toLowerCase().split('/');
  const file = pieces.pop()!;
  return (
    !pieces.some((p) => ignored.has(p)) &&
    !/^\.env|\.(d\.ts|min\.js|bundle\.js)$|^(bundle\.js|id_rsa|private[-_]?key\.)/i.test(file) &&
    extensions.includes(posix.extname(path))
  );
}
async function read(zip: yauzl.ZipFile, entry: yauzl.Entry) {
  const stream = await new Promise<import('node:stream').Readable>((resolve, reject) =>
    zip.openReadStream(entry, (e, s) => (e ? reject(e) : resolve(s))),
  );
  const chunks: Buffer[] = [];
  let size = 0,
    crc = 0;
  for await (const chunk of stream) {
    size += chunk.length;
    if (size > limits.file || size > entry.uncompressedSize)
      limit('A source file exceeds its allowed size.');
    chunks.push(chunk);
    crc = crc32(chunk, crc);
  }
  if (size !== entry.uncompressedSize || crc !== entry.crc32) invalid();
  return Buffer.concat(chunks);
}
export async function unpack(data: Buffer) {
  if (data.length > limits.upload) limit('ZIP exceeds 10 MiB.');
  if (data.length < 4 || ![0x04034b50, 0x06054b50].includes(data.readUInt32LE())) invalid();
  const files = new Map<string, Buffer>(),
    seen = new Set<string>();
  let expanded = 0;
  try {
    const zip = await new Promise<yauzl.ZipFile>((resolve, reject) =>
      yauzl.fromBuffer(data, { lazyEntries: true }, (e, z) => (e ? reject(e) : resolve(z))),
    );
    if (zip.entryCount > limits.entries) limit('More than 2,000 archive entries.');
    await new Promise<void>((resolve, reject) => {
      zip.readEntry();
      zip.on('error', reject).on('end', resolve);
      zip.on('entry', (entry: yauzl.Entry) => {
        async function processEntry() {
          const path = normalize(entry.fileName);
          if (seen.has(path) || entry.isEncrypted() || entry.externalFileAttributes >>> 28 === 10)
            invalid();
          seen.add(path);
          expanded += entry.uncompressedSize;
          if (expanded > limits.expanded) limit('Expanded archive exceeds 40 MiB.');
          if (entry.fileName.endsWith('/') || !supported(path)) return;
          if (files.size >= limits.files || entry.uncompressedSize > limits.file)
            limit('Maximum 300 source files and 512 KiB per file.');
          const content = await read(zip, entry);
          if (!content.includes(0)) files.set(path, content);
        }
        processEntry().then(() => zip.readEntry(), reject);
      });
    });
  } catch (e) {
    if (e instanceof Problem) throw e;
    invalid();
  }
  if (!files.size)
    throw new Problem(422, 'NO_SOURCE', 'No supported JavaScript or TypeScript files found.');
  const first = files.keys().next().value!.split('/')[0];
  const wrapper =
    [...seen].every((p) => p === first || p.startsWith(first + '/')) &&
    [...files.keys()].every((p) => p.includes('/'));
  return new Map(
    [...files.keys()].sort().map((p) => [wrapper ? p.slice(first.length + 1) : p, files.get(p)!]),
  );
}
