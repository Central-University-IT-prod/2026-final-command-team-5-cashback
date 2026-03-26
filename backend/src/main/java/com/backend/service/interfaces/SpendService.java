package com.backend.service.interfaces;

import com.backend.model.dto.SpendRequest;
import com.backend.model.dto.SpendResponse;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public interface SpendService {

    SpendResponse spendInCashback(UUID clientId, UUID cashbackId, String idempotencyKey, SpendRequest request);
}
