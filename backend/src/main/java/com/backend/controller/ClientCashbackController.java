package com.backend.controller;

import com.backend.model.dto.PersonalizedCashbacksResponse;
import com.backend.model.dto.SelectCashbacksRequest;
import com.backend.model.dto.SelectionResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.interfaces.CashbackClientService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
@RestController
@RequestMapping("/api/v1/cashbacks")
@RequiredArgsConstructor
@Validated
public class ClientCashbackController {

    private final CashbackClientService cashbackClientService;
    private final AuthorizationService authorizationService;

    @GetMapping
    public PersonalizedCashbacksResponse getCashbacks(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("period") @Pattern(regexp = "^\\d{4}-\\d{2}$") String period
    ) {
        User user = resolveClientFromToken(authorization);
        return cashbackClientService.getCashbacks(user.getId(), period);
    }

    @PostMapping("/selection")
    public SelectionResponse selectCashbacks(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestHeader("Idempotency-Key") @Size(min = 8, max = 128) String idempotencyKey,
            @Valid @RequestBody SelectCashbacksRequest request
    ) {
        User user = resolveClientFromToken(authorization);
        return cashbackClientService.selectCashbacks(user.getId(), idempotencyKey, request);
    }

    @GetMapping("/selection")
    public SelectionResponse getSelectedCashbacks(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("period") @Pattern(regexp = "^\\d{4}-\\d{2}$") String period
    ) {
        User user = resolveClientFromToken(authorization);
        return cashbackClientService.getSelectedCashbacks(user.getId(), period);
    }

    private User resolveClientFromToken(String authorization) {
        User user = authorizationService.resolveUserFromAuthorization(authorization);
        if (user.getRole() != UserRole.USER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Endpoint is available only for USER role");
        }
        return user;
    }
}
