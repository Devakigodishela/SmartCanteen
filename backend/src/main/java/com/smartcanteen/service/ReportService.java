package com.smartcanteen.service;

import com.smartcanteen.dto.Dtos.*;
import com.smartcanteen.entity.*;
import com.smartcanteen.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReportService {

    private final OrderRepository orderRepository;
    private final WasteRecordRepository wasteRecordRepository;
    private final FoodPreparationRepository foodPreparationRepository;
    private final IngredientRepository ingredientRepository;
    private final FoodItemRepository foodItemRepository;

    public DashboardSummaryResponse getDashboardSummary() {
        LocalDate today = LocalDate.now();
        LocalDateTime start = today.atStartOfDay();
        LocalDateTime end = today.atTime(LocalTime.MAX);

        long totalOrders = orderRepository.countByCreatedAtBetween(start, end);
        BigDecimal totalSales = orderRepository.sumSalesBetween(start, end);
        long pendingOrders = orderRepository.countByStatusIn(List.of(OrderStatus.ORDER_PLACED, OrderStatus.PREPARING));
        long readyOrders = orderRepository.countByStatusIn(List.of(OrderStatus.READY_FOR_COLLECTION));

        int totalWastage = wasteRecordRepository.findByRecordDate(today).stream()
                .mapToInt(WasteRecord::getLeftoverQty)
                .sum();

        List<Order> todayOrders = orderRepository.findByCreatedAtBetweenOrderByCreatedAtDesc(start, end);
        Map<String, Long> qtyMap = new HashMap<>();
        Map<String, BigDecimal> revMap = new HashMap<>();

        for (Order o : todayOrders) {
            for (OrderItem item : o.getItems()) {
                String name = item.getFoodItem().getName();
                qtyMap.merge(name, (long) item.getQuantity(), Long::sum);
                revMap.merge(name, item.getSubtotal(), BigDecimal::add);
            }
        }

        List<PopularItemStat> popularItems = qtyMap.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .limit(5)
                .map(e -> new PopularItemStat(e.getKey(), e.getValue(), revMap.getOrDefault(e.getKey(), BigDecimal.ZERO)))
                .toList();

        List<String> lowStockAlerts = ingredientRepository.findLowStockIngredients().stream()
                .map(i -> i.getName() + " (" + i.getCurrentStock() + " " + i.getUnit() + " left)")
                .toList();

        return new DashboardSummaryResponse(
                totalOrders, totalSales, pendingOrders, readyOrders, totalWastage, popularItems, lowStockAlerts
        );
    }

    public DailyReportResponse getDailyReport(LocalDate date) {
        LocalDate target = (date != null) ? date : LocalDate.now();
        LocalDateTime start = target.atStartOfDay();
        LocalDateTime end = target.atTime(LocalTime.MAX);

        List<Order> orders = orderRepository.findByCreatedAtBetweenOrderByCreatedAtDesc(start, end);
        List<FoodPreparation> preps = foodPreparationRepository.findByPrepDateOrderByCreatedAtDesc(target);
        List<WasteRecord> wastes = wasteRecordRepository.findByRecordDate(target);
        List<FoodItem> allFoods = foodItemRepository.findAll();

        Map<Long, Integer> soldMap = new HashMap<>();
        Map<Long, BigDecimal> revMap = new HashMap<>();
        for (Order o : orders) {
            for (OrderItem oi : o.getItems()) {
                Long fid = oi.getFoodItem().getId();
                soldMap.merge(fid, oi.getQuantity(), Integer::sum);
                revMap.merge(fid, oi.getSubtotal(), BigDecimal::add);
            }
        }

        Map<Long, Integer> prepMap = preps.stream()
                .collect(Collectors.groupingBy(p -> p.getFoodItem().getId(), Collectors.summingInt(FoodPreparation::getPreparedQty)));

        Map<Long, WasteRecord> wasteMap = wastes.stream()
                .collect(Collectors.toMap(w -> w.getFoodItem().getId(), w -> w, (a, b) -> b));

        List<FoodReportRow> rows = new ArrayList<>();
        int sumPrep = 0, sumSold = 0, sumLeftover = 0;

        for (FoodItem food : allFoods) {
            WasteRecord wr = wasteMap.get(food.getId());
            int prepared = (wr != null) ? wr.getPreparedQty() : prepMap.getOrDefault(food.getId(), 0);
            int sold = (wr != null) ? wr.getSoldQty() : soldMap.getOrDefault(food.getId(), 0);
            int leftover = (wr != null) ? wr.getLeftoverQty() : Math.max(0, prepared - sold);
            BigDecimal rev = revMap.getOrDefault(food.getId(), BigDecimal.ZERO);

            if (prepared > 0 || sold > 0 || leftover > 0) {
                rows.add(new FoodReportRow(food.getId(), food.getName(), food.getCategory().getName(), prepared, sold, leftover, rev));
                sumPrep += prepared;
                sumSold += sold;
                sumLeftover += leftover;
            }
        }

        BigDecimal totalSales = orders.stream().map(Order::getTotalAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new DailyReportResponse(target, orders.size(), totalSales, sumPrep, sumSold, sumLeftover, rows);
    }
}