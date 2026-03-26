package com.backend.service.impl;

import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceTest {

    private static final String SECRET = "";

    private JwtService jwtService;
    private User user;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "secret", SECRET);
        user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);
    }

    @Test
    void generateToken_returnsNonEmptyToken() {
        String token = jwtService.generateToken(user);
        assertNotNull(token);
        assertFalse(token.isEmpty());
    }

    @Test
    void extractUserId_returnsUserIdFromToken() {
        String token = jwtService.generateToken(user);
        String extracted = jwtService.extractUserId(token);
        assertEquals(user.getId().toString(), extracted);
    }

    @Test
    void extractRole_returnsRoleFromToken() {
        String token = jwtService.generateToken(user);
        String role = jwtService.extractRole(token);
        assertEquals(UserRole.USER.name(), role);
    }

    @Test
    void isTokenValid_validToken_returnsTrue() {
        String token = jwtService.generateToken(user);
        assertTrue(jwtService.isTokenValid(token));
    }

    @Test
    void isTokenValid_invalidToken_returnsFalse() {
        assertFalse(jwtService.isTokenValid("invalid.token.here"));
    }
}
