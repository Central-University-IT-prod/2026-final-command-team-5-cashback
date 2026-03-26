import fs from "node:fs/promises";
import path from "node:path";

const coverageDir = path.resolve(process.cwd(), "coverage");

await fs.rm(coverageDir, { recursive: true, force: true });
