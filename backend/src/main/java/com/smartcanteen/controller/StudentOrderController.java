package com.smartcanteen.controller;

import com.smartcanteen.dto.Dtos.PlaceOrderRequest;
import com.smartcanteen.entity.Order;
import com.smartcanteen.service.OrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/student/orders")
@RequiredArgsConstructor
public class StudentOrderController {

    private final OrderService orderService;

    @PostMapping
    public ResponseEntity<Order> placeOrder(@Valid @RequestBody PlaceOrderRequest request, Authentication auth) {
        Long studentId = (Long) auth.getPrincipal();
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.placePreOrder(studentId, request));
    }

    @GetMapping
    public ResponseEntity<List<Order>> getMyOrders(Authentication auth) {
        Long studentId = (Long) auth.getPrincipal();
        return ResponseEntity.ok(orderService.getStudentOrders(studentId));
    }

    @GetMapping("/track/{tokenNumber}")
    public ResponseEntity<Order> trackOrder(@PathVariable String tokenNumber) {
        return ResponseEntity.ok(orderService.getOrderByToken(tokenNumber));
    }
}