// FoodItemRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.FoodItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FoodItemRepository extends JpaRepository<FoodItem, Long> {
    List<FoodItem> findByCategoryId(Long categoryId);
    List<FoodItem> findByNameContainingIgnoreCase(String keyword);
}
