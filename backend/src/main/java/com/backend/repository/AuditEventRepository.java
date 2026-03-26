package com.backend.repository;

import com.backend.model.entity.AuditEvent;
import com.backend.model.enums.AuditEntityType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AuditEventRepository extends JpaRepository<AuditEvent, UUID> {
    List<AuditEvent> findByEntityTypeOrderByCreatedAtDesc(AuditEntityType entityType);

    List<AuditEvent> findAllByOrderByCreatedAtDesc();
}
