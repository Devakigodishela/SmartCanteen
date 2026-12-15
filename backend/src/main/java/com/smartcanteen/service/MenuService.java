package com.smartcanteen.service;

import com.smartcanteen.dto.Dtos.FoodItemRequest;
import com.smartcanteen.entity.FoodCategory;
import com.smartcanteen.entity.FoodItem;
import com.smartcanteen.exception.ResourceNotFoundException;
import com.smartcanteen.repository.FoodCategoryRepository;
import com.smartcanteen.repository.FoodItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MenuService {

    private final FoodItemRepository foodItemRepository;
    private final FoodCategoryRepository categoryRepository;

    public List<FoodCategory> getAllCategories() {
        return categoryRepository.findAllByOrderByDisplayOrderAsc();
    }

    public List<FoodItem> getMenuItems(Long categoryId, String search) {
        if (search != null && !search.isBlank()) {
            return foodItemRepository.findByNameContainingIgnoreCase(search.trim());
        }
        if (categoryId != null) {
            return foodItemRepository.findByCategoryId(categoryId);
        }
        return foodItemRepository.findAll();
    }

    @Transactional
    public FoodItem createFoodItem(FoodItemRequest req) {
        FoodCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        FoodItem item = FoodItem.builder()
                .category(category)
                .name(req.name().trim())
                .description(req.description())
                .price(req.price())
                .imageUrl(req.imageUrl().trim())
                .availableQty(req.availableQty())
                .isAvailable(req.isAvailable() && req.availableQty() > 0)
                .build();

        return foodItemRepository.save(item);
    }

    @Transactional
    public FoodItem updateFoodItem(Long id, FoodItemRequest req) {
        FoodItem item = foodItemRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Food item not found"));
        FoodCategory category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        item.setCategory(category);
        item.setName(req.name().trim());
        item.setDescription(req.description());
        item.setPrice(req.price());
        item.setImageUrl(req.imageUrl().trim());
        item.setAvailableQty(req.availableQty());
        item.setIsAvailable(req.isAvailable() && req.availableQty() > 0);

        return foodItemRepository.save(item);
    }

    @Transactional
    public void deleteFoodItem(Long id) {
        if (!foodItemRepository.existsById(id)) {
            throw new ResourceNotFoundException("Food item not found");
        }
        foodItemRepository.deleteById(id);
    }
}