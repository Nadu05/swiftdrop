package com.swiftdrop.order.config;

import com.swiftdrop.order.entity.enums.ParcelSize;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.util.EnumMap;
import java.util.Map;

/**
 * Configurable delivery pricing parameters (BD-06).
 *
 * Initial default values are explicitly marked as PROVISIONAL (`provisional = true`)
 * until final production commercial rates are confirmed by Head Office (UD-10).
 */
@Configuration
@ConfigurationProperties(prefix = "swiftdrop.pricing")
public class PricingProperties {

    private boolean provisional = true;
    private String currency = "LKR";
    private BigDecimal baseFee = new BigDecimal("300.00");
    private BigDecimal perKmRate = new BigDecimal("5.00");
    private BigDecimal distanceTaperThresholdKm = new BigDecimal("80.00");
    private BigDecimal longDistancePerKmRate = new BigDecimal("0.50");
    private BigDecimal includedWeightKg = new BigDecimal("1.00");
    private BigDecimal perKgRate = new BigDecimal("60.00");
    private int quoteValidityMinutes = 30;
    private Map<ParcelSize, BigDecimal> sizeSurcharges = new EnumMap<>(ParcelSize.class);

    public PricingProperties() {
        sizeSurcharges.put(ParcelSize.SMALL, new BigDecimal("0.00"));
        sizeSurcharges.put(ParcelSize.MEDIUM, new BigDecimal("50.00"));
        sizeSurcharges.put(ParcelSize.LARGE, new BigDecimal("150.00"));
        sizeSurcharges.put(ParcelSize.EXTRA_LARGE, new BigDecimal("300.00"));
    }

    public boolean isProvisional() {
        return provisional;
    }

    public void setProvisional(boolean provisional) {
        this.provisional = provisional;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public BigDecimal getBaseFee() {
        return baseFee;
    }

    public void setBaseFee(BigDecimal baseFee) {
        this.baseFee = baseFee;
    }

    public BigDecimal getPerKmRate() {
        return perKmRate;
    }

    public void setPerKmRate(BigDecimal perKmRate) {
        this.perKmRate = perKmRate;
    }

    public BigDecimal getDistanceTaperThresholdKm() {
        return distanceTaperThresholdKm;
    }

    public void setDistanceTaperThresholdKm(BigDecimal distanceTaperThresholdKm) {
        this.distanceTaperThresholdKm = distanceTaperThresholdKm;
    }

    public BigDecimal getLongDistancePerKmRate() {
        return longDistancePerKmRate;
    }

    public void setLongDistancePerKmRate(BigDecimal longDistancePerKmRate) {
        this.longDistancePerKmRate = longDistancePerKmRate;
    }

    public BigDecimal getIncludedWeightKg() {
        return includedWeightKg;
    }

    public void setIncludedWeightKg(BigDecimal includedWeightKg) {
        this.includedWeightKg = includedWeightKg;
    }

    public BigDecimal getPerKgRate() {
        return perKgRate;
    }

    public void setPerKgRate(BigDecimal perKgRate) {
        this.perKgRate = perKgRate;
    }

    public int getQuoteValidityMinutes() {
        return quoteValidityMinutes;
    }

    public void setQuoteValidityMinutes(int quoteValidityMinutes) {
        this.quoteValidityMinutes = quoteValidityMinutes;
    }

    public Map<ParcelSize, BigDecimal> getSizeSurcharges() {
        return sizeSurcharges;
    }

    public void setSizeSurcharges(Map<ParcelSize, BigDecimal> sizeSurcharges) {
        this.sizeSurcharges = sizeSurcharges;
    }

    public BigDecimal getSurchargeForSize(ParcelSize size) {
        if (size == null || sizeSurcharges == null) {
            return BigDecimal.ZERO;
        }
        return sizeSurcharges.getOrDefault(size, BigDecimal.ZERO);
    }
}

