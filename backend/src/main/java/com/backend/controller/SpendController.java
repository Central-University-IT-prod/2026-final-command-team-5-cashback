package com.backend.controller;

import com.backend.model.dto.SpendRequest;
import com.backend.model.dto.SpendResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.interfaces.SpendService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/cashbacks")
@RequiredArgsConstructor
@Validated
public class SpendController {

    private final SpendService spendService;
    private final AuthorizationService authorizationService;

    @PostMapping("/{cashbackId}/spend")
    public SpendResponse spendInCashback(
            @PathVariable UUID cashbackId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader("Idempotency-Key") @Size(min = 8, max = 128) String idempotencyKey,
            @Valid @RequestBody SpendRequest request
    ) {
        User user = authorizationService.resolveUserFromAuthorization(authorization);
        if (user.getRole() != UserRole.USER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Endpoint is available only for USER role");
        }
        return spendService.spendInCashback(user.getId(), cashbackId, idempotencyKey, request);
    }
}
