package com.smartcanteen.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ingredient_usage")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class IngredientUsage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ingredient_id", nullable = false)
    private Ingredient ingredient;

    @Column(name = "quantity_used", nullable = false, precision = 10, scale = 3)
    private BigDecimal quantityUsed;

    @Column(name = "usage_date", nullable = false)
    private LocalDate usageDate;

    @Column(name = "source_type", nullable = false)
    private String sourceType; // AUTO_PREPARATION or MANUAL_ENTRY

    @Column(length = 255)
    private String remarks;

    @Column(name = "recorded_by", length = 100)
    private String recordedBy;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
}