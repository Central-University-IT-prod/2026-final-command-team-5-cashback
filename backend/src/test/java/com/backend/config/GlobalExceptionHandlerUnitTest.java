package com.backend.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Path;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.HttpInputMessage;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerUnitTest {

    private GlobalExceptionHandler handler;
    private HttpServletRequest request;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
        request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/v1/test");
    }

    @Test
    void handleConstraintViolation_returns400WithFieldErrors() {
        @SuppressWarnings("unchecked")
        ConstraintViolation<Object> violation = mock(ConstraintViolation.class);
        Path path = mock(Path.class);
        when(path.toString()).thenReturn("request.period");
        when(violation.getPropertyPath()).thenReturn(path);
        when(violation.getMessage()).thenReturn("must not be blank");
        when(violation.getInvalidValue()).thenReturn("");
        ConstraintViolationException ex = new ConstraintViolationException("validation failed", Set.of(violation));

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleConstraintViolation(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.BAD_REQUEST, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("VALIDATION_ERROR", result.getBody().getCode());
        assertNotNull(result.getBody().getFieldErrors());
        assertEquals(1, result.getBody().getFieldErrors().size());
        assertEquals("period", result.getBody().getFieldErrors().get(0).getField());
    }

    @Test
    void handleConstraintViolation_pathWithoutDot_usesFullPathAsFieldName() {
        @SuppressWarnings("unchecked")
        ConstraintViolation<Object> violation = mock(ConstraintViolation.class);
        Path path = mock(Path.class);
        when(path.toString()).thenReturn("period");
        when(violation.getPropertyPath()).thenReturn(path);
        when(violation.getMessage()).thenReturn("invalid");
        when(violation.getInvalidValue()).thenReturn(null);
        ConstraintViolationException ex = new ConstraintViolationException("validation failed", Set.of(violation));

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleConstraintViolation(ex, request);

        assertNotNull(result);
        assertEquals(1, result.getBody().getFieldErrors().size());
        assertEquals("period", result.getBody().getFieldErrors().get(0).getField());
    }

    @Test
    void handleBadJson_returns400() {
        HttpMessageNotReadableException ex = new HttpMessageNotReadableException("bad json", (HttpInputMessage) null);

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleBadJson(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.BAD_REQUEST, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("BAD_REQUEST", result.getBody().getCode());
    }

    @Test
    void handleMissingRequestParameter_returns400() {
        MissingServletRequestParameterException ex = new MissingServletRequestParameterException("period", "String");

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleMissingRequestParameter(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.BAD_REQUEST, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("BAD_REQUEST", result.getBody().getCode());
        assertNotNull(result.getBody().getMessage());
    }

    @Test
    void handleTypeMismatch_returns400() {
        MethodArgumentTypeMismatchException ex = new MethodArgumentTypeMismatchException(
                "invalid", String.class, "period", null, null);

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleTypeMismatch(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.BAD_REQUEST, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("BAD_REQUEST", result.getBody().getCode());
    }

    @Test
    void handleResponseStatus_withReason_returnsStatusCode() {
        ResponseStatusException ex = new ResponseStatusException(HttpStatus.CONFLICT, "Conflict reason");

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleResponseStatus(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.CONFLICT, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("Conflict reason", result.getBody().getMessage());
    }

    @Test
    void handleResponseStatus_nullReason_usesDefaultMessage() {
        ResponseStatusException ex = new ResponseStatusException(HttpStatus.NOT_FOUND);

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleResponseStatus(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.NOT_FOUND, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("Request failed", result.getBody().getMessage());
    }

    @Test
    void handleDataIntegrity_returns409() {
        DataIntegrityViolationException ex = new DataIntegrityViolationException("duplicate key");

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleDataIntegrity(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.CONFLICT, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("CONFLICT", result.getBody().getCode());
    }

    @Test
    void handleUnexpected_returns500() {
        Exception ex = new RuntimeException("unexpected");

        ResponseEntity<com.backend.model.dto.ApiError> result = handler.handleUnexpected(ex, request);

        assertNotNull(result);
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, result.getStatusCode());
        assertNotNull(result.getBody());
        assertEquals("INTERNAL_ERROR", result.getBody().getCode());
    }
}
