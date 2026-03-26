package com.backend.controller;

import com.backend.model.dto.AuditEventsResponse;
import com.backend.service.interfaces.AuditService;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit/events")
@RequiredArgsConstructor
@Validated
public class AuditController {

    private final AuditService auditService;

    @GetMapping
    public AuditEventsResponse searchAuditEvents(
            @RequestParam("period") @Pattern(regexp = "^\\d{4}-\\d{2}$") String period,
            @RequestParam(value = "entityType", required = false)
            @Pattern(regexp = "^(cashback|cashback_budget|client_selection|spend_event)$") String entityType
    ) {
        return auditService.searchAuditEvents(period, entityType);
    }
}
