package com.nhkhanh.backend.service;

import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.exception.BookingConflictException;
import com.nhkhanh.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminUserServiceTest {
    @Mock
    private UserRepository users;
    @Mock
    private NotificationService notifications;
    @InjectMocks
    private AdminUserService service;

    @Test
    void cannotSuspendTheLastActiveAdministrator() {
        User target = org.mockito.Mockito.mock(User.class);
        User actor = org.mockito.Mockito.mock(User.class);
        when(users.findLockedById(10L)).thenReturn(Optional.of(target));
        when(users.findLockedById(20L)).thenReturn(Optional.of(actor));
        when(actor.getStatus()).thenReturn(UserStatus.ACTIVE);
        when(actor.hasRole(UserRole.ADMIN)).thenReturn(true);
        when(target.hasRole(UserRole.ADMIN)).thenReturn(true);
        when(target.getStatus()).thenReturn(UserStatus.ACTIVE);
        when(users.countActiveWithRole(UserRole.ADMIN.name())).thenReturn(1L);

        assertThrows(BookingConflictException.class, () -> service.updateStatus(20L, 10L, UserStatus.SUSPENDED));
        verify(notifications, never()).create(any(), anyString(), anyString(), anyString(), anyString(), any());
    }
}
