package com.swiftdrop.order.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

/**
 * Individual customer delivery parcel within a merchant bulk order batch.
 */
public class BulkOrderItemRequest {

    @NotBlank(message = "Drop-off address is required")
    @Size(max = 500)
    private String dropoffAddress;

    @Size(max = 120)
    private String dropoffCity;

    @NotBlank(message = "Drop-off postal code is required")
    @Pattern(regexp = "^\\d{5}$", message = "Drop-off postal code must be a valid 5-digit Sri Lankan postal code")
    private String dropoffPostalCode;

    @DecimalMin(value = "-90.0", message = "Invalid destination latitude")
    @DecimalMax(value = "90.0", message = "Invalid destination latitude")
    private Double destinationLatitude;

    @DecimalMin(value = "-180.0", message = "Invalid destination longitude")
    @DecimalMax(value = "180.0", message = "Invalid destination longitude")
    private Double destinationLongitude;

    @NotBlank(message = "Recipient name is required")
    @Size(max = 200)
    private String dropoffContactName;

    @NotBlank(message = "Recipient phone is required")
    @Size(max = 50)
    private String dropoffContactPhone;

    @Size(max = 255)
    private String dropoffContactEmail;

    @NotBlank(message = "Parcel description is required")
    @Size(max = 500)
    private String parcelDescription;

    @NotBlank(message = "Parcel size is required")
    private String parcelSize = "MEDIUM";

    @NotNull(message = "Parcel weight is required")
    @DecimalMin(value = "0.01", message = "Weight must be at least 0.01 kg")
    @DecimalMax(value = "500.00", message = "Weight must not exceed 500 kg")
    private BigDecimal weightKg;

    private Boolean fragile = false;

    @DecimalMin(value = "0.00", message = "Declared value cannot be negative")
    private BigDecimal declaredValue;

    private String paymentMethod = "COD";

    @DecimalMin(value = "0.00", message = "COD amount cannot be negative")
    private BigDecimal codAmount = BigDecimal.ZERO;

    private String paymentConfirmationToken;

    @Size(max = 1000)
    private String deliveryInstructions;

    public String getDropoffAddress() {
        return dropoffAddress;
    }

    public void setDropoffAddress(String dropoffAddress) {
        this.dropoffAddress = dropoffAddress;
    }

    public String getDropoffCity() {
        return dropoffCity;
    }

    public void setDropoffCity(String dropoffCity) {
        this.dropoffCity = dropoffCity;
    }

    public String getDropoffPostalCode() {
        return dropoffPostalCode;
    }

    public void setDropoffPostalCode(String dropoffPostalCode) {
        this.dropoffPostalCode = dropoffPostalCode;
    }

    public Double getDestinationLatitude() {
        return destinationLatitude;
    }

    public void setDestinationLatitude(Double destinationLatitude) {
        this.destinationLatitude = destinationLatitude;
    }

    public Double getDestinationLongitude() {
        return destinationLongitude;
    }

    public void setDestinationLongitude(Double destinationLongitude) {
        this.destinationLongitude = destinationLongitude;
    }

    public String getDropoffContactName() {
        return dropoffContactName;
    }

    public void setDropoffContactName(String dropoffContactName) {
        this.dropoffContactName = dropoffContactName;
    }

    public String getDropoffContactPhone() {
        return dropoffContactPhone;
    }

    public void setDropoffContactPhone(String dropoffContactPhone) {
        this.dropoffContactPhone = dropoffContactPhone;
    }

    public String getDropoffContactEmail() {
        return dropoffContactEmail;
    }

    public void setDropoffContactEmail(String dropoffContactEmail) {
        this.dropoffContactEmail = dropoffContactEmail;
    }

    public String getParcelDescription() {
        return parcelDescription;
    }

    public void setParcelDescription(String parcelDescription) {
        this.parcelDescription = parcelDescription;
    }

    public String getParcelSize() {
        return parcelSize;
    }

    public void setParcelSize(String parcelSize) {
        this.parcelSize = parcelSize;
    }

    public BigDecimal getWeightKg() {
        return weightKg;
    }

    public void setWeightKg(BigDecimal weightKg) {
        this.weightKg = weightKg;
    }

    public Boolean getFragile() {
        return fragile;
    }

    public void setFragile(Boolean fragile) {
        this.fragile = fragile;
    }

    public BigDecimal getDeclaredValue() {
        return declaredValue;
    }

    public void setDeclaredValue(BigDecimal declaredValue) {
        this.declaredValue = declaredValue;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    public BigDecimal getCodAmount() {
        return codAmount;
    }

    public void setCodAmount(BigDecimal codAmount) {
        this.codAmount = codAmount;
    }

    public String getPaymentConfirmationToken() {
        return paymentConfirmationToken;
    }

    public void setPaymentConfirmationToken(String paymentConfirmationToken) {
        this.paymentConfirmationToken = paymentConfirmationToken;
    }

    public String getDeliveryInstructions() {
        return deliveryInstructions;
    }

    public void setDeliveryInstructions(String deliveryInstructions) {
        this.deliveryInstructions = deliveryInstructions;
    }
}
