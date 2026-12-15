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
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final StudentRepository studentRepository;
    private final FoodItemRepository foodItemRepository;

    @Transactional
    public Order placePreOrder(Long studentId, PlaceOrderRequest req) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student account not found"));

        Order order = Order.builder()
                .tokenNumber(generateUniqueToken())
                .student(student)
                .status(OrderStatus.ORDER_PLACED)
                .pickupTime(req.pickupTime())
                .specialInstructions(req.specialInstructions())
                .totalAmount(BigDecimal.ZERO)
                .build();

        BigDecimal total = BigDecimal.ZERO;

        for (OrderItemPayload itemReq : req.items()) {
            FoodItem food = foodItemRepository.findById(itemReq.foodItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("Food item ID " + itemReq.foodItemId() + " not found"));

            if (!Boolean.TRUE.equals(food.getIsAvailable()) || food.getAvailableQty() < itemReq.quantity()) {
                throw new BusinessException("Insufficient stock for '" + food.getName() + "'. Available: " + food.getAvailableQty());
            }

            // Deduct live menu stock
            int remaining = food.getAvailableQty() - itemReq.quantity();
            food.setAvailableQty(remaining);
            if (remaining == 0) {
                food.setIsAvailable(false);
            }
            foodItemRepository.save(food);

            BigDecimal subtotal = food.getPrice().multiply(BigDecimal.valueOf(itemReq.quantity()));
            total = total.add(subtotal);

            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .foodItem(food)
                    .quantity(itemReq.quantity())
                    .unitPrice(food.getPrice())
                    .subtotal(subtotal)
                    .build();

            order.getItems().add(orderItem);
        }

        order.setTotalAmount(total);
        return orderRepository.save(order);
    }

    public List<Order> getStudentOrders(Long studentId) {
        return orderRepository.findByStudentIdOrderByCreatedAtDesc(studentId);
    }

    public Order getOrderByToken(String tokenNumber) {
        return orderRepository.findByTokenNumber(tokenNumber.trim().toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException("No order found for token: " + tokenNumber));
    }

    public List<Order> getKitchenQueue(boolean includeCollected) {
        if (includeCollected) {
            return orderRepository.findAll();
        }
        return orderRepository.findByStatusInOrderByCreatedAtAsc(
                List.of(OrderStatus.ORDER_PLACED, OrderStatus.PREPARING, OrderStatus.READY_FOR_COLLECTION)
        );
    }

    @Transactional
    public Order updateOrderStatus(Long orderId, String newStatusStr) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        OrderStatus nextStatus;
        try {
            nextStatus = OrderStatus.valueOf(newStatusStr.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException("Invalid order status: " + newStatusStr);
        }

        order.setStatus(nextStatus);
        return orderRepository.save(order);
    }

    private String generateUniqueToken() {
        String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("ddMM"));
        String token;
        do {
            int rand = ThreadLocalRandom.current().nextInt(100, 999);
            token = "SC-" + datePart + "-" + rand;
        } while (orderRepository.findByTokenNumber(token).isPresent());
        return token;
    }
}