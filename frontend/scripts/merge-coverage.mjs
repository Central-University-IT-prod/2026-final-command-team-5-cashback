import fs from "node:fs/promises";
import path from "node:path";
import istanbulLibCoverage from "istanbul-lib-coverage";
import istanbulLibReport from "istanbul-lib-report";
import reports from "istanbul-reports";

const { createCoverageMap } = istanbulLibCoverage;
const { createContext } = istanbulLibReport;

const rootDir = process.cwd();
const coverageRoot = path.resolve(rootDir, "coverage");
const unitCoverageFile = path.join(coverageRoot, "unit/coverage-final.json");
const e2eCoverageDir = path.join(coverageRoot, "e2e/raw");
const finalCoverageDir = path.join(coverageRoot, "final");

async function readCoverageFile(filePath) {
  const fileContents = await fs.readFile(filePath, "utf8");
  return JSON.parse(fileContents);
}

async function readE2ECoverageFiles(directoryPath) {
  try {
    const entries = await fs.readdir(directoryPath, { withFileTypes: true });
    const coverageFiles = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.join(directoryPath, entry.name));

    return Promise.all(coverageFiles.map(readCoverageFile));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

const coverageMap = createCoverageMap({});
coverageMap.merge(await readCoverageFile(unitCoverageFile));

const e2eCoverageMaps = await readE2ECoverageFiles(e2eCoverageDir);
for (const e2eCoverage of e2eCoverageMaps) {
  coverageMap.merge(e2eCoverage);
}

await fs.mkdir(finalCoverageDir, { recursive: true });

const context = createContext({
  dir: finalCoverageDir,
  coverageMap,
});

reports.create("html").execute(context);
reports.create("lcovonly").execute(context);
reports.create("json").execute(context);
reports.create("text-summary").execute(context);
