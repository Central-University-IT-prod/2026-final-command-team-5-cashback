package com.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Logs each HTTP request as a single structured log line (JSON when using logstash encoder)
 * for ingestion by ELK stack. Puts request_id in MDC and optionally in response header.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLoggingFilter extends OncePerRequestFilter {

    private static final String REQUEST_ID_HEADER = "X-Request-Id";
    private static final String MDC_REQUEST_ID = "request_id";
    private static final String MDC_HTTP_METHOD = "http_method";
    private static final String MDC_REQUEST_URI = "request_uri";
    private static final String MDC_RESPONSE_STATUS = "response_status";
    private static final String MDC_DURATION_MS = "duration_ms";
    private static final String MDC_USER_AGENT = "user_agent";
    private static final String MDC_REMOTE_ADDR = "remote_addr";

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(RequestLoggingFilter.class);

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String requestId = request.getHeader(REQUEST_ID_HEADER);
        if (requestId == null || requestId.isBlank()) {
            requestId = UUID.randomUUID().toString();
        }
        response.setHeader(REQUEST_ID_HEADER, requestId);

        MDC.put(MDC_REQUEST_ID, requestId);
        MDC.put(MDC_HTTP_METHOD, request.getMethod());
        MDC.put(MDC_REQUEST_URI, request.getRequestURI());
        String queryString = request.getQueryString();
        if (queryString != null && !queryString.isBlank()) {
            MDC.put("query_string", queryString);
        }
        MDC.put(MDC_USER_AGENT, nullToEmpty(request.getHeader("User-Agent")));
        MDC.put(MDC_REMOTE_ADDR, nullToEmpty(request.getRemoteAddr()));

        long startNanos = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000;
            MDC.put(MDC_RESPONSE_STATUS, String.valueOf(response.getStatus()));
            MDC.put(MDC_DURATION_MS, String.valueOf(durationMs));
            log.info("http_request");
            clearMdc();
        }
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }

    private static void clearMdc() {
        MDC.remove(MDC_REQUEST_ID);
        MDC.remove(MDC_HTTP_METHOD);
        MDC.remove(MDC_REQUEST_URI);
        MDC.remove("query_string");
        MDC.remove(MDC_RESPONSE_STATUS);
        MDC.remove(MDC_DURATION_MS);
        MDC.remove(MDC_USER_AGENT);
        MDC.remove(MDC_REMOTE_ADDR);
    }
}
