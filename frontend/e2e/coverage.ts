import { test } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

const isCoverageEnabled = process.env.E2E_COVERAGE === "true";
const coverageDir = path.resolve(process.cwd(), "coverage/e2e/raw");

type BrowserCoverage = Record<string, unknown>;

test.afterEach(async ({ page }, testInfo) => {
  if (!isCoverageEnabled) {
    return;
  }

  const coverage = await page
    .evaluate<BrowserCoverage | undefined>(() => {
      const coverageWindow = window as Window & { __coverage__?: BrowserCoverage };
      return coverageWindow.__coverage__;
    })
    .catch(() => undefined);

  if (!coverage) {
    return;
  }

  await fs.mkdir(coverageDir, { recursive: true });

  const sanitizedTitle = testInfo.titlePath
    .join("-")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const outputPath = path.join(coverageDir, `${sanitizedTitle || "test"}-${testInfo.retry}.json`);

  await fs.writeFile(outputPath, JSON.stringify(coverage), "utf8");
});
