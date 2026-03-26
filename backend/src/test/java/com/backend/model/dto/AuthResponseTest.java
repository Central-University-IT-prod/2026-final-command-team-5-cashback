package com.backend.model.dto;

import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class AuthResponseTest {

    @Test
    void userResponseFromEntity_mapsAllFields() {
        UUID id = UUID.randomUUID();
        User user = new User();
        user.setId(id);
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);

        AuthResponse.UserResponse response = AuthResponse.UserResponse.fromEntity(user);

        assertNotNull(response);
        assertEquals(id, response.getId());
        assertEquals("u@example.com", response.getEmail());
        assertEquals(UserRole.USER, response.getRole());
    }
}
