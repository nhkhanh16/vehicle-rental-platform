package com.nhkhanh.backend.service;

import com.nhkhanh.backend.dto.GoogleLoginRequest;
import com.nhkhanh.backend.dto.LoginRequest;
import com.nhkhanh.backend.dto.LoginResponse;
import com.nhkhanh.backend.dto.RegisterRequest;
import com.nhkhanh.backend.dto.UserResponse;
import com.nhkhanh.backend.entity.Account;
import com.nhkhanh.backend.entity.AuthProvider;
import com.nhkhanh.backend.entity.Role;
import com.nhkhanh.backend.entity.User;
import com.nhkhanh.backend.entity.UserAuthProvider;
import com.nhkhanh.backend.entity.UserRole;
import com.nhkhanh.backend.entity.UserStatus;
import com.nhkhanh.backend.exception.DuplicateResourceException;
import com.nhkhanh.backend.repository.AccountRepository;
import com.nhkhanh.backend.repository.RoleRepository;
import com.nhkhanh.backend.repository.UserAuthProviderRepository;
import com.nhkhanh.backend.repository.UserRepository;
import com.nhkhanh.backend.security.GoogleTokenVerifier;
import com.nhkhanh.backend.security.GoogleUserInfo;
import com.nhkhanh.backend.security.JwtService;
import com.nhkhanh.backend.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserAuthProviderRepository userAuthProviderRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final GoogleTokenVerifier googleTokenVerifier;

    @Transactional
    public UserResponse register(RegisterRequest request) {
        if (!request.password().equals(request.confirmPassword())) {
            throw new IllegalArgumentException("Password and confirm password do not match");
        }
        validatePasswordLength(request.password());

        UserRole requestedRole = request.role() == null ? UserRole.RENTER : request.role();
        if (requestedRole != UserRole.RENTER && requestedRole != UserRole.HOST) {
            throw new IllegalArgumentException("Registration role must be RENTER or HOST");
        }

        if (accountRepository.existsByPhone(request.phone())) {
            throw new DuplicateResourceException("Phone number is already registered");
        }

        Account account = new Account(request.phone(), passwordEncoder.encode(request.password()));
        User user = new User(account, request.fullName(), null, null);
        user.addRole(requireRole(UserRole.RENTER));
        if (requestedRole == UserRole.HOST) {
            user.addRole(requireRole(UserRole.HOST));
        }

        try {
            accountRepository.save(account);
            return UserResponse.fromEntity(userRepository.saveAndFlush(user));
        } catch (DataIntegrityViolationException ex) {
            if (isUniqueViolation(ex)) {
                throw new DuplicateResourceException("Phone number is already registered");
            }
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        User user = authenticateLocal(request);
        if (isInternalUser(user)) {
            throw new AccessDeniedException("Internal accounts must sign in at the admin portal");
        }
        return buildLoginResponse(user);
    }

    @Transactional(readOnly = true)
    public LoginResponse loginAdmin(LoginRequest request) {
        User user = authenticateLocal(request);
        if (!isInternalUser(user)) {
            throw new AccessDeniedException("Only admin or staff accounts can sign in here");
        }
        return buildLoginResponse(user);
    }

    @Transactional
    public LoginResponse loginWithGoogle(GoogleLoginRequest request) {
        GoogleUserInfo googleUser = googleTokenVerifier.verifyIdToken(request.idToken());
        String email = googleUser.email().strip().toLowerCase(Locale.ROOT);

        User user = userAuthProviderRepository
                .findByProviderAndProviderUserId(AuthProvider.GOOGLE, googleUser.subject())
                .map(existingProvider -> resolveExistingGoogleUser(existingProvider, email, googleUser))
                .orElseGet(() -> createGoogleUser(googleUser, email));

        return buildLoginResponse(user);
    }

    private User authenticateLocal(LoginRequest request) {
        validatePasswordLength(request.password());
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.phone(), request.password())
        );
        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        return principal.user();
    }

    private User resolveExistingGoogleUser(UserAuthProvider provider, String email, GoogleUserInfo googleUser) {
        Account account = provider.getAccount();
        if (account.getStatus() != UserStatus.ACTIVE) {
            throw new DisabledException("Account is not active");
        }
        User user = account.getUser();
        if (user == null) {
            throw new IllegalStateException("Google account is missing user profile");
        }
        if (isInternalUser(user)) {
            throw new AccessDeniedException("Internal accounts cannot sign in with Google");
        }

        if (!email.equals(provider.getEmail())) {
            provider.updateEmail(email);
        }
        String updatedEmail = (user.getContactEmail() == null || user.getContactEmail().isBlank())
                ? email
                : user.getContactEmail();
        String updatedAvatar = (googleUser.avatarUrl() != null && !googleUser.avatarUrl().isBlank())
                ? googleUser.avatarUrl()
                : user.getAvatarUrl();
        user.updateProfile(user.getFullName(), updatedEmail, updatedAvatar);
        return user;
    }

    private User createGoogleUser(GoogleUserInfo googleUser, String email) {
        Account account = new Account(null, null);
        UserAuthProvider provider = new UserAuthProvider(AuthProvider.GOOGLE, googleUser.subject(), email);
        account.addAuthProvider(provider);

        String displayName = (googleUser.fullName() == null || googleUser.fullName().isBlank())
                ? email.substring(0, email.indexOf('@'))
                : googleUser.fullName().strip();
        String avatarUrl = (googleUser.avatarUrl() == null || googleUser.avatarUrl().isBlank())
                ? null
                : googleUser.avatarUrl().strip();

        User user = new User(account, displayName, email, avatarUrl);
        user.addRole(requireRole(UserRole.RENTER));

        try {
            accountRepository.save(account);
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            if (isUniqueViolation(ex)) {
                throw new DuplicateResourceException("Google account is already linked");
            }
            throw ex;
        }
    }

    private LoginResponse buildLoginResponse(User user) {
        return new LoginResponse(
                jwtService.generateToken(user.getId()),
                "Bearer",
                UserResponse.fromEntity(user)
        );
    }

    private Role requireRole(UserRole role) {
        return roleRepository.findByName(role.name())
                .orElseThrow(() -> new IllegalStateException("Missing role in database: " + role.name()));
    }

    private boolean isInternalUser(User user) {
        return user.hasRole(UserRole.ADMIN) || user.hasRole(UserRole.STAFF);
    }

    private boolean isUniqueViolation(DataIntegrityViolationException ex) {
        return ex.getMostSpecificCause() instanceof SQLException sqlException
                && "23505".equals(sqlException.getSQLState());
    }

    private void validatePasswordLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password must not exceed 72 bytes");
        }
    }
}
