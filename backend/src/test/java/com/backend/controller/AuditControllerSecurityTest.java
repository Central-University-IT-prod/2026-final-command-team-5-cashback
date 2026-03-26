package com.backend.controller;

import com.backend.model.dto.AuditEventsResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import com.backend.service.impl.JwtService;
import com.backend.service.interfaces.AuditService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Optional;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuditControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuditService auditService;

    @MockitoBean
    private JwtService jwtService;

    @MockitoBean
    private UserRepository userRepository;

    @Test
    void searchAuditEvents_userRole_returns403() throws Exception {
        User user = new User();
        user.setId(UUID.randomUUID());
        user.setRole(UserRole.USER);

        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(user.getId().toString());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));

        mockMvc.perform(get("/api/v1/audit/events")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isForbidden());
    }

    @Test
    void searchAuditEvents_adminRole_returns200() throws Exception {
        User admin = new User();
        admin.setId(UUID.randomUUID());
        admin.setRole(UserRole.ADMIN);

        when(jwtService.isTokenValid(any())).thenReturn(true);
        when(jwtService.extractUserId(any())).thenReturn(admin.getId().toString());
        when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));
        when(auditService.searchAuditEvents(eq("2025-01"), eq(null)))
                .thenReturn(AuditEventsResponse.builder().items(java.util.List.of()).build());

        mockMvc.perform(get("/api/v1/audit/events")
                        .header("Authorization", "Bearer token")
                        .param("period", "2025-01"))
                .andExpect(status().isOk());
    }
}
