package com.swiftdrop.organization.controller;

import com.swiftdrop.organization.dto.*;
import com.swiftdrop.organization.security.OrganizationUserPrincipal;
import com.swiftdrop.organization.service.MerchantApplicationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for merchant onboarding and Head Office Admin approval
 * workflows.
 *
 * <p>
 * Dual-mapped to support both direct service access
 * ({@code /api/v1/merchants/applications})
 * and API Gateway routed access ({@code /merchants/applications}) where
 * {@code StripPrefix=3}
 * strips {@code /api/v1/organization}.
 * </p>
 */
@RestController
@RequestMapping({ "/api/v1/merchants/applications", "/merchants/applications" })
@Tag(name = "Merchant Applications", description = "Merchant onboarding and Head Office approval endpoints")
public class MerchantApplicationController {

    private final MerchantApplicationService merchantApplicationService;

    public MerchantApplicationController(MerchantApplicationService merchantApplicationService) {
        this.merchantApplicationService = merchantApplicationService;
    }

    @PostMapping
    @Operation(summary = "Submit a new merchant onboarding application")
    public ResponseEntity<MerchantApplicationResponse> submitApplication(
            @Valid @RequestBody MerchantApplicationCreateRequest request,
            Authentication authentication) {
        String userId = extractUserId(authentication);
        String email = extractEmail(authentication);
        MerchantApplicationResponse response = merchantApplicationService.submitApplication(request, userId, email);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @Operation(summary = "List merchant applications with optional filtering and sorting")
    public ResponseEntity<List<MerchantApplicationResponse>> findAll(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "newest") String sort) {
        return ResponseEntity.ok(merchantApplicationService.findAll(status, category, search, sort));
    }

    @GetMapping("/approved")
    @Operation(summary = "List approved registered merchants")
    public ResponseEntity<List<MerchantApplicationResponse>> findApprovedMerchants() {
        return ResponseEntity.ok(merchantApplicationService.findApprovedMerchants());
    }

    @GetMapping("/summary")
    @Operation(summary = "Get merchant approval summary metrics")
    public ResponseEntity<MerchantApprovalSummaryResponse> getSummaryMetrics() {
        return ResponseEntity.ok(merchantApplicationService.getSummaryMetrics());
    }

    @GetMapping("/my")
    @Operation(summary = "Get merchant applications submitted by the current authenticated user")
    public ResponseEntity<List<MerchantApplicationResponse>> findMyApplications(Authentication authentication) {
        String userId = extractUserId(authentication);
        String email = extractEmail(authentication);
        String orgId = (authentication != null && authentication.getPrincipal() instanceof OrganizationUserPrincipal p)
                ? p.organizationId()
                : null;
        if ((userId == null || userId.isBlank())
                && (orgId == null || orgId.isBlank())
                && (email == null || email.isBlank())) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(merchantApplicationService.findMyApplications(userId, orgId, email));
    }

    @PatchMapping("/my/profile")
    @Operation(summary = "Update permitted non-sensitive business profile fields for the authenticated merchant")
    public ResponseEntity<MerchantApplicationResponse> updateMyProfile(
            @Valid @RequestBody MerchantProfileUpdateRequest request,
            Authentication authentication) {
        String userId = extractUserId(authentication);
        String orgId = (authentication != null && authentication.getPrincipal() instanceof OrganizationUserPrincipal p)
                ? p.organizationId()
                : null;
        return ResponseEntity.ok(merchantApplicationService.updateMyProfile(request, userId, orgId));
    }

