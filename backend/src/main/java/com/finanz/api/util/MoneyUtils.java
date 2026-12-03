package com.finanz.api.util;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Política centralizada de precisión monetaria para FinanZ.
 * Todos los cálculos monetarios utilizan BigDecimal con escala 2 y RoundingMode.HALF_UP.
 */
public final class MoneyUtils {

    public static final int MONEY_SCALE = 2;
    public static final RoundingMode ROUNDING_MODE = RoundingMode.HALF_UP;
    public static final BigDecimal HUNDRED = new BigDecimal("100");
    public static final BigDecimal ZERO = BigDecimal.ZERO.setScale(MONEY_SCALE, ROUNDING_MODE);

    private MoneyUtils() {
    }

    public static BigDecimal normalize(BigDecimal value) {
        if (value == null) {
            return ZERO;
        }
        return value.setScale(MONEY_SCALE, ROUNDING_MODE);
    }

    public static BigDecimal percentage(BigDecimal part, BigDecimal total) {
        if (part == null || total == null || total.compareTo(BigDecimal.ZERO) <= 0) {
            return ZERO;
        }
        return part.multiply(HUNDRED).divide(total, MONEY_SCALE, ROUNDING_MODE);
    }
}

