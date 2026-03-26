package com.backend.model.dto;


import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {

    private String accessToken;

    private Integer expiresIn;

    private UserResponse user;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserResponse {
        private UUID id;
        private String email;
        private UserRole role;

        public static UserResponse fromEntity(User entity) {
            return UserResponse.builder()
                    .id(entity.getId())
                    .email(entity.getEmail())
                    .role(entity.getRole())
                    .build();
        }
    }
}