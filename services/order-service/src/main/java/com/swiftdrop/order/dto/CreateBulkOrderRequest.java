package com.swiftdrop.order.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.ArrayList;
import java.util.List;

/**
 * Request payload for submitting a merchant bulk order batch from a single pickup location.
 * All created orders share a batch code so one courier can be assigned to pick them all up together.
 */
public class CreateBulkOrderRequest {

    private String merchantOrganizationId;

    @Size(max = 160)
    private String batchLabel;

    private String pickupMethod = "COURIER_PICKUP";

    @NotBlank(message = "Pickup address is required")
    @Size(max = 500)
    private String pickupAddress;

    @Size(max = 120)
    private String pickupCity;

    @NotBlank(message = "Pickup postal code is required")
    @Pattern(regexp = "^\\d{5}$", message = "Pickup postal code must be a valid 5-digit Sri Lankan postal code")
    private String pickupPostalCode;

    @DecimalMin(value = "-90.0", message = "Invalid pickup latitude")
    @DecimalMax(value = "90.0", message = "Invalid pickup latitude")
    private Double pickupLatitude;

    @DecimalMin(value = "-180.0", message = "Invalid pickup longitude")
    @DecimalMax(value = "180.0", message = "Invalid pickup longitude")
    private Double pickupLongitude;

    @NotBlank(message = "Pickup contact name is required")
    @Size(max = 200)
    private String pickupContactName;

    @NotBlank(message = "Pickup contact phone is required")
    @Size(max = 50)
    private String pickupContactPhone;

    @Size(max = 255)
    private String pickupContactEmail;

    @Size(max = 1000)
    private String notes;

    @NotEmpty(message = "At least one customer delivery order is required in a bulk batch")
    @Size(min = 1, max = 50, message = "A bulk batch must contain between 1 and 50 orders")
    @Valid
    private List<BulkOrderItemRequest> items = new ArrayList<>();

    public String getMerchantOrganizationId() {
        return merchantOrganizationId;
    }

    public void setMerchantOrganizationId(String merchantOrganizationId) {
        this.merchantOrganizationId = merchantOrganizationId;
    }

    public String getBatchLabel() {
        return batchLabel;
    }

    public void setBatchLabel(String batchLabel) {
        this.batchLabel = batchLabel;
    }

    public String getPickupMethod() {
        return pickupMethod;
    }

    public void setPickupMethod(String pickupMethod) {
        this.pickupMethod = pickupMethod;
    }

    public String getPickupAddress() {
        return pickupAddress;
    }

    public void setPickupAddress(String pickupAddress) {
        this.pickupAddress = pickupAddress;
    }

    public String getPickupCity() {
        return pickupCity;
    }

    public void setPickupCity(String pickupCity) {
        this.pickupCity = pickupCity;
    }

    public String getPickupPostalCode() {
        return pickupPostalCode;
    }

    public void setPickupPostalCode(String pickupPostalCode) {
        this.pickupPostalCode = pickupPostalCode;
    }

    public Double getPickupLatitude() {
        return pickupLatitude;
    }

    public void setPickupLatitude(Double pickupLatitude) {
        this.pickupLatitude = pickupLatitude;
    }

    public Double getPickupLongitude() {
        return pickupLongitude;
    }

    public void setPickupLongitude(Double pickupLongitude) {
        this.pickupLongitude = pickupLongitude;
    }

    public String getPickupContactName() {
        return pickupContactName;
    }

    public void setPickupContactName(String pickupContactName) {
        this.pickupContactName = pickupContactName;
    }

    public String getPickupContactPhone() {
        return pickupContactPhone;
    }

    public void setPickupContactPhone(String pickupContactPhone) {
        this.pickupContactPhone = pickupContactPhone;
    }

    public String getPickupContactEmail() {
        return pickupContactEmail;
    }

    public void setPickupContactEmail(String pickupContactEmail) {
        this.pickupContactEmail = pickupContactEmail;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public List<BulkOrderItemRequest> getItems() {
        return items;
    }

    public void setItems(List<BulkOrderItemRequest> items) {
        this.items = items;
    }
}
