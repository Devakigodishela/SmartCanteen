// FoodIngredientRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.FoodIngredient;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface FoodIngredientRepository extends JpaRepository<FoodIngredient, Long> {
    List<FoodIngredient> findByFoodItemId(Long foodItemId);
    Optional<FoodIngredient> findByFoodItemIdAndIngredientId(Long foodItemId, Long ingredientId);
}

