package com.swiftdrop.order.dto;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Authoritative batch quotation summary for a merchant bulk order request.
 */
public class BulkOrderQuoteResponse {

    private BranchResolutionInfoDto originBranch;
    private int totalItems;
    private int validItems;
    private int invalidItems;
    private BigDecimal totalWeightKg = BigDecimal.ZERO;
    private BigDecimal totalDeliveryFee = BigDecimal.ZERO;
    private BigDecimal totalCodAmount = BigDecimal.ZERO;
    private String currency = "LKR";
    private String recommendedVehicle;
    private List<BulkOrderQuoteItemDto> items = new ArrayList<>();

    public static class BulkOrderQuoteItemDto {
        private int index;
        private boolean valid;
        private String error;
        private OrderQuoteResponse quote;

        public BulkOrderQuoteItemDto() {
        }

        public BulkOrderQuoteItemDto(int index, boolean valid, String error, OrderQuoteResponse quote) {
            this.index = index;
            this.valid = valid;
            this.error = error;
            this.quote = quote;
        }

        public int getIndex() {
            return index;
        }

        public void setIndex(int index) {
            this.index = index;
        }

        public boolean isValid() {
            return valid;
        }

        public void setValid(boolean valid) {
            this.valid = valid;
        }

        public String getError() {
            return error;
        }

        public void setError(String error) {
            this.error = error;
        }

        public OrderQuoteResponse getQuote() {
            return quote;
        }

        public void setQuote(OrderQuoteResponse quote) {
            this.quote = quote;
        }
    }

    public BranchResolutionInfoDto getOriginBranch() {
        return originBranch;
    }

    public void setOriginBranch(BranchResolutionInfoDto originBranch) {
        this.originBranch = originBranch;
    }

    public int getTotalItems() {
        return totalItems;
    }

    public void setTotalItems(int totalItems) {
        this.totalItems = totalItems;
    }

    public int getValidItems() {
        return validItems;
    }

    public void setValidItems(int validItems) {
        this.validItems = validItems;
    }

    public int getInvalidItems() {
        return invalidItems;
    }

    public void setInvalidItems(int invalidItems) {
        this.invalidItems = invalidItems;
    }

    public BigDecimal getTotalWeightKg() {
        return totalWeightKg;
    }

    public void setTotalWeightKg(BigDecimal totalWeightKg) {
        this.totalWeightKg = totalWeightKg;
    }

    public BigDecimal getTotalDeliveryFee() {
        return totalDeliveryFee;
    }

    public void setTotalDeliveryFee(BigDecimal totalDeliveryFee) {
        this.totalDeliveryFee = totalDeliveryFee;
    }

    public BigDecimal getTotalCodAmount() {
        return totalCodAmount;
    }

    public void setTotalCodAmount(BigDecimal totalCodAmount) {
        this.totalCodAmount = totalCodAmount;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getRecommendedVehicle() {
        return recommendedVehicle;
    }

    public void setRecommendedVehicle(String recommendedVehicle) {
        this.recommendedVehicle = recommendedVehicle;
    }

    public List<BulkOrderQuoteItemDto> getItems() {
        return items;
    }

    public void setItems(List<BulkOrderQuoteItemDto> items) {
        this.items = items;
    }
}
