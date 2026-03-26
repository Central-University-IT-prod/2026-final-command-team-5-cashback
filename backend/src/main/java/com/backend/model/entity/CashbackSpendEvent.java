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
import jakarta.persistence.UniqueConstraint;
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
@Table(
        name = "cashback_spend_events",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_spend_idempotency_key", columnNames = {"idempotency_key"})
        }
)
@Getter
@Setter
public class CashbackSpendEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "spend_event_id", nullable = false)
    private UUID spendEventId;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_spend_user"))
    @JsonIgnore
    private User user;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cashback_id", nullable = false, foreignKey = @ForeignKey(name = "fk_spend_cashback"))
    @JsonIgnore
    private Cashback cashback;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.01")
    @Column(name = "amount_spent", nullable = false, precision = 19, scale = 2)
    private BigDecimal amountSpent;

    @NotNull
    @Digits(integer = 3, fraction = 2)
    @DecimalMin(value = "0.00")
    @DecimalMax(value = "100.00")
    @Column(name = "cashback_percent_applied", nullable = false, precision = 5, scale = 2)
    private BigDecimal cashbackPercentApplied;

    @NotNull
    @Digits(integer = 17, fraction = 2)
    @DecimalMin(value = "0.00")
    @Column(name = "cashback_saved", nullable = false, precision = 19, scale = 2)
    private BigDecimal cashbackSaved;

    @NotNull
    @Size(min = 8, max = 128)
    @Column(name = "idempotency_key", nullable = false, length = 128)
    private String idempotencyKey;

    @NotNull
    @Column(name = "spent_at", nullable = false)
    private LocalDateTime spentAt = LocalDateTime.now();
}
