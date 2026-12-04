package com.swiftdrop.order.repository;

import com.swiftdrop.order.entity.MerchantOrderBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MerchantOrderBatchRepository extends JpaRepository<MerchantOrderBatch, Long> {

    boolean existsByBatchCodeIgnoreCase(String batchCode);

    Optional<MerchantOrderBatch> findByBatchCodeIgnoreCase(String batchCode);

    List<MerchantOrderBatch> findByMerchantOrganizationIdOrderByCreatedAtDesc(String merchantOrganizationId);

    List<MerchantOrderBatch> findByCreatedByUserIdOrderByCreatedAtDesc(String createdByUserId);

    List<MerchantOrderBatch> findAllByOrderByCreatedAtDesc();
}
