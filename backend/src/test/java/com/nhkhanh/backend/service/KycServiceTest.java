package com.nhkhanh.backend.service;

import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserDocument;
import com.nhkhanh.backend.repository.UserDocumentRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class KycServiceTest {
    @Mock
    private UserRepository users;
    @Mock
    private UserDocumentRepository documents;
    @Mock
    private KycImageStorage images;
    @Mock
    private NotificationService notifications;
    @InjectMocks
    private KycService service;

    @Test
    void hidesAnotherUsersKycImageFromNonAdminRequesters() throws Exception {
        UserDocument document = org.mockito.Mockito.mock(UserDocument.class);
        User owner = org.mockito.Mockito.mock(User.class);
        when(documents.findWithUsersById(25L)).thenReturn(Optional.of(document));
        when(document.getUser()).thenReturn(owner);
        when(owner.getId()).thenReturn(7L);

        assertThrows(ResourceNotFoundException.class, () -> service.loadImage(8L, false, 25L, "front"));
        verify(images, never()).load(org.mockito.ArgumentMatchers.anyString());
    }
}
