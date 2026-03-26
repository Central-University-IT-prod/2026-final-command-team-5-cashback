package com.backend.controller;

import com.backend.model.dto.ProgressResponse;
import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import com.backend.service.impl.AuthorizationService;
import com.backend.service.interfaces.ProgressService;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/progress")
@RequiredArgsConstructor
@Validated
public class ProgressController {

    private final ProgressService progressService;
    private final AuthorizationService authorizationService;

    @GetMapping
    public ProgressResponse getProgress(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("period") @Pattern(regexp = "^\\d{4}-\\d{2}$") String period
    ) {
        User user = authorizationService.resolveUserFromAuthorization(authorization);
        if (user.getRole() != UserRole.USER) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Endpoint is available only for USER role");
        }
        return progressService.getProgress(user.getId(), period);
    }
}
