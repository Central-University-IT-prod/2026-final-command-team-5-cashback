package com.backend.model.entity;

import com.backend.model.enums.CashbackPercentSource;
import com.backend.model.enums.CashbackStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "cashbacks")
@Getter
@Setter
public class Cashback {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "cashback_id", nullable = false)
    private UUID cashbackId;

    @NotNull
    @Size(max = 80)
    @Column(nullable = false, length = 80)
    private String name;

    @Size(max = 80)
    @Column(name = "eng_name", length = 80)
    private String engName;

    @Size(max = 140)
    @Column(length = 140)
    private String subtitle;

    @Size(max = 512)
    @Column(name = "icon_url", length = 512)
    private String iconUrl;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private CashbackStatus status = CashbackStatus.DRAFT;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "cashback_percent_min", nullable = false, precision = 5, scale = 2)
    private BigDecimal cashbackPercentMin;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "cashback_percent_max", nullable = false, precision = 5, scale = 2)
    private BigDecimal cashbackPercentMax;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "cashback_percent_default", nullable = false, precision = 5, scale = 2)
    private BigDecimal cashbackPercentDefault;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "cashback_percent_source", nullable = false, length = 16)
    private CashbackPercentSource cashbackPercentSource = CashbackPercentSource.MANUAL;

    @Size(max = 64)
    @Column(name = "cashback_percent_model_version", length = 64)
    private String cashbackPercentModelVersion;

    @Size(max = 100)
    @Column(name = "model_category", length = 100)
    private String modelCategory;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @OneToMany(mappedBy = "cashback")
    private List<CashbackBudget> budgets = new ArrayList<>();

    @OneToMany(mappedBy = "cashback")
    private List<CashbackPercentPrediction> percentPredictions = new ArrayList<>();

    @OneToMany(mappedBy = "cashback")
    private List<ClientCashbackSelection> clientSelections = new ArrayList<>();

    @OneToMany(mappedBy = "cashback")
    private List<CashbackSpendEvent> spendEvents = new ArrayList<>();

    @OneToMany(mappedBy = "cashback")
    private List<ClientCashbackProgress> clientProgress = new ArrayList<>();

    @OneToMany(mappedBy = "cashback")
    private List<CashbackStats> stats = new ArrayList<>();

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    public void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public void addBudget(CashbackBudget budget) {
        if (budget == null) {
            return;
        }
        budgets.add(budget);
        budget.setCashback(this);
    }

    public void removeBudget(CashbackBudget budget) {
        if (budget == null) {
            return;
        }
        budgets.remove(budget);
        if (budget.getCashback() == this) {
            budget.setCashback(null);
        }
    }

    public void addPercentPrediction(CashbackPercentPrediction prediction) {
        if (prediction == null) {
            return;
        }
        percentPredictions.add(prediction);
        prediction.setCashback(this);
    }

    public void removePercentPrediction(CashbackPercentPrediction prediction) {
        if (prediction == null) {
            return;
        }
        percentPredictions.remove(prediction);
        if (prediction.getCashback() == this) {
            prediction.setCashback(null);
        }
    }

    public void addClientSelection(ClientCashbackSelection selection) {
        if (selection == null) {
            return;
        }
        clientSelections.add(selection);
        selection.setCashback(this);
    }

    public void removeClientSelection(ClientCashbackSelection selection) {
        if (selection == null) {
            return;
        }
        clientSelections.remove(selection);
        if (selection.getCashback() == this) {
            selection.setCashback(null);
        }
    }

    public void addSpendEvent(CashbackSpendEvent spendEvent) {
        if (spendEvent == null) {
            return;
        }
        spendEvents.add(spendEvent);
        spendEvent.setCashback(this);
    }

    public void removeSpendEvent(CashbackSpendEvent spendEvent) {
        if (spendEvent == null) {
            return;
        }
        spendEvents.remove(spendEvent);
        if (spendEvent.getCashback() == this) {
            spendEvent.setCashback(null);
        }
    }

    public void addClientProgress(ClientCashbackProgress progress) {
        if (progress == null) {
            return;
        }
        clientProgress.add(progress);
        progress.setCashback(this);
    }

    public void removeClientProgress(ClientCashbackProgress progress) {
        if (progress == null) {
            return;
        }
        clientProgress.remove(progress);
        if (progress.getCashback() == this) {
            progress.setCashback(null);
        }
    }

    public void addStats(CashbackStats cashbackStats) {
        if (cashbackStats == null) {
            return;
        }
        stats.add(cashbackStats);
        cashbackStats.setCashback(this);
    }

    public void removeStats(CashbackStats cashbackStats) {
        if (cashbackStats == null) {
            return;
        }
        stats.remove(cashbackStats);
        if (cashbackStats.getCashback() == this) {
            cashbackStats.setCashback(null);
        }
    }
}
