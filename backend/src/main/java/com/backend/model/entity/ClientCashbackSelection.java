package com.backend.model.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.backend.model.enums.SelectionState;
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
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "client_cashback_selections",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_client_cashback_period_selection",
                        columnNames = {"user_id", "cashback_id", "period"}
                ),
                @UniqueConstraint(name = "uk_selection_idempotency_key", columnNames = {"idempotency_key"})
        }
)
@Getter
@Setter
public class ClientCashbackSelection {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "selection_id", nullable = false)
    private UUID selectionId;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_selection_user"))
    @JsonIgnore
    private User user;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cashback_id", nullable = false, foreignKey = @ForeignKey(name = "fk_selection_cashback"))
    @JsonIgnore
    private Cashback cashback;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @NotNull
    @Column(name = "recommendation_session_id", nullable = false)
    private UUID recommendationSessionId;

    @Min(1)
    @Max(5)
    @Column(name = "source_rank")
    private Integer sourceRank;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "selected_cashback_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal selectedCashbackPercent;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SelectionState state = SelectionState.SELECTED;

    @NotNull
    @Size(min = 8, max = 128)
    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @NotNull
    @Column(name = "selected_at", nullable = false)
    private LocalDateTime selectedAt = LocalDateTime.now();
}
