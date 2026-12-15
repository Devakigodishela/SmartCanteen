package com.smartcanteen.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "waste_records")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class WasteRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "food_item_id", nullable = false)
    private FoodItem foodItem;

    @Column(name = "prepared_qty", nullable = false)
    private Integer preparedQty;

    @Column(name = "sold_qty", nullable = false)
    private Integer soldQty;

    @Column(name = "leftover_qty", nullable = false)
    private Integer leftoverQty;

    @Column(name = "record_date", nullable = false)
    private LocalDate recordDate;

    @Column(length = 255)
    private String notes;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}