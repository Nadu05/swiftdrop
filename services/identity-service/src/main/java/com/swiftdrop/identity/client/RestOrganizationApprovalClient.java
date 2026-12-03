package com.swiftdrop.identity.client;

import com.swiftdrop.identity.dto.MerchantApprovalStatusDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.Optional;

@Component
public class RestOrganizationApprovalClient implements OrganizationApprovalClient {

    private static final Logger log = LoggerFactory.getLogger(RestOrganizationApprovalClient.class);

    private final RestClient restClient;

    public RestOrganizationApprovalClient(
            @Value("${swiftdrop.organization-service.base-url:http://localhost:8082}") String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }

    @Override
    public Optional<MerchantApprovalStatusDto> getMerchantApprovalStatus(String identifier) {
        if (identifier == null || identifier.isBlank()) {
            return Optional.of(new MerchantApprovalStatusDto(null, "NOT_FOUND", false));
        }
        try {
            MerchantApprovalStatusDto response = restClient.get()
                    .uri("/api/v1/merchants/applications/status/{identifier}", identifier.trim())
                    .retrieve()
                    .body(MerchantApprovalStatusDto.class);
            if (response == null) {
                return Optional.of(new MerchantApprovalStatusDto(null, "NOT_FOUND", false));
            }
            return Optional.of(response);
        } catch (RestClientException ex) {
            log.warn("Organization Service merchant approval lookup failed for identifier={}: {}",
                    identifier, ex.getMessage());
            return Optional.empty();
        }
    }
}
