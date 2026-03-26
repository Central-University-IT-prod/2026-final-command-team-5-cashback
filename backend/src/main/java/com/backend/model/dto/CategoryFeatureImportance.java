package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CategoryFeatureImportance {
    private String category;
    /** Pairs feature → contribution; accepted from ML as "feature_contributions". */
    @JsonAlias("feature_contributions")
    private List<FeatureContribution> featureContributions;
}
