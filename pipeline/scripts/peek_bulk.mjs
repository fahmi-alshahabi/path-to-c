#!/usr/bin/env node
// Inspects the start of the bulk domestic EPC zip with an HTTP range request, so we can
// learn its layout without downloading the whole ~20 GB file.
//   node pipeline/scripts/peek_bulk.mjs [bytes]
import { readFileSync, writeFileSync } from "node:fs";
import { createInflateRaw } from "node:zlib";

const bytes = Number(process.argv[2] ?? 2 * 1024 * 1024);
const root = new URL("../../", import.meta.url);
const token = readFileSync(new URL(".secrets/epc_api_token.txt", root), "utf8").trim();
const api = "https://api.get-energy-performance-data.communities.gov.uk/api/files/domestic/json";

const redirect = await fetch(api, {
  headers: { Authorization: `Bearer ${token}` },
  redirect: "manual",
});
const location = redirect.headers.get("location");
if (!location) throw new Error(`No redirect (HTTP ${redirect.status})`);

const res = await fetch(location, { headers: { Range: `bytes=0-${bytes - 1}` } });
const buf = Buffer.from(await res.arrayBuffer());
console.log(`HTTP ${res.status}, got ${buf.length} bytes, content-range: ${res.headers.get("content-range")}`);

// Walk local file headers (PK\x03\x04) at the start of the archive.
let offset = 0;
const entries = [];
while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
  const method = buf.readUInt16LE(offset + 8);
  const flags = buf.readUInt16LE(offset + 6);
  let compressed = buf.readUInt32LE(offset + 18);
  const nameLen = buf.readUInt16LE(offset + 26);
  const extraLen = buf.readUInt16LE(offset + 28);
  const name = buf.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
  const extra = buf.subarray(offset + 30 + nameLen, offset + 30 + nameLen + extraLen);
  // ZIP64 extra field (0x0001) holds the real sizes when the 32-bit fields are 0xFFFFFFFF.
  for (let p = 0; p + 4 <= extra.length; ) {
    const id = extra.readUInt16LE(p);
    const size = extra.readUInt16LE(p + 2);
    if (id === 0x0001 && size >= 16) compressed = Number(extra.readBigUInt64LE(p + 12));
    p += 4 + size;
  }
  const dataStart = offset + 30 + nameLen + extraLen;
  entries.push({ name, method, flags, compressed, dataStart });
  if (flags & 0x08 || compressed === 0xffffffff || dataStart + compressed > buf.length) break;
  offset = dataStart + compressed;
}
console.log("entries seen:", entries.map((e) => `${e.name} (method ${e.method}, ${e.compressed} bytes)`));

const first = entries[0];
if (first?.method === 8) {
  const inflate = createInflateRaw();
  const chunks = [];
  inflate.on("data", (c) => chunks.push(c));
  inflate.on("error", () => {});
  inflate.end(buf.subarray(first.dataStart));
  await new Promise((r) => setTimeout(r, 1000));
  const text = Buffer.concat(chunks).toString("utf8");
  writeFileSync(new URL("research/bulk-head.txt", root), text.slice(0, 200000));
  console.log(`decompressed ${text.length} chars from the first entry; preview:`);
  console.log(text.slice(0, 1500));
}
