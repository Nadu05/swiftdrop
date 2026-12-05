package com.swiftdrop.dispatch.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Request payload to assign a single courier to pick up all pending parcels in a merchant pickup batch.
 */
public class AssignBatchCourierRequest {

    @NotBlank(message = "courierId is required")
    private String courierId;

    private String priority;
    private String notes;
    private String reason;

    public AssignBatchCourierRequest() {
    }

    public AssignBatchCourierRequest(String courierId, String priority, String notes, String reason) {
        this.courierId = courierId;
        this.priority = priority;
        this.notes = notes;
        this.reason = reason;
    }

    public String getCourierId() {
        return courierId;
    }

    public void setCourierId(String courierId) {
        this.courierId = courierId;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
