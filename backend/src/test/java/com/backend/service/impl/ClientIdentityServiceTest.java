package com.backend.service.impl;

import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ClientIdentityServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private ClientIdentityService clientIdentityService;

    @Test
    void resolveClient_foundUserWithUserRole_returnsUser() {
        UUID clientId = UUID.randomUUID();
        User user = new User();
        user.setId(clientId);
        user.setRole(UserRole.USER);
        when(userRepository.findById(clientId)).thenReturn(Optional.of(user));

        User result = clientIdentityService.resolveClient(clientId);

        assertEquals(user, result);
    }

    @Test
    void resolveClient_userNotFound_throws404() {
        UUID clientId = UUID.randomUUID();
        when(userRepository.findById(clientId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> clientIdentityService.resolveClient(clientId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.NOT_FOUND, ((ResponseStatusException) ex).getStatusCode()));
    }

    @Test
    void resolveClient_userWithAdminRole_throws400() {
        UUID clientId = UUID.randomUUID();
        User admin = new User();
        admin.setId(clientId);
        admin.setRole(UserRole.ADMIN);
        when(userRepository.findById(clientId)).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> clientIdentityService.resolveClient(clientId))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertEquals(HttpStatus.BAD_REQUEST, ((ResponseStatusException) ex).getStatusCode()));
    }
}
