// IngredientRepository.java
package com.smartcanteen.repository;
import com.smartcanteen.entity.Ingredient;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;

public interface IngredientRepository extends JpaRepository<Ingredient, Long> {
    @Query("SELECT i FROM Ingredient i WHERE i.currentStock <= i.minThreshold")
    List<Ingredient> findLowStockIngredients();
}

