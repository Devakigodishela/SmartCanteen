package com.smartcanteen.controller;

import com.smartcanteen.dto.Dtos.*;
import com.smartcanteen.entity.*;
import com.smartcanteen.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final MenuService menuService;
    private final OrderService orderService;
    private final InventoryAndWasteService inventoryService;
    private final ReportService reportService;

    // --- Dashboard & Reports ---
    @GetMapping("/dashboard")
    public ResponseEntity<DashboardSummaryResponse> getDashboard() {
        return ResponseEntity.ok(reportService.getDashboardSummary());
    }

    @GetMapping("/reports/daily")
    public ResponseEntity<DailyReportResponse> getDailyReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(reportService.getDailyReport(date));
    }

    // --- Menu Management ---
    @PostMapping("/menu")
    public ResponseEntity<FoodItem> createFoodItem(@Valid @RequestBody FoodItemRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(menuService.createFoodItem(request));
    }

    @PutMapping("/menu/{id}")
    public ResponseEntity<FoodItem> updateFoodItem(@PathVariable Long id, @Valid @RequestBody FoodItemRequest request) {
        return ResponseEntity.ok(menuService.updateFoodItem(id, request));
    }

    @DeleteMapping("/menu/{id}")
    public ResponseEntity<Void> deleteFoodItem(@PathVariable Long id) {
        menuService.deleteFoodItem(id);
        return ResponseEntity.noContent().build();
    }

    // --- Kitchen Queue ---
    @GetMapping("/orders")
    public ResponseEntity<List<Order>> getKitchenOrders(@RequestParam(defaultValue = "false") boolean includeCollected) {
        return ResponseEntity.ok(orderService.getKitchenQueue(includeCollected));
    }

    @PatchMapping("/orders/{id}/status")
    public ResponseEntity<Order> updateOrderStatus(@PathVariable Long id, @Valid @RequestBody UpdateOrderStatusRequest request) {
        return ResponseEntity.ok(orderService.updateOrderStatus(id, request.status()));
    }

    // --- Ingredients & Recipe Management ---
    @GetMapping("/ingredients")
    public ResponseEntity<List<Ingredient>> getIngredients() {
        return ResponseEntity.ok(inventoryService.getAllIngredients());
    }

    @GetMapping("/ingredients/low-stock")
    public ResponseEntity<List<Ingredient>> getLowStockIngredients() {
        return ResponseEntity.ok(inventoryService.getLowStockIngredients());
    }

    @PostMapping("/ingredients")
    public ResponseEntity<Ingredient> createIngredient(@Valid @RequestBody IngredientRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.saveIngredient(null, request));
    }

    @PutMapping("/ingredients/{id}")
    public ResponseEntity<Ingredient> updateIngredient(@PathVariable Long id, @Valid @RequestBody IngredientRequest request) {
        return ResponseEntity.ok(inventoryService.saveIngredient(id, request));
    }

    @GetMapping("/recipes/{foodItemId}")
    public ResponseEntity<List<FoodIngredient>> getRecipe(@PathVariable Long foodItemId) {
        return ResponseEntity.ok(inventoryService.getRecipeForFood(foodItemId));
    }

    @PostMapping("/recipes")
    public ResponseEntity<FoodIngredient> mapRecipeIngredient(@Valid @RequestBody RecipeMappingRequest request) {
        return ResponseEntity.ok(inventoryService.mapIngredientToFood(request));
    }

    @PostMapping("/ingredients/usage")
    public ResponseEntity<IngredientUsage> recordManualUsage(@Valid @RequestBody ManualIngredientUsageRequest request, Authentication auth) {
        String adminName = (String) auth.getCredentials();
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.recordManualUsage(request, adminName));
    }

    @GetMapping("/ingredients/usage")
    public ResponseEntity<List<IngredientUsage>> getUsageHistory() {
        return ResponseEntity.ok(inventoryService.getUsageHistory());
    }

    // --- Food Preparation (Auto-Deducts Ingredients) & Waste Management ---
    @PostMapping("/preparations")
    public ResponseEntity<FoodPreparation> recordPreparation(@Valid @RequestBody FoodPreparationRequest request, Authentication auth) {
        String adminName = (String) auth.getCredentials();
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.recordFoodPreparation(request, adminName));
    }

    @GetMapping("/preparations")
    public ResponseEntity<List<FoodPreparation>> getPreparations(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(inventoryService.getPreparationsByDate(date != null ? date : LocalDate.now()));
    }

    @PostMapping("/waste")
    public ResponseEntity<WasteRecord> recordWaste(@Valid @RequestBody WasteRecordRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inventoryService.recordWaste(request));
    }

    @GetMapping("/waste")
    public ResponseEntity<List<WasteRecord>> getWasteRecords(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(inventoryService.getWasteRecordsByDate(date != null ? date : LocalDate.now()));
    }
}