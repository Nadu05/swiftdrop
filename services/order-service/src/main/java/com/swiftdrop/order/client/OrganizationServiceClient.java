package com.swiftdrop.order.client;

import com.swiftdrop.order.dto.MerchantApprovalStatusDto;
import com.swiftdrop.order.dto.RouteBranchResolutionDto;

/**
 * Integration boundary with Organization Service for postal-code-first branch
 * resolution and merchant approval verification.
 */
public interface OrganizationServiceClient {

    RouteBranchResolutionDto resolveRoute(
            String pickupPostalCode,
            String dropoffPostalCode);

    MerchantApprovalStatusDto checkMerchantApproval(String identifier);
}
