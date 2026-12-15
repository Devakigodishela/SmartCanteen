// WasteRecordRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.WasteRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface WasteRecordRepository extends JpaRepository<WasteRecord, Long> {
    List<WasteRecord> findByRecordDate(LocalDate date);
    Optional<WasteRecord> findByFoodItemIdAndRecordDate(Long foodItemId, LocalDate date);
}