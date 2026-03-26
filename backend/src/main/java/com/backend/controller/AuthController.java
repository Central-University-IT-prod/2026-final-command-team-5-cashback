package com.backend.controller;// AuthController.java


import com.backend.model.dto.AuthResponse;
import com.backend.model.dto.LoginRequest;
import com.backend.model.dto.RegisterRequest;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.repository.UserRepository;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.impl.JwtService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;



@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthorizationService authorizationService;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirements()
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already taken");
        }

        User user = new User();
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(UserRole.USER);

        User savedUser = userRepository.save(user);

        String token = jwtService.generateToken(savedUser);

        return AuthResponse.builder()
                .accessToken(token)
                .expiresIn(3600)
                .user(AuthResponse.UserResponse.fromEntity(savedUser))
                .build();
    }

    @PostMapping("/login")
    @SecurityRequirements()
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail()).orElse(null);
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        String token = jwtService.generateToken(user);

        AuthResponse response = AuthResponse.builder()
                .accessToken(token)
                .expiresIn(3600)
                .user(AuthResponse.UserResponse.fromEntity(user))
                .build();

        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    public AuthResponse.UserResponse getMe(
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        User user = authorizationService.resolveUserFromAuthorization(authorization);
        return AuthResponse.UserResponse.fromEntity(user);
    }
}