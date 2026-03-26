import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ML_FEATURE_LOCALIZATION, getLocalizedMlFeatureName } from "@/lib/mlFeatureLocalization";

describe("mlFeatureLocalization", () => {
  it("covers every feature returned in response.json", () => {
    const responsePath = fs.existsSync(path.resolve(__dirname, "../../../response.json"))
      ? path.resolve(__dirname, "../../../response.json")
      : path.resolve(__dirname, "../test/fixtures/ml-response.json");
    const raw = fs.readFileSync(responsePath, "utf8");
    const response = JSON.parse(raw) as {
      perCategoryFeatureImportance?: Array<{
        featureContributions?: Array<{ feature: string }>;
      }>;
      per_category_feature_importance?: Array<{
        feature_contributions?: Array<{ feature: string }>;
      }>;
    };

    const features = new Set(
      [
        ...((response.perCategoryFeatureImportance ?? []).flatMap((item) =>
          (item.featureContributions ?? []).map((feature) => feature.feature),
        )),
        ...((response.per_category_feature_importance ?? []).flatMap((item) =>
          (item.feature_contributions ?? []).map((feature) => feature.feature),
        )),
      ],
    );

    const missing = [...features].filter(
      (feature) => getLocalizedMlFeatureName(feature, "en") === feature,
    );

    expect(missing).toEqual([]);
    expect(Object.keys(ML_FEATURE_LOCALIZATION)).toHaveLength(features.size);
  });
});
