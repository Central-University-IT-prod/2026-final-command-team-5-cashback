package com.backend.model.entity;

import com.backend.model.enums.UserRole;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UserTest {

    @Test
    void addFeatureSnapshot_addsToCollectionAndSetsBidirectionalRef() {
        User user = new User();
        user.setId(UUID.randomUUID());
        ClientFeatureSnapshot snapshot = new ClientFeatureSnapshot();
        snapshot.setSnapshotId(UUID.randomUUID());

        user.addFeatureSnapshot(snapshot);

        assertTrue(user.getFeatureSnapshots().contains(snapshot));
        assertEquals(user, snapshot.getUser());
    }

    @Test
    void addFeatureSnapshot_null_doesNothing() {
        User user = new User();
        user.addFeatureSnapshot(null);
        assertTrue(user.getFeatureSnapshots().isEmpty());
    }

    @Test
    void removeFeatureSnapshot_removesAndClearsRef() {
        User user = new User();
        user.setId(UUID.randomUUID());
        ClientFeatureSnapshot snapshot = new ClientFeatureSnapshot();
        snapshot.setUser(user);
        user.getFeatureSnapshots().add(snapshot);

        user.removeFeatureSnapshot(snapshot);

        assertFalse(user.getFeatureSnapshots().contains(snapshot));
        assertNull(snapshot.getUser());
    }

    @Test
    void removeFeatureSnapshot_null_doesNothing() {
        User user = new User();
        user.getFeatureSnapshots().add(new ClientFeatureSnapshot());
        user.removeFeatureSnapshot(null);
        assertEquals(1, user.getFeatureSnapshots().size());
    }

    @Test
    void onCreate_setsCreatedAtAndUpdatedAt() {
        User user = new User();
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);
        user.setPassword("encoded");
        user.onCreate();
        assertNotNull(user.getCreatedAt());
        assertNotNull(user.getUpdatedAt());
        assertEquals(user.getCreatedAt(), user.getUpdatedAt());
    }

    @Test
    void onUpdate_setsUpdatedAt() {
        User user = new User();
        user.setEmail("u@example.com");
        user.setRole(UserRole.USER);
        user.setPassword("encoded");
        user.setCreatedAt(java.time.LocalDateTime.now().minusDays(1));
        user.onUpdate();
        assertNotNull(user.getUpdatedAt());
    }
}
