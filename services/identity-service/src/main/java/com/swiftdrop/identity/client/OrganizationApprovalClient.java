package com.swiftdrop.identity.client;

import com.swiftdrop.identity.dto.MerchantApprovalStatusDto;

import java.util.Optional;

/**
 * Authoritative S2S client used by Identity Service to verify a user's
 * Merchant onboarding/approval status from Organization Service before
 * issuing or refreshing an operational session.
 */
public interface OrganizationApprovalClient {

    /**
     * Queries Organization Service for the merchant approval status of the given
     * identifier (merchant organization code or applicant user UUID).
     *
     * @return {@link Optional#empty()} only when Organization Service is unreachable.
     */
    Optional<MerchantApprovalStatusDto> getMerchantApprovalStatus(String identifier);
}
