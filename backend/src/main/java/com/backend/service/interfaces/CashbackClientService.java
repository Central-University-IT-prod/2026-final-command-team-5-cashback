package com.backend.service.interfaces;

import com.backend.model.dto.PersonalizedCashbacksResponse;
import com.backend.model.dto.SelectCashbacksRequest;
import com.backend.model.dto.SelectionResponse;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public interface CashbackClientService {

    PersonalizedCashbacksResponse getCashbacks(UUID clientId, String period);

    SelectionResponse selectCashbacks(UUID clientId, String idempotencyKey, SelectCashbacksRequest request);

    SelectionResponse getSelectedCashbacks(UUID clientId, String period);
}
