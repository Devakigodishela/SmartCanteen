package com.smartcanteen.service;

import com.smartcanteen.dto.Dtos.*;
import com.smartcanteen.entity.*;
import com.smartcanteen.exception.BusinessException;
import com.smartcanteen.exception.ResourceNotFoundException;
import com.smartcanteen.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class InventoryAndWasteService {

    private final IngredientRepository ingredientRepository;
    private final FoodIngredientRepository foodIngredientRepository;
    private final IngredientUsageRepository ingredientUsageRepository;
    private final FoodPreparationRepository foodPreparationRepository;
    private final WasteRecordRepository wasteRecordRepository;
    private final FoodItemRepository foodItemRepository;

    // --- Ingredients CRUD ---
    public List<Ingredient> getAllIngredients() {
        return ingredientRepository.findAll();
    }

    public List<Ingredient> getLowStockIngredients() {
        return ingredientRepository.findLowStockIngredients();
    }

    @Transactional
    public Ingredient saveIngredient(Long id, IngredientRequest req) {
        Ingredient ing = (id != null)
                ? ingredientRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Ingredient not found"))
                : new Ingredient();

        ing.setName(req.name().trim());
        ing.setUnit(req.unit().trim());
        ing.setCurrentStock(req.currentStock());
        ing.setMinThreshold(req.minThreshold());
        return ingredientRepository.save(ing);
    }

    // --- Recipe Mapping ---
    public List<FoodIngredient> getRecipeForFood(Long foodItemId) {
        return foodIngredientRepository.findByFoodItemId(foodItemId);
    }

    @Transactional
    public FoodIngredient mapIngredientToFood(RecipeMappingRequest req) {
        FoodItem food = foodItemRepository.findById(req.foodItemId())
                .orElseThrow(() -> new ResourceNotFoundException("Food item not found"));
        Ingredient ing = ingredientRepository.findById(req.ingredientId())
                .orElseThrow(() -> new ResourceNotFoundException("Ingredient not found"));

        FoodIngredient mapping = foodIngredientRepository
                .findByFoodItemIdAndIngredientId(req.foodItemId(), req.ingredientId())
                .orElse(FoodIngredient.builder().foodItem(food).ingredient(ing).build());

        mapping.setQuantityRequired(req.quantityRequired());
        return foodIngredientRepository.save(mapping);
    }

    // --- Manual Ingredient Usage ---
    @Transactional
    public IngredientUsage recordManualUsage(ManualIngredientUsageRequest req, String adminName) {
        Ingredient ing = ingredientRepository.findById(req.ingredientId())
                .orElseThrow(() -> new ResourceNotFoundException("Ingredient not found"));

        if (ing.getCurrentStock().compareTo(req.quantityUsed()) < 0) {
            throw new BusinessException("Insufficient stock for " + ing.getName() + ". Available: " + ing.getCurrentStock());
        }

        ing.setCurrentStock(ing.getCurrentStock().subtract(req.quantityUsed()));
        ingredientRepository.save(ing);

        IngredientUsage usage = IngredientUsage.builder()
                .ingredient(ing)
                .quantityUsed(req.quantityUsed())
                .usageDate(req.usageDate() != null ? req.usageDate() : LocalDate.now())
                .sourceType("MANUAL_ENTRY")
                .remarks(req.remarks())
                .recordedBy(adminName)
                .build();

        return ingredientUsageRepository.save(usage);
    }

    public List<IngredientUsage> getUsageHistory() {
        return ingredientUsageRepository.findAllByOrderByCreatedAtDesc();
    }

    // --- Food Preparation + AUTOMATIC INGREDIENT DEDUCTION ---
    @Transactional
    public FoodPreparation recordFoodPreparation(FoodPreparationRequest req, String adminName) {
        FoodItem food = foodItemRepository.findById(req.foodItemId())
                .orElseThrow(() -> new ResourceNotFoundException("Food item not found"));

        LocalDate date = req.prepDate() != null ? req.prepDate() : LocalDate.now();
        List<FoodIngredient> recipe = foodIngredientRepository.findByFoodItemId(food.getId());

        // 1. Validate and deduct mapped ingredients automatically
        for (FoodIngredient item : recipe) {
            Ingredient ing = item.getIngredient();
            BigDecimal totalNeeded = item.getQuantityRequired().multiply(BigDecimal.valueOf(req.preparedQty()));

            if (ing.getCurrentStock().compareTo(totalNeeded) < 0) {
                throw new BusinessException(String.format(
                        "Insufficient '%s' to prepare %d units of %s. Required: %.3f %s, In Stock: %.3f %s",
                        ing.getName(), req.preparedQty(), food.getName(), totalNeeded, ing.getUnit(), ing.getCurrentStock(), ing.getUnit()
                ));
            }

            ing.setCurrentStock(ing.getCurrentStock().subtract(totalNeeded));
            ingredientRepository.save(ing);

            ingredientUsageRepository.save(IngredientUsage.builder()
                    .ingredient(ing)
                    .quantityUsed(totalNeeded)
                    .usageDate(date)
                    .sourceType("AUTO_PREPARATION")
                    .remarks("Auto-deducted for preparing " + req.preparedQty() + " x " + food.getName())
                    .recordedBy(adminName)
                    .build());
        }

        // 2. Optionally increment live menu availability
        if (Boolean.TRUE.equals(req.addToMenuStock())) {
            food.setAvailableQty(food.getAvailableQty() + req.preparedQty());
            food.setIsAvailable(true);
            foodItemRepository.save(food);
        }

        // 3. Save preparation record
        FoodPreparation prep = FoodPreparation.builder()
                .foodItem(food)
                .preparedQty(req.preparedQty())
                .prepDate(date)
                .recordedBy(adminName)
                .build();

        return foodPreparationRepository.save(prep);
    }

    public List<FoodPreparation> getPreparationsByDate(LocalDate date) {
        return foodPreparationRepository.findByPrepDateOrderByCreatedAtDesc(date);
    }

    // --- Leftover & Food Waste Management ---
    @Transactional
    public WasteRecord recordWaste(WasteRecordRequest req) {
        if (req.soldQty() > req.preparedQty()) {
            throw new BusinessException("Sold quantity (" + req.soldQty() + ") cannot exceed prepared quantity (" + req.preparedQty() + ").");
        }

        FoodItem food = foodItemRepository.findById(req.foodItemId())
                .orElseThrow(() -> new ResourceNotFoundException("Food item not found"));

        LocalDate date = req.recordDate() != null ? req.recordDate() : LocalDate.now();
        int leftover = req.preparedQty() - req.soldQty();

        WasteRecord record = wasteRecordRepository.findByFoodItemIdAndRecordDate(food.getId(), date)
                .orElse(WasteRecord.builder().foodItem(food).recordDate(date).build());

        record.setPreparedQty(req.preparedQty());
        record.setSoldQty(req.soldQty());
        record.setLeftoverQty(leftover);
        record.setNotes(req.notes());

        return wasteRecordRepository.save(record);
    }

    public List<WasteRecord> getWasteRecordsByDate(LocalDate date) {
        return wasteRecordRepository.findByRecordDate(date);
    }
}