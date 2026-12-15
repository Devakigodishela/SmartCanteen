// FoodPreparationRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.FoodPreparation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface FoodPreparationRepository extends JpaRepository<FoodPreparation, Long> {
    List<FoodPreparation> findByPrepDateOrderByCreatedAtDesc(LocalDate date);
}

