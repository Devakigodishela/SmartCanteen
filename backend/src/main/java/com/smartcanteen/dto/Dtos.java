package com.smartcanteen.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public class Dtos {

    // --- Auth DTOs ---
    public record StudentRegisterRequest(
            @NotBlank(message = "Full name is required") String fullName,
            @NotBlank(message = "College email is required") @Email(message = "Invalid email format") String collegeEmail,
            @NotBlank(message = "Password is required") @Size(min = 6, message = "Password must be at least 6 characters") String password
    ) {}

    public record StudentLoginRequest(
            @NotBlank @Email String collegeEmail,
            @NotBlank String password
    ) {}

    public record AdminLoginRequest(
            @NotBlank String username,
            @NotBlank String password
    ) {}

    public record AuthResponse(
            String token,
            String role,
            Long userId,
            String name,
            String identifier
    ) {}

    // --- Menu DTOs ---
    public record FoodItemRequest(
            @NotNull Long categoryId,
            @NotBlank String name,
            String description,
            @NotNull @DecimalMin("0.00") BigDecimal price,
            @NotBlank String imageUrl,
            @NotNull @Min(0) Integer availableQty,
            @NotNull Boolean isAvailable
    ) {}

    // --- Order DTOs ---
    public record OrderItemPayload(
            @NotNull Long foodItemId,
            @NotNull @Min(1) Integer quantity
    ) {}

    public record PlaceOrderRequest(
            @NotEmpty(message = "Cart cannot be empty") @Valid List<OrderItemPayload> items,
            String pickupTime,
            String specialInstructions
    ) {}

    public record UpdateOrderStatusRequest(
            @NotBlank String status
    ) {}

    // --- Ingredient & Recipe DTOs ---
    public record IngredientRequest(
            @NotBlank String name,
            @NotBlank String unit,
            @NotNull @DecimalMin("0.000") BigDecimal currentStock,
            @NotNull @DecimalMin("0.000") BigDecimal minThreshold
    ) {}

    public record RecipeMappingRequest(
            @NotNull Long foodItemId,
            @NotNull Long ingredientId,
            @NotNull @DecimalMin("0.001") BigDecimal quantityRequired
    ) {}

    public record ManualIngredientUsageRequest(
            @NotNull Long ingredientId,
            @NotNull @DecimalMin("0.001") BigDecimal quantityUsed,
            LocalDate usageDate,
            String remarks
    ) {}

    // --- Preparation & Waste DTOs ---
    public record FoodPreparationRequest(
            @NotNull Long foodItemId,
            @NotNull @Min(1) Integer preparedQty,
            LocalDate prepDate,
            Boolean addToMenuStock
    ) {}

    public record WasteRecordRequest(
            @NotNull Long foodItemId,
            @NotNull @Min(0) Integer preparedQty,
            @NotNull @Min(0) Integer soldQty,
            LocalDate recordDate,
            String notes
    ) {}

    // --- Dashboard & Report DTOs ---
    public record PopularItemStat(String foodName, long totalSold, BigDecimal revenue) {}

    public record DashboardSummaryResponse(
            long totalOrdersToday,
            BigDecimal totalSalesToday,
            long pendingOrdersCount,
            long readyForCollectionCount,
            int totalWastageToday,
            List<PopularItemStat> popularItems,
            List<String> lowStockAlerts
    ) {}

    public record FoodReportRow(
            Long foodItemId,
            String foodName,
            String categoryName,
            int preparedQty,
            int soldQty,
            int leftoverQty,
            BigDecimal salesRevenue
    ) {}

    public record DailyReportResponse(
            LocalDate date,
            long totalOrders,
            BigDecimal totalSales,
            int totalPrepared,
            int totalSold,
            int totalLeftover,
            List<FoodReportRow> itemBreakdown
    ) {}
}