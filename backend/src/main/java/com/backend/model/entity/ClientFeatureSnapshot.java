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
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "client_feature_snapshots")
@Getter
@Setter
public class ClientFeatureSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "snapshot_id", nullable = false)
    private UUID snapshotId;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, foreignKey = @ForeignKey(name = "fk_snapshot_user"))
    @JsonIgnore
    private User user;

    @NotNull
    @Size(min = 7, max = 7)
    @Column(nullable = false, length = 7)
    private String period;

    @Size(max = 64)
    @Column(name = "feature_version", length = 64)
    private String featureVersion;

    @Column(name = "socdem_json", columnDefinition = "text")
    private String socdemJson;

    @Column(name = "behavior_json", columnDefinition = "text")
    private String behaviorJson;

    @Column(name = "category_facts_json", columnDefinition = "text")
    private String categoryFactsJson;

    @NotNull
    @Column(name = "snapshot_at", nullable = false)
    private LocalDateTime snapshotAt = LocalDateTime.now();
}
