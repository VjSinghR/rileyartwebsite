import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const remote = process.argv.includes("--remote");
const local = !remote;
const artworkDir = path.resolve("seed/artwork");
const files = (await readdir(artworkDir)).filter((name) => /\.jpe?g$/i.test(name));

if (files.length === 0) {
  console.error("No artwork files found in seed/artwork");
  process.exit(1);
}

for (const file of files) {
  const key = `riley-artwork/artwork/${file}`;
  const filePath = path.join(artworkDir, file);
  const args = ["wrangler", "r2", "object", "put", key, "--file", filePath, "--content-type", "image/jpeg"];
  if (local) args.push("--local");
  if (remote) args.push("--remote");
  const result = spawnSync("npx", args, { stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`Uploaded ${files.length} artwork files to R2 (${remote ? "remote" : "local"}).`);
