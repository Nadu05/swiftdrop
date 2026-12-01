package com.swiftdrop.identity.exception;

/**
 * Thrown when a Merchant user attempts to log in or refresh/use an operational session
 * while their merchant application is PENDING, MORE_INFORMATION_REQUIRED, REJECTED,
 * SUSPENDED, or TERMINATED (or cannot be verified for a ROLE_MERCHANT user).
 */
public class MerchantApprovalException extends RuntimeException {

    private final String code;
    private final String merchantStatus;
    private final String rejectionReason;

    public MerchantApprovalException(String code, String merchantStatus, String rejectionReason, String message) {
        super(message);
        this.code = code;
        this.merchantStatus = merchantStatus;
        this.rejectionReason = rejectionReason;
    }

    public String getCode() {
        return code;
    }

    public String getMerchantStatus() {
        return merchantStatus;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }
}
