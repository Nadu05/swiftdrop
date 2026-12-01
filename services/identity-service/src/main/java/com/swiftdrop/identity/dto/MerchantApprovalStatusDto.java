package com.swiftdrop.identity.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public class MerchantApprovalStatusDto {

    private String merchantId;
    private String status;
    private boolean approved;
    private String businessName;
    private String rejectionReason;
    private String infoRequestMessage;
    private String suspensionReason;

    public MerchantApprovalStatusDto() {
    }

    public MerchantApprovalStatusDto(String merchantId, String status, boolean approved) {
        this.merchantId = merchantId;
        this.status = status;
        this.approved = approved;
    }

    public MerchantApprovalStatusDto(
            String merchantId,
            String status,
            boolean approved,
            String businessName,
            String rejectionReason,
            String infoRequestMessage,
            String suspensionReason) {
        this.merchantId = merchantId;
        this.status = status;
        this.approved = approved;
        this.businessName = businessName;
        this.rejectionReason = rejectionReason;
        this.infoRequestMessage = infoRequestMessage;
        this.suspensionReason = suspensionReason;
    }

    public String getMerchantId() {
        return merchantId;
    }

    public void setMerchantId(String merchantId) {
        this.merchantId = merchantId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public boolean isApproved() {
        return approved;
    }

    public void setApproved(boolean approved) {
        this.approved = approved;
    }

    public String getBusinessName() {
        return businessName;
    }

    public void setBusinessName(String businessName) {
        this.businessName = businessName;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public String getInfoRequestMessage() {
        return infoRequestMessage;
    }

    public void setInfoRequestMessage(String infoRequestMessage) {
        this.infoRequestMessage = infoRequestMessage;
    }

    public String getSuspensionReason() {
        return suspensionReason;
    }

    public void setSuspensionReason(String suspensionReason) {
        this.suspensionReason = suspensionReason;
    }
}
