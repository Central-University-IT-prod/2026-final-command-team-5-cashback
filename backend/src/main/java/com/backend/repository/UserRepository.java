package com.backend.repository;

import com.backend.model.entity.User;
import com.backend.model.enums.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    long countByRole(UserRole role);

    long countByRoleAndPartyRkIsNotNull(UserRole role);

    java.util.List<User> findByRoleAndPartyRkIsNull(UserRole role);
}
