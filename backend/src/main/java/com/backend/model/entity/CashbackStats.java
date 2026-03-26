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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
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
@Table(
        name = "cashback_stats",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_cashback_period_stats", columnNames = {"cashback_id", "period"})
        }
)
@Getter
@Setter
public class CashbackStats {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "cashback_stats_id", nullable = false)
    private UUID cashbackStatsId;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cashback_id", nullable = false, foreignKey = @ForeignKey(name = "fk_stats_cashback"))
    @JsonIgnore
    private Cashback cashback;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @NotNull
    @Column(nullable = false)
    private Long impressions = 0L;

    @NotNull
    @Column(nullable = false)
    private Long selections = 0L;

    @NotNull
    @Digits(integer = 3, fraction = 4)
    @DecimalMin(value = "0.00")
    @Column(name = "selection_rate", nullable = false, precision = 7, scale = 4)
    private BigDecimal selectionRate = BigDecimal.ZERO;

    @NotNull
    @Column(name = "spend_operations", nullable = false)
    private Long spendOperations = 0L;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "gmv_fact", nullable = false, precision = 19, scale = 2)
    private BigDecimal gmvFact = BigDecimal.ZERO;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "cashback_fact", nullable = false, precision = 19, scale = 2)
    private BigDecimal cashbackFact = BigDecimal.ZERO;

    @NotNull
    @Digits(integer = 3, fraction = 4)
    @DecimalMin(value = "0.00")
    @Column(name = "cost_rate_fact", nullable = false, precision = 7, scale = 4)
    private BigDecimal costRateFact = BigDecimal.ZERO;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    public void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
