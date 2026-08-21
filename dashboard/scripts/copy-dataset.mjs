// Copies dataset_v2/*.csv into public/dataset_v2/ so the dev server and
// production build both serve it as static files the browser can fetch().
// Run automatically via predev/prebuild — see package.json.
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "..", "..", "dataset_v2");
const dest = path.resolve(here, "..", "public", "dataset_v2");

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true, filter: (p) => !p.endsWith(".gitkeep") });
console.log(`copied dataset_v2 -> ${path.relative(process.cwd(), dest)}`);
