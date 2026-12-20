#!/usr/bin/env node
// Reads the central directory at the END of the bulk zip (one small range request) and
// prints every entry with its offset and size, so we can range-download single years.
//   node pipeline/scripts/zip_index.mjs > pipeline/data/bulk-index.json
import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const token = readFileSync(new URL(".secrets/epc_api_token.txt", root), "utf8").trim();
const api = "https://api.get-energy-performance-data.communities.gov.uk/api/files/domestic/json";

const redirect = await fetch(api, { headers: { Authorization: `Bearer ${token}` }, redirect: "manual" });
const url = redirect.headers.get("location");
if (!url) throw new Error(`No redirect (HTTP ${redirect.status})`);

const tailBytes = 256 * 1024;
const res = await fetch(url, { headers: { Range: `bytes=-${tailBytes}` } });
const tail = Buffer.from(await res.arrayBuffer());
const total = Number((res.headers.get("content-range") ?? "").split("/")[1]);
const tailStart = total - tail.length;

// ZIP64 end-of-central-directory record (signature 0x06064b50) gives the directory offset.
const eocd64 = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x06]));
let cdOffset;
let cdSize;
if (eocd64 >= 0) {
  cdSize = Number(tail.readBigUInt64LE(eocd64 + 40));
  cdOffset = Number(tail.readBigUInt64LE(eocd64 + 48));
} else {
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  cdSize = tail.readUInt32LE(eocd + 12);
  cdOffset = tail.readUInt32LE(eocd + 16);
}
if (cdOffset < tailStart) throw new Error("central directory larger than the tail fetched");

const entries = [];
let p = cdOffset - tailStart;
const end = p + cdSize;
while (p < end && tail.readUInt32LE(p) === 0x02014b50) {
  let compressed = tail.readUInt32LE(p + 20);
  let uncompressed = tail.readUInt32LE(p + 24);
  const nameLen = tail.readUInt16LE(p + 28);
  const extraLen = tail.readUInt16LE(p + 30);
  const commentLen = tail.readUInt16LE(p + 32);
  let localOffset = tail.readUInt32LE(p + 42);
  const name = tail.subarray(p + 46, p + 46 + nameLen).toString("utf8");
  const extra = tail.subarray(p + 46 + nameLen, p + 46 + nameLen + extraLen);
  for (let q = 0; q + 4 <= extra.length; ) {
    const id = extra.readUInt16LE(q);
    const size = extra.readUInt16LE(q + 2);
    if (id === 0x0001) {
      let r = q + 4;
      if (uncompressed === 0xffffffff) { uncompressed = Number(extra.readBigUInt64LE(r)); r += 8; }
      if (compressed === 0xffffffff) { compressed = Number(extra.readBigUInt64LE(r)); r += 8; }
      if (localOffset === 0xffffffff) { localOffset = Number(extra.readBigUInt64LE(r)); r += 8; }
    }
    q += 4 + size;
  }
  entries.push({ name, localOffset, compressed, uncompressed });
  p += 46 + nameLen + extraLen + commentLen;
}
console.log(JSON.stringify({ totalBytes: total, entries }, null, 2));