    @GetMapping("/status/{identifier}")
    @Operation(summary = "Check whether a merchant organization code or applicant userId is APPROVED")
    public ResponseEntity<MerchantApprovalStatusResponse> checkApprovalStatus(@PathVariable String identifier) {
        return ResponseEntity.ok(merchantApplicationService.checkApprovalStatus(identifier));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get merchant application details by ID or application code")
    public ResponseEntity<MerchantApplicationResponse> findById(
            @PathVariable String id,
            Authentication authentication) {
        MerchantApplicationResponse response = merchantApplicationService.findByIdOrCode(id);
        enforceApplicationOwnershipOrAdmin(response, authentication, "view");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Approve a merchant application (Head Office ADMIN only)")
    public ResponseEntity<MerchantApplicationResponse> approveApplication(
            @PathVariable String id,
            @RequestBody(required = false) MerchantApplicationApproveRequest request,
            Authentication authentication) {
        String adminEmail = extractEmail(authentication);
        String adminUserId = extractUserId(authentication);
        MerchantApplicationResponse response = merchantApplicationService.approveApplication(
                id, request, adminEmail, adminUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Reject a merchant application with reason (Head Office ADMIN only)")
    public ResponseEntity<MerchantApplicationResponse> rejectApplication(
            @PathVariable String id,
            @Valid @RequestBody MerchantApplicationRejectRequest request,
            Authentication authentication) {
        String adminEmail = extractEmail(authentication);
        String adminUserId = extractUserId(authentication);
        MerchantApplicationResponse response = merchantApplicationService.rejectApplication(
                id, request, adminEmail, adminUserId);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/request-info")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Request additional information from a merchant applicant")
    public ResponseEntity<MerchantApplicationResponse> requestMoreInfo(
            @PathVariable String id,
            @RequestBody java.util.Map<String, String> body,
            Authentication authentication) {
        String message = body != null ? body.get("message") : null;
        return ResponseEntity.ok(merchantApplicationService.requestMoreInfo(
                id, message, extractEmail(authentication), extractUserId(authentication)));
    }

    @PostMapping("/{id}/resubmit")
    @Operation(summary = "Resubmit a MORE_INFORMATION_REQUIRED application back to PENDING")
    public ResponseEntity<MerchantApplicationResponse> resubmitApplication(
            @PathVariable String id,
            @Valid @RequestBody(required = false) MerchantProfileUpdateRequest request,
            Authentication authentication) {
        return ResponseEntity.ok(merchantApplicationService.resubmitApplication(
                id, request, extractUserId(authentication), extractEmail(authentication)));
    }

    @PostMapping("/{id}/suspend")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Suspend an APPROVED merchant and revoke its active OAuth credentials")
    public ResponseEntity<MerchantApplicationResponse> suspendMerchant(
            @PathVariable String id,
            @RequestBody java.util.Map<String, String> body,
            Authentication authentication) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(merchantApplicationService.suspendMerchant(
                id, reason, extractEmail(authentication), extractUserId(authentication)));
    }

    @PostMapping("/{id}/reinstate")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Reinstate a SUSPENDED merchant back to APPROVED")
    public ResponseEntity<MerchantApplicationResponse> reinstateMerchant(
            @PathVariable String id,
            @RequestBody(required = false) java.util.Map<String, String> body,
            Authentication authentication) {
        String notes = body != null ? body.get("notes") : null;
        return ResponseEntity.ok(merchantApplicationService.reinstateMerchant(
                id, notes, extractEmail(authentication), extractUserId(authentication)));
    }

    @PostMapping("/{id}/terminate")
    @PreAuthorize("hasAnyRole('ADMIN', 'HEAD_OFFICE_ADMIN')")
    @Operation(summary = "Permanently terminate a merchant and revoke its OAuth credentials")
    public ResponseEntity<MerchantApplicationResponse> terminateMerchant(
            @PathVariable String id,
            @RequestBody java.util.Map<String, String> body,
            Authentication authentication) {
        String reason = body != null ? body.get("reason") : null;
        return ResponseEntity.ok(merchantApplicationService.terminateMerchant(
                id, reason, extractEmail(authentication), extractUserId(authentication)));
    }

    @PostMapping(value = "/{id}/documents", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a business registration document (PDF/PNG/JPG, max 5MB)")
    public ResponseEntity<MerchantApplicationDocumentDto> uploadDocument(
            @PathVariable String id,
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file,
            @RequestParam(value = "documentType", defaultValue = "BR_CERTIFICATE") String documentType,
            Authentication authentication)
            throws java.io.IOException {
        MerchantApplicationResponse app = merchantApplicationService.findByIdOrCode(id);
        enforceApplicationOwnershipOrAdmin(app, authentication, "upload documents for");
        MerchantApplicationDocumentDto uploaded = merchantApplicationService.uploadDocument(
                id, documentType, file.getOriginalFilename(), file.getContentType(), file.getBytes());
        return ResponseEntity.status(HttpStatus.CREATED).body(uploaded);
    }

    @GetMapping("/{id}/documents/{docId}/download")
    @Operation(summary = "Download an uploaded merchant business document")
    public ResponseEntity<byte[]> downloadDocument(
            @PathVariable String id,
            @PathVariable Long docId,
            Authentication authentication) {
        MerchantApplicationResponse app = merchantApplicationService.findByIdOrCode(id);
        enforceApplicationOwnershipOrAdmin(app, authentication, "download documents for");
        com.swiftdrop.organization.entity.MerchantDocument doc = merchantApplicationService.downloadDocument(id, docId);
        return ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + doc.getFileName().replace("\"", "") + "\"")
                .contentType(org.springframework.http.MediaType.parseMediaType(doc.getContentType()))
                .body(doc.getContent());
    }

    @GetMapping("/lookup")
    @Operation(summary = "Public application status lookup by reference number and email")
    public ResponseEntity<java.util.Map<String, Object>> publicLookup(
            @RequestParam String reference,
            @RequestParam String email) {
        return ResponseEntity.ok(merchantApplicationService.publicLookup(reference, email));
    }

    private void enforceApplicationOwnershipOrAdmin(
            MerchantApplicationResponse response,
            Authentication authentication,
            String action) {
        if (hasGlobalMerchantReadAccess(authentication)) {
            return;
        }
        String callerId = extractUserId(authentication);
        String callerEmail = extractEmail(authentication);

        boolean userIdMatch = callerId != null && !callerId.isBlank()
                && response.getApplicantUserId() != null && !response.getApplicantUserId().isBlank()
                && callerId.equals(response.getApplicantUserId());

        boolean orgMatch = authentication != null
                && authentication.getPrincipal() instanceof OrganizationUserPrincipal p
                && p.organizationId() != null && !p.organizationId().isBlank()
                && (p.organizationId().equalsIgnoreCase(response.getId())
                        || (response.getNumericId() != null
                                && p.organizationId().equals(String.valueOf(response.getNumericId()))));

        boolean applicantEmailMatch = callerEmail != null && !callerEmail.isBlank()
                && response.getApplicantEmail() != null && !response.getApplicantEmail().isBlank()
                && callerEmail.equalsIgnoreCase(response.getApplicantEmail());

        String contactEmail = response.getContactPerson() != null ? response.getContactPerson().getEmail() : null;
        boolean contactEmailMatch = callerEmail != null && !callerEmail.isBlank()
                && contactEmail != null && !contactEmail.isBlank()
                && callerEmail.equalsIgnoreCase(contactEmail);

        if (!userIdMatch && !orgMatch && !applicantEmailMatch && !contactEmailMatch) {
            throw new AccessDeniedException(
                    "You do not have permission to " + action + " this merchant application");
        }
    }

    private boolean hasGlobalMerchantReadAccess(Authentication authentication) {
        if (authentication == null)
            return false;
        if (authentication.getPrincipal() instanceof OrganizationUserPrincipal p && p.isGlobalAdmin()) {
            return true;
        }
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(a -> a.equals("ROLE_ADMIN")
                        || a.equals("ROLE_HEAD_OFFICE_ADMIN")
                        || a.equals("ROLE_INTERNAL_SERVICE"));
    }

    private String extractUserId(Authentication authentication) {
        if (authentication == null)
            return null;
        Object principal = authentication.getPrincipal();
        if (principal instanceof OrganizationUserPrincipal orgPrincipal) {
            return orgPrincipal.userId();
        }
        if (principal instanceof UserDetails userDetails) {
            return userDetails.getUsername();
        }
        return authentication.getName();
    }

    private String extractEmail(Authentication authentication) {
        if (authentication == null)
            return null;
        Object principal = authentication.getPrincipal();
        if (principal instanceof OrganizationUserPrincipal orgPrincipal) {
            return orgPrincipal.email();
        }
        if (principal instanceof UserDetails userDetails) {
            return userDetails.getUsername();
        }
        return authentication.getName();
    }
}
