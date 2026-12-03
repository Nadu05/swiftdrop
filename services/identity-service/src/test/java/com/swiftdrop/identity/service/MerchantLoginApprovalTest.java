package com.swiftdrop.identity.service;

import com.swiftdrop.identity.client.OrganizationApprovalClient;
import com.swiftdrop.identity.dto.AuthResponse;
import com.swiftdrop.identity.dto.LoginRequest;
import com.swiftdrop.identity.dto.MerchantApprovalStatusDto;
import com.swiftdrop.identity.entity.*;
import com.swiftdrop.identity.exception.MerchantApprovalException;
import com.swiftdrop.identity.repository.RefreshTokenRepository;
import com.swiftdrop.identity.repository.RoleRepository;
import com.swiftdrop.identity.repository.UserRepository;
import com.swiftdrop.identity.security.JwtService;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MerchantLoginApprovalTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private RoleRepository roleRepository;
    @Mock
    private RefreshTokenRepository refreshTokenRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;
    @Mock
    private OrganizationApprovalClient organizationApprovalClient;
    @Mock
    private HttpServletResponse response;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(
                userRepository, roleRepository, refreshTokenRepository, passwordEncoder, jwtService);
        authService.setOrganizationApprovalClient(organizationApprovalClient);
        ReflectionTestUtils.setField(authService, "cookieSecure", false);
        ReflectionTestUtils.setField(authService, "cookieSameSite", "Lax");
    }

    private User buildUser(String email, RoleName roleName, String orgId) {
        Role role = new Role(roleName);
        role.setRoleId(1L);
        User user = new User();
        user.setUserId(UUID.randomUUID());
        user.setFullName("Test User");
        user.setEmail(email);
        user.setPasswordHash("hashed");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setAuthProvider(AuthProvider.LOCAL);
        user.setOrganizationId(orgId);
        user.setRoles(Set.of(role));
        user.setCreatedAt(LocalDateTime.now());
        user.setUpdatedAt(LocalDateTime.now());
        return user;
    }

    private LoginRequest loginReq(String email) {
        LoginRequest req = new LoginRequest();
        req.setEmail(email);
        req.setPassword("Password123!");
        return req;
    }

    @Test
    @DisplayName("1. Newly registered PENDING merchant is blocked from login and no token is issued")
    void pendingMerchantLoginIsBlocked() {
        User user = buildUser("pending@shop.lk", RoleName.CUSTOMER, null);
        when(userRepository.findByEmail("pending@shop.lk")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Password123!", "hashed")).thenReturn(true);
        when(organizationApprovalClient.getMerchantApprovalStatus(user.getUserId().toString()))
                .thenReturn(Optional.of(new MerchantApprovalStatusDto(
                        "APP-2026-0820", "PENDING", false, "Shop LK", null, null, null)));

        assertThatThrownBy(() -> authService.login(loginReq("pending@shop.lk"), response))
                .isInstanceOf(MerchantApprovalException.class)
                .hasMessageContaining("awaiting Main Admin approval");

        verify(jwtService, never()).generateAccessToken(any(), any());
        verify(jwtService, never()).generateAccessToken(any(), any(), any(), any());
        verify(refreshTokenRepository).revokeAllByUser(user);
    }

    @Test
    @DisplayName("2. REJECTED merchant is blocked from login with rejection reason")
    void rejectedMerchantLoginIsBlockedWithReason() {
        User user = buildUser("rejected@shop.lk", RoleName.CUSTOMER, null);
        when(userRepository.findByEmail("rejected@shop.lk")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Password123!", "hashed")).thenReturn(true);
        when(organizationApprovalClient.getMerchantApprovalStatus(user.getUserId().toString()))
                .thenReturn(Optional.of(new MerchantApprovalStatusDto(
                        "APP-2026-0821", "REJECTED", false, "Shop LK",
                        "Invalid business registration certificate", null, null)));

        assertThatThrownBy(() -> authService.login(loginReq("rejected@shop.lk"), response))
                .isInstanceOf(MerchantApprovalException.class)
                .hasMessageContaining("Invalid business registration certificate")
                .satisfies(ex -> {
                    MerchantApprovalException mae = (MerchantApprovalException) ex;
                    assertThat(mae.getCode()).isEqualTo("MERCHANT_APPLICATION_REJECTED");
                    assertThat(mae.getRejectionReason()).isEqualTo("Invalid business registration certificate");
                });

        verify(jwtService, never()).generateAccessToken(any(), any());
    }

    @Test
    @DisplayName("3. Main Admin APPROVED merchant succeeds on login and receives tokens")
    void approvedMerchantLoginSucceeds() {
        User user = buildUser("approved@shop.lk", RoleName.MERCHANT, "APP-2026-0822");
        when(userRepository.findByEmail("approved@shop.lk")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Password123!", "hashed")).thenReturn(true);
        when(organizationApprovalClient.getMerchantApprovalStatus("APP-2026-0822"))
                .thenReturn(Optional.of(new MerchantApprovalStatusDto(
                        "APP-2026-0822", "APPROVED", true, "Approved Shop", null, null, null)));
        when(jwtService.generateAccessToken(any(UUID.class), any(UserDetails.class), any(), any()))
                .thenReturn("access-jwt");
        when(jwtService.generateRawRefreshToken()).thenReturn("refresh-raw");
        when(jwtService.getAccessTokenExpiryMs()).thenReturn(900000L);
        when(jwtService.getRefreshTokenExpiryMs()).thenReturn(604800000L);

        AuthResponse res = authService.login(loginReq("approved@shop.lk"), response);

        assertThat(res.getEmail()).isEqualTo("approved@shop.lk");
        verify(jwtService).generateAccessToken(eq(user.getUserId()), any(UserDetails.class), isNull(), eq("APP-2026-0822"));
    }

    @Test
    @DisplayName("4. Stale session /me check blocks merchant after rejection")
    void getCurrentUserBlocksRejectedMerchant() {
        User user = buildUser("stale@shop.lk", RoleName.MERCHANT, "APP-2026-0823");
        when(userRepository.findByEmail("stale@shop.lk")).thenReturn(Optional.of(user));
        when(organizationApprovalClient.getMerchantApprovalStatus("APP-2026-0823"))
                .thenReturn(Optional.of(new MerchantApprovalStatusDto(
                        "APP-2026-0823", "REJECTED", false, "Stale Shop", "Compliance issue", null, null)));

        assertThatThrownBy(() -> authService.getCurrentUser("stale@shop.lk"))
                .isInstanceOf(MerchantApprovalException.class)
                .hasMessageContaining("Compliance issue");
    }

    @Test
    @DisplayName("5. Regular Customer (no merchant application) logs in normally")
    void regularCustomerLoginWorksNormally() {
        User user = buildUser("customer@example.com", RoleName.CUSTOMER, null);
        when(userRepository.findByEmail("customer@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Password123!", "hashed")).thenReturn(true);
        when(organizationApprovalClient.getMerchantApprovalStatus(user.getUserId().toString()))
                .thenReturn(Optional.of(new MerchantApprovalStatusDto(null, "NOT_FOUND", false)));
        when(jwtService.generateAccessToken(any(UUID.class), any(UserDetails.class)))
                .thenReturn("customer-jwt");
        when(jwtService.generateRawRefreshToken()).thenReturn("refresh-raw");
        when(jwtService.getAccessTokenExpiryMs()).thenReturn(900000L);
        when(jwtService.getRefreshTokenExpiryMs()).thenReturn(604800000L);

        AuthResponse res = authService.login(loginReq("customer@example.com"), response);

        assertThat(res.getEmail()).isEqualTo("customer@example.com");
    }

    @Test
    @DisplayName("6. Existing Admin, Courier, and Dispatcher logins bypass merchant gate and succeed")
    void adminCourierDispatcherBypassMerchantGate() {
        for (RoleName role : new RoleName[]{RoleName.ADMIN, RoleName.COURIER, RoleName.DISPATCHER}) {
            String email = role.name().toLowerCase() + "@swiftdrop.lk";
            User user = buildUser(email, role, null);
            when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
            when(passwordEncoder.matches("Password123!", "hashed")).thenReturn(true);
            when(jwtService.generateAccessToken(any(UUID.class), any(UserDetails.class)))
                    .thenReturn("staff-jwt");
            when(jwtService.generateRawRefreshToken()).thenReturn("refresh-raw");
            when(jwtService.getAccessTokenExpiryMs()).thenReturn(900000L);
            when(jwtService.getRefreshTokenExpiryMs()).thenReturn(604800000L);

            AuthResponse res = authService.login(loginReq(email), response);
            assertThat(res.getEmail()).isEqualTo(email);
        }

        verifyNoInteractions(organizationApprovalClient);
    }
}
