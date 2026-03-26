package com.backend.service.interfaces;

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
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public interface CashbackAdminService {

    CashbackResponse createCashback(CashbackCreateRequest request);

    CashbackListResponse listCashbacks(String period, CashbackStatus status);

    CashbackResponse getCashback(UUID cashbackId);

    CashbackResponse updateCashback(UUID cashbackId, CashbackPatchRequest request);

    CashbackResponse changeCashbackStatus(UUID cashbackId, CashbackStatusChangeRequest request);

    CashbackBudgetResponse upsertCashbackBudget(UUID cashbackId, CashbackBudgetUpsertRequest request);

    CashbackStatsResponse getCashbackStats(UUID cashbackId, String period);

    List<CategoryMeanScoreItemResponse> getCategoryMeanScores();
}
