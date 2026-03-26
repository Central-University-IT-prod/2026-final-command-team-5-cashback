package com.backend.controller;

import com.backend.model.dto.CashbackProgressItemResponse;
import com.backend.model.dto.ProgressTotalsResponse;
import com.backend.model.dto.SpendEventResponse;
import com.backend.model.dto.SpendResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.impl.JwtService;
import com.backend.service.interfaces.SpendService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SpendControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SpendService spendService;

    @MockitoBean
    private AuthorizationService authorizationService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void spendInCashback_validUser_returns200() throws Exception {
        UUID cashbackId = UUID.randomUUID();
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setRole(UserRole.USER);
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);
        SpendResponse response = SpendResponse.builder()
                .event(SpendEventResponse.builder()
                        .cashbackId(cashbackId)
                        .period("2025-01")
                        .amountSpent(new BigDecimal("100.00"))
                        .build())
                .cashbackProgress(CashbackProgressItemResponse.builder().build())
                .totals(ProgressTotalsResponse.builder().totalSpent(BigDecimal.ZERO).totalSaved(BigDecimal.ZERO).spendOperations(0L).build())
                .build();
        when(spendService.spendInCashback(any(), any(), any(), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/cashbacks/" + cashbackId + "/spend")
                        .header("Authorization", "Bearer token")
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2025-01\",\"amountSpent\":100.50}"))
                .andExpect(status().isOk());
    }

    @Test
    void spendInCashback_adminUser_returns403() throws Exception {
        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setRole(UserRole.ADMIN);
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(admin.getId().toString());
        when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(admin);

        mockMvc.perform(post("/api/v1/cashbacks/" + UUID.randomUUID() + "/spend")
                        .header("Authorization", "Bearer token")
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2025-01\",\"amountSpent\":100.50}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void spendInCashback_invalidCashbackIdFormat_returns400() throws Exception {
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(UUID.randomUUID().toString());
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setRole(UserRole.USER);
        when(userRepository.findById(any())).thenReturn(Optional.of(user));

        mockMvc.perform(post("/api/v1/cashbacks/not-a-uuid/spend")
                        .header("Authorization", "Bearer token")
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2025-01\",\"amountSpent\":100.50}"))
                .andExpect(status().isBadRequest());
    }
}
