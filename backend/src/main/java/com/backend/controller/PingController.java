package com.backend.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.swagger.v3.oas.annotations.security.SecurityRequirements;

@RestController
@RequestMapping("/api/v1")
public class PingController {

    @GetMapping("/ping")
    @SecurityRequirements()
    public ResponseEntity<String> ping(){
        return ResponseEntity.ok("pong");
    }
}
