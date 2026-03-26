package com.backend.service.impl;

import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthorizationServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthorizationService authorizationService;

    private final UUID userId = UUID.randomUUID();
    private final User user = new User();

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        user.setId(userId);
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);
    }

    @Test
    void resolveUserFromAuthorization_validToken_returnsUser() {
        when(jwtService.isTokenValid("valid-token")).thenReturn(true);
        when(jwtService.extractUserId("valid-token")).thenReturn(userId.toString());
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        User result = authorizationService.resolveUserFromAuthorization("Bearer valid-token");

        assertEquals(user, result);
        verify(userRepository).findById(userId);
    }

    @Test
    void resolveUserFromAuthorization_userNotFound_throws404() {
        when(jwtService.isTokenValid("valid-token")).thenReturn(true);
        when(jwtService.extractUserId("valid-token")).thenReturn(userId.toString());
        when(userRepository.findById(userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authorizationService.resolveUserFromAuthorization("Bearer valid-token"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.NOT_FOUND, ((ResponseStatusException) ex).getStatusCode()));
    }

    @Test
    void resolveUserFromAuthorization_invalidToken_throws401() {
        when(jwtService.isTokenValid("bad-token")).thenReturn(false);

        assertThatThrownBy(() -> authorizationService.resolveUserFromAuthorization("Bearer bad-token"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.UNAUTHORIZED, ((ResponseStatusException) ex).getStatusCode()));
    }

    @Test
    void resolveUserFromAuthorization_missingHeader_throws401() {
        assertThatThrownBy(() -> authorizationService.resolveUserFromAuthorization(null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.UNAUTHORIZED, ((ResponseStatusException) ex).getStatusCode()));
    }

    @Test
    void resolveUserFromAuthorization_emptyBearer_throws401() {
        assertThatThrownBy(() -> authorizationService.resolveUserFromAuthorization("Bearer "))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.UNAUTHORIZED, ((ResponseStatusException) ex).getStatusCode()));
    }
}
