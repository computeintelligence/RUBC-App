#!/usr/bin/env node
// Packages the built static site (dist/) into dist/rubc-app-apk.zip with
// index.html at the archive root, which is what APK wrapper/converter services
// expect. Runs as part of `npm run build`, so every deploy serves the file at
// /rubc-app-apk.zip next to the app.
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { deflateRawSync } from "node:zlib";

const DIST = path.resolve("dist");
const OUT = path.join(DIST, "rubc-app-apk.zip");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function collect(dir, prefix = "") {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...(await collect(absolute, name)));
    else if (entry.isFile() && entry.name !== "rubc-app-apk.zip")
      files.push({ name, data: await readFile(absolute) });
  }
  return files;
}

let files;
try {
  files = await collect(DIST);
} catch {
  console.error("dist/ not found — run `npm run build` first.");
  process.exit(1);
}

if (!files.some((file) => file.name === "index.html")) {
  console.error("dist/index.html is missing — run `npm run build` first.");
  process.exit(1);
}

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

const localParts = [];
const centralParts = [];
let offset = 0;

for (const file of files) {
  const name = Buffer.from(file.name, "utf8");
  const deflated = deflateRawSync(file.data, { level: 9 });
  const useDeflate = deflated.length < file.data.length;
  const payload = useDeflate ? deflated : file.data;
  const method = useDeflate ? 8 : 0;
  const checksum = crc32(file.data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 file names
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(checksum, 14);
  local.writeUInt32LE(payload.length, 18);
  local.writeUInt32LE(file.data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(method, 10);
  central.writeUInt16LE(dosTime, 12);
  central.writeUInt16LE(dosDate, 14);
  central.writeUInt32LE(checksum, 16);
  central.writeUInt32LE(payload.length, 20);
  central.writeUInt32LE(file.data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(offset, 42);

  localParts.push(local, name, payload);
  centralParts.push(central, name);
  offset += local.length + name.length + payload.length;
}

const centralSize = centralParts.reduce((total, part) => total + part.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralSize, 12);
end.writeUInt32LE(offset, 16);

const archive = Buffer.concat([...localParts, ...centralParts, end]);
await writeFile(OUT, archive);
console.log(`Wrote ${path.basename(OUT)} (${files.length} files, ${Math.round(archive.length / 1024)} kB)`);
