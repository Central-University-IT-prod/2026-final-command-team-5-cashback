package com.backend.service.interfaces;

import com.backend.model.dto.AuditEventsResponse;
import org.springframework.stereotype.Service;

@Service
public interface AuditService {

    AuditEventsResponse searchAuditEvents(String period, String entityType);
}
