package com.backend.model.entity;

import com.backend.model.enums.UserRole;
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
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "user_id", nullable = false)
    private UUID id;

    @Size(max = 254)
    @Column(nullable = false, unique = true, length = 254)
    private String email;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private UserRole role;


    @Column(nullable = false)
    private String password;

    @Column(name = "party_rk")
    private Long partyRk;

    @OneToMany(mappedBy = "user")
    private List<ClientFeatureSnapshot> featureSnapshots = new ArrayList<>();

    @OneToMany(mappedBy = "user")
    private List<ClientCashbackSelection> cashbackSelections = new ArrayList<>();

    @OneToMany(mappedBy = "user")
    private List<CashbackSpendEvent> spendEvents = new ArrayList<>();

    @OneToMany(mappedBy = "user")
    private List<ClientCashbackProgress> cashbackProgress = new ArrayList<>();

    @OneToMany(mappedBy = "user")
    private List<ClientTotalProgress> totalProgress = new ArrayList<>();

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

    public void addFeatureSnapshot(ClientFeatureSnapshot snapshot) {
        if (snapshot == null) {
            return;
        }
        featureSnapshots.add(snapshot);
        snapshot.setUser(this);
    }

    public void removeFeatureSnapshot(ClientFeatureSnapshot snapshot) {
        if (snapshot == null) {
            return;
        }
        featureSnapshots.remove(snapshot);
        if (snapshot.getUser() == this) {
            snapshot.setUser(null);
        }
    }

    public void addCashbackSelection(ClientCashbackSelection selection) {
        if (selection == null) {
            return;
        }
        cashbackSelections.add(selection);
        selection.setUser(this);
    }

    public void removeCashbackSelection(ClientCashbackSelection selection) {
        if (selection == null) {
            return;
        }
        cashbackSelections.remove(selection);
        if (selection.getUser() == this) {
            selection.setUser(null);
        }
    }

    public void addSpendEvent(CashbackSpendEvent spendEvent) {
        if (spendEvent == null) {
            return;
        }
        spendEvents.add(spendEvent);
        spendEvent.setUser(this);
    }

    public void removeSpendEvent(CashbackSpendEvent spendEvent) {
        if (spendEvent == null) {
            return;
        }
        spendEvents.remove(spendEvent);
        if (spendEvent.getUser() == this) {
            spendEvent.setUser(null);
        }
    }

    public void addCashbackProgress(ClientCashbackProgress progress) {
        if (progress == null) {
            return;
        }
        cashbackProgress.add(progress);
        progress.setUser(this);
    }

    public void removeCashbackProgress(ClientCashbackProgress progress) {
        if (progress == null) {
            return;
        }
        cashbackProgress.remove(progress);
        if (progress.getUser() == this) {
            progress.setUser(null);
        }
    }

    public void addTotalProgress(ClientTotalProgress progress) {
        if (progress == null) {
            return;
        }
        totalProgress.add(progress);
        progress.setUser(this);
    }

    public void removeTotalProgress(ClientTotalProgress progress) {
        if (progress == null) {
            return;
        }
        totalProgress.remove(progress);
        if (progress.getUser() == this) {
            progress.setUser(null);
        }
    }
}

