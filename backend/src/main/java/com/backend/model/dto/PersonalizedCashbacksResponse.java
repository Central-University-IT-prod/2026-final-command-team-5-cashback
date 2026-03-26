package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PersonalizedCashbacksResponse {
    private UUID clientId;
    private String period;
    private UUID recommendationSessionId;
    private String modelVersion;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String dataSnapshot;
    private Integer topK;
    private Integer selectionLimit;
    private List<PersonalizedCashbackItemResponse> items;
    /** Full list of all scored candidates from the recommendation model (category, score), optional; omitted when null. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private List<ScoredCategoryItem> allCandidates;
    /** Per-category feature importance for top-K items (same order as items); omitted when null. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private List<CategoryFeatureImportance> perCategoryFeatureImportance;
}
