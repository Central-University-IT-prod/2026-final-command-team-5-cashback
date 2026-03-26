package com.backend.model.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.backend.model.enums.BudgetState;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
        name = "cashback_budgets",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_cashback_budget_cashback_period", columnNames = {"cashback_id", "period"})
        }
)
@Getter
@Setter
public class CashbackBudget {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "cashback_budget_id", nullable = false)
    private UUID cashbackBudgetId;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cashback_id", nullable = false, foreignKey = @ForeignKey(name = "fk_budget_cashback"))
    @JsonIgnore
    private Cashback cashback;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "budget_limit", nullable = false, precision = 19, scale = 2)
    private BigDecimal budgetLimit = BigDecimal.ZERO;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "budget_reserved", nullable = false, precision = 19, scale = 2)
    private BigDecimal budgetReserved = BigDecimal.ZERO;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "budget_spent", nullable = false, precision = 19, scale = 2)
    private BigDecimal budgetSpent = BigDecimal.ZERO;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "budget_available", nullable = false, precision = 19, scale = 2)
    private BigDecimal budgetAvailable = BigDecimal.ZERO;

    @NotNull
    @Column(name = "hard_cap", nullable = false)
    private Boolean hardCap = Boolean.TRUE;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "budget_state", nullable = false, length = 16)
    private BudgetState budgetState = BudgetState.AVAILABLE;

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
