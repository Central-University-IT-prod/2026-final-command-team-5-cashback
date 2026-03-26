package com.backend.service.interfaces;

import com.backend.model.dto.ProgressResponse;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public interface ProgressService {

    ProgressResponse getProgress(UUID clientId, String period);
}
