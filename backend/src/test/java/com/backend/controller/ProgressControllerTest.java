package com.backend.controller;

import com.backend.model.dto.ProgressResponse;
import com.backend.model.dto.ProgressTotalsResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.impl.JwtService;
import com.backend.service.interfaces.ProgressService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProgressControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ProgressService progressService;

    @MockitoBean
    private AuthorizationService authorizationService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void getProgress_validUser_returns200() throws Exception {
        UUID clientId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        user.setRole(UserRole.USER);
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);
        ProgressResponse response = ProgressResponse.builder()
                .clientId(clientId)
                .period("2025-01")
                .totals(ProgressTotalsResponse.builder()
                        .totalSpent(BigDecimal.ZERO)
                        .totalSaved(BigDecimal.ZERO)
                        .spendOperations(0L)
                        .build())
                .items(List.of())
                .build();
        when(progressService.getProgress(clientId, "2025-01")).thenReturn(response);

        mockMvc.perform(get("/api/v1/progress")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("2025-01"))
                .andExpect(jsonPath("$.totals.spendOperations").value(0));
    }

    @Test
    void getProgress_adminUser_returns403() throws Exception {
        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setRole(UserRole.ADMIN);
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(admin.getId().toString());
        when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(admin);

        mockMvc.perform(get("/api/v1/progress")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isForbidden());
    }

    @Test
    void getProgress_missingPeriod_returns400() throws Exception {
        when(jwtService.isTokenValid(any())).thenReturn(true);
        UUID uid = UUID.randomUUID();
        when(jwtService.extractUserId(any())).thenReturn(uid.toString());
        User user = new User();
        user.setId(uid);
        user.setRole(UserRole.USER);
        when(userRepository.findById(uid)).thenReturn(Optional.of(user));

        mockMvc.perform(get("/api/v1/progress")
                        .header("Authorization", "Bearer token"))
                .andExpect(status().isBadRequest());
    }
}
