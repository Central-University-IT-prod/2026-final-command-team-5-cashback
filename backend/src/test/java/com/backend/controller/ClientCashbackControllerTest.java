package com.backend.controller;

import com.backend.model.dto.PersonalizedCashbacksResponse;
import com.backend.model.dto.SelectionResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.impl.JwtService;
import com.backend.service.interfaces.CashbackClientService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ClientCashbackControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private CashbackClientService cashbackClientService;

    @MockitoBean
    private AuthorizationService authorizationService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    private User clientUser() {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail("client@example.com");
        u.setRole(UserRole.USER);
        return u;
    }

    @Test
    void getCashbacks_validUser_returns200() throws Exception {
        User user = clientUser();
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);
        PersonalizedCashbacksResponse response = PersonalizedCashbacksResponse.builder()
                .clientId(user.getId())
                .period("2025-01")
                .items(java.util.List.of())
                .build();
        when(cashbackClientService.getCashbacks(eq(user.getId()), eq("2025-01"))).thenReturn(response);

        mockMvc.perform(get("/api/v1/cashbacks")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("2025-01"));
    }

    @Test
    void getCashbacks_adminUser_returns403() throws Exception {
        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setRole(UserRole.ADMIN);
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(admin.getId().toString());
        when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(admin);

        mockMvc.perform(get("/api/v1/cashbacks")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isForbidden());
    }

    @Test
    void selectCashbacks_validRequest_returns200() throws Exception {
        User user = clientUser();
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);
        SelectionResponse response = SelectionResponse.builder()
                .period("2025-01")
                .recommendationSessionId(UUID.randomUUID())
                .items(java.util.List.of())
                .build();
        when(cashbackClientService.selectCashbacks(any(), any(), any())).thenReturn(response);

        mockMvc.perform(post("/api/v1/cashbacks/selection")
                        .header("Authorization", "Bearer token")
                        .header("Idempotency-Key", "")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2025-01\",\"recommendationSessionId\":\"550e8400-e29b-41d4-a716-446655440000\",\"cashbackIds\":[\"550e8400-e29b-41d4-a716-446655440001\"]}"))
                .andExpect(status().isOk());
    }

    @Test
    void getSelectedCashbacks_validUser_returns200() throws Exception {
        User user = clientUser();
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);
        SelectionResponse response = SelectionResponse.builder()
                .period("2025-01")
                .recommendationSessionId(UUID.randomUUID())
                .items(java.util.List.of())
                .build();
        when(cashbackClientService.getSelectedCashbacks(user.getId(), "2025-01")).thenReturn(response);

        mockMvc.perform(get("/api/v1/cashbacks/selection")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isOk());
    }

    @Test
    void getCashbacks_invalidPeriodFormat_returns400() throws Exception {
        User user = clientUser();
        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authorizationService.resolveUserFromAuthorization("Bearer token")).thenReturn(user);

        mockMvc.perform(get("/api/v1/cashbacks")
                        .header("Authorization", "Bearer token")
                        .param("period", "invalid"))
                .andExpect(status().isBadRequest());
    }
}
