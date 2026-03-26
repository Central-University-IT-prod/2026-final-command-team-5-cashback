package com.backend.controller;

import com.backend.model.dto.CashbackBudgetResponse;
import com.backend.model.dto.CashbackBudgetUpsertRequest;
import com.backend.model.dto.CashbackCreateRequest;
import com.backend.model.dto.CashbackListResponse;
import com.backend.model.dto.CashbackPatchRequest;
import com.backend.model.dto.CashbackResponse;
import com.backend.model.dto.CashbackStatsResponse;
import com.backend.model.dto.CashbackStatusChangeRequest;
import com.backend.model.dto.CategoryMeanScoreItemResponse;
import com.backend.model.enums.CashbackStatus;
import com.backend.service.interfaces.CashbackAdminService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/cashbacks")
@RequiredArgsConstructor
@Validated
public class AdminCashbackController {

    private final CashbackAdminService cashbackAdminService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CashbackResponse createCashback(@Valid @RequestBody CashbackCreateRequest request) {
        return cashbackAdminService.createCashback(request);
    }

    @GetMapping
    public CashbackListResponse listCashbacks(
            @RequestParam(value = "period", required = false) @Pattern(regexp = "^\\d{4}-\\d{2}$") String period,
            @RequestParam(value = "status", required = false) CashbackStatus status
    ) {
        return cashbackAdminService.listCashbacks(period, status);
    }

    @GetMapping("/{cashbackId}")
    public CashbackResponse getCashback(@PathVariable UUID cashbackId) {
        return cashbackAdminService.getCashback(cashbackId);
    }

    @PutMapping("/{cashbackId}")
    public CashbackResponse updateCashback(
            @PathVariable UUID cashbackId,
            @Valid @RequestBody CashbackPatchRequest request
    ) {
        return cashbackAdminService.updateCashback(cashbackId, request);
    }

    @PostMapping("/{cashbackId}/status")
    public CashbackResponse changeCashbackStatus(
            @PathVariable UUID cashbackId,
            @Valid @RequestBody CashbackStatusChangeRequest request
    ) {
        return cashbackAdminService.changeCashbackStatus(cashbackId, request);
    }

    @PutMapping("/{cashbackId}/budget")
    public CashbackBudgetResponse upsertCashbackBudget(
            @PathVariable UUID cashbackId,
            @Valid @RequestBody CashbackBudgetUpsertRequest request
    ) {
        return cashbackAdminService.upsertCashbackBudget(cashbackId, request);
    }

    @GetMapping("/{cashbackId}/stats")
    public CashbackStatsResponse getCashbackStats(
            @PathVariable UUID cashbackId,
            @RequestParam(value = "period", required = false) @Pattern(regexp = "^\\d{4}-\\d{2}$") String period
    ) {
        return cashbackAdminService.getCashbackStats(cashbackId, period);
    }

    @GetMapping("/category-mean-scores")
    public List<CategoryMeanScoreItemResponse> getCategoryMeanScores() {
        return cashbackAdminService.getCategoryMeanScores();
    }
}
