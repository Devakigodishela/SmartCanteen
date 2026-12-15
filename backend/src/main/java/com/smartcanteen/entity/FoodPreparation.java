package com.smartcanteen.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "food_preparation")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class FoodPreparation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @Column(name = "prepared_qty", nullable = false)
    private Integer preparedQty;

    @Column(name = "prep_date", nullable = false)
    private LocalDate prepDate;

    @Column(name = "recorded_by", length = 100)
    private String recordedBy;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}