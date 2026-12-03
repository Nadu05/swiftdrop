package com.swiftdrop.identity.config;

import com.swiftdrop.identity.controller.AuthController;
import com.swiftdrop.identity.exception.GlobalExceptionHandler;
import com.swiftdrop.identity.security.JwtAuthenticationFilter;
import com.swiftdrop.identity.security.JwtService;
import com.swiftdrop.identity.service.AuthService;
import com.swiftdrop.identity.service.PasswordService;
import com.swiftdrop.identity.service.UserService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, GlobalExceptionHandler.class})
class SecurityConfigTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AuthService authService;

    @MockBean
    private PasswordService passwordService;

    @MockBean
    private UserService userService;

    @MockBean
    private JwtService jwtService;

    @Test
    @DisplayName("Unauthenticated GET /auth/me returns 401 Unauthorized so frontend token refresh triggers")
    void unauthenticatedMeReturns401() throws Exception {
        mockMvc.perform(get("/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"));
    }

    @Test
    @DisplayName("GET /auth/google/config is publicly accessible without authentication")
    void googleConfigIsPublic() throws Exception {
        when(authService.getGoogleOAuthConfig())
                .thenReturn(Map.of("configured", true, "clientId", "12345.apps.googleusercontent.com"));

        mockMvc.perform(get("/auth/google/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configured").value(true))
                .andExpect(jsonPath("$.clientId").value("12345.apps.googleusercontent.com"));
    }
}
