// IngredientUsageRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.IngredientUsage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface IngredientUsageRepository extends JpaRepository<IngredientUsage, Long> {
    List<IngredientUsage> findByUsageDateOrderByCreatedAtDesc(LocalDate date);
    List<IngredientUsage> findAllByOrderByCreatedAtDesc();
}

