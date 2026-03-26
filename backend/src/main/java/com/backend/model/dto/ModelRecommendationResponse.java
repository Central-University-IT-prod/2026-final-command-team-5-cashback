package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ModelRecommendationResponse {
    private List<String> cashbacks;
    private List<ModelCashbackPrediction> predictions;
    @JsonProperty("model_version")
    private String modelVersion;
    @JsonProperty("data_snapshot")
    private String dataSnapshot;
    /** Full list of all candidates from the model (category, score), sorted by score descending, without top_k/budget filter. Optional. */
    private List<ScoredCategoryItem> items;
    /** Per-category feature importance (order matches items). Optional; from ML service. */
    @JsonProperty("per_category_feature_importance")
    private List<CategoryFeatureImportance> perCategoryFeatureImportance;
}
