package com.backend.model.dto;

import com.backend.model.enums.UserRole;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class CreateUserRequest {

    @JsonProperty(required = true)
    @Size(max = 254)
    private String email;

    @JsonProperty(required = true)
    @Size(min = 8, max = 72)
    @Pattern(
            regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$",
            message = "Password must contain at least one letter and one digit"
    )
    private String password;

    private UserRole role;
}
