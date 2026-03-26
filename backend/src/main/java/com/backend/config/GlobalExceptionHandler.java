package com.backend.config;

import com.backend.model.dto.ApiError;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
        List<ApiError.FieldError> fieldErrors = ex.getBindingResult().getFieldErrors().stream()
                .map(this::mapFieldError)
                .toList();

        ApiError base = baseError("VALIDATION_ERROR", "Validation failed", request);
        ApiError body = ApiError.builder()
                .code(base.getCode())
                .message(base.getMessage())
                .traceId(base.getTraceId())
                .timestamp(base.getTimestamp())
                .path(base.getPath())
                .details(base.getDetails())
                .fieldErrors(fieldErrors)
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiError> handleConstraintViolation(ConstraintViolationException ex, HttpServletRequest request) {
        List<ApiError.FieldError> fieldErrors = ex.getConstraintViolations().stream()
                .map(this::mapConstraintViolation)
                .toList();

        ApiError base = baseError("VALIDATION_ERROR", "Validation failed for request parameters", request);
        ApiError body = ApiError.builder()
                .code(base.getCode())
                .message(base.getMessage())
                .traceId(base.getTraceId())
                .timestamp(base.getTimestamp())
                .path(base.getPath())
                .details(base.getDetails())
                .fieldErrors(fieldErrors)
                .build();

        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleBadJson(HttpMessageNotReadableException ex, HttpServletRequest request) {
        ApiError body = baseError("BAD_REQUEST", "Malformed JSON request", request);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiError> handleMissingRequestParameter(MissingServletRequestParameterException ex,
                                                                  HttpServletRequest request) {
        ApiError body = baseError("BAD_REQUEST",
                "Missing required request parameter: " + ex.getParameterName(),
                request);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex, HttpServletRequest request) {
        String expectedType = ex.getRequiredType() != null ? ex.getRequiredType().getSimpleName() : "required type";
        ApiError body = baseError("BAD_REQUEST",
                "Invalid value for parameter '" + ex.getName() + "', expected " + expectedType,
                request);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiError> handleResponseStatus(ResponseStatusException ex, HttpServletRequest request) {
        String reason = ex.getReason();
        ApiError body = baseError(ex.getStatusCode().toString(), reason != null ? reason : "Request failed", request);
        return ResponseEntity.status(ex.getStatusCode()).body(body);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> handleDataIntegrity(DataIntegrityViolationException ex, HttpServletRequest request) {
        // Common for unique constraint violations during registration
        ApiError body = baseError("CONFLICT", "Conflict", request);
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest request) {
        ApiError body = baseError("INTERNAL_ERROR", "Unexpected server error", request);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }

    private ApiError baseError(String code, String message, HttpServletRequest request) {
        return ApiError.builder()
                .code(code)
                .message(message)
                .traceId(UUID.randomUUID().toString())
                .timestamp(OffsetDateTime.now())
                .path(request.getRequestURI())
                .build();
    }

    private ApiError.FieldError mapFieldError(FieldError fe) {
        return ApiError.FieldError.builder()
                .field(fe.getField())
                .issue(fe.getDefaultMessage())
                .rejectedValue(fe.getRejectedValue())
                .build();
    }

    private ApiError.FieldError mapConstraintViolation(ConstraintViolation<?> violation) {
        return ApiError.FieldError.builder()
                .field(extractFieldName(violation))
                .issue(violation.getMessage())
                .rejectedValue(violation.getInvalidValue())
                .build();
    }

    private String extractFieldName(ConstraintViolation<?> violation) {
        String rawPath = violation.getPropertyPath() == null ? "" : violation.getPropertyPath().toString();
        int lastDotIndex = rawPath.lastIndexOf('.');
        if (lastDotIndex >= 0 && lastDotIndex + 1 < rawPath.length()) {
            return rawPath.substring(lastDotIndex + 1);
        }
        return rawPath;
    }
}

