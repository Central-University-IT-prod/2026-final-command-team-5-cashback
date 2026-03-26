package com.backend.model.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ForeignKey;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "cashback_percent_predictions")
@Getter
@Setter
public class CashbackPercentPrediction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "prediction_id", nullable = false)
    private UUID predictionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cashback_id", foreignKey = @ForeignKey(name = "fk_prediction_cashback"))
    @JsonIgnore
    private Cashback cashback;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "predicted_cashback_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal predictedCashbackPercent;

    @NotNull
    @Size(max = 64)
    @Column(name = "model_version", nullable = false, length = 64)
    private String modelVersion;

    @Digits(integer = 1, fraction = 4)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "1.00")
    @Column(precision = 5, scale = 4)
    private BigDecimal confidence;

    @Column(name = "features_json", columnDefinition = "text")
    private String featuresJson;

    @NotNull
    @Column(name = "predicted_at", nullable = false)
    private LocalDateTime predictedAt = LocalDateTime.now();
}
