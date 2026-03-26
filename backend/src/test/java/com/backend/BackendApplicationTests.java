package com.backend;

import com.backend.service.interfaces.AuditService;
import com.backend.service.interfaces.CashbackAdminService;
import com.backend.service.interfaces.CashbackClientService;
import com.backend.service.interfaces.ProgressService;
import com.backend.service.interfaces.SpendService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest
@ActiveProfiles("test")
class BackendApplicationTests {

    @MockitoBean
    private CashbackAdminService cashbackAdminService;

    @MockitoBean
    private CashbackClientService cashbackClientService;

    @MockitoBean
    private ProgressService progressService;

    @MockitoBean
    private AuditService auditService;

    @MockitoBean
    private SpendService spendService;

    @Test
    void contextLoads() {
    }

}
