package com.backend.model.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;
import lombok.Data;

@Data
public class LoginRequest {

    @JsonProperty(required = true)
    @Email
    @Size(max = 254)
    private String email;

    @JsonProperty(required = true)
    @Size(min = 8, max = 128)
    private String password;
}
