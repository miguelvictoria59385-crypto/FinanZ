# Diagrama Entidad-Relación (ERD) — FinanZ V1.0.0

Modelo relacional real generado a partir de las migraciones Flyway de PostgreSQL:
- [`V1__init_schema.sql`](../backend/src/main/resources/db/migration/V1__init_schema.sql)
- [`V2__seed_base_categories.sql`](../backend/src/main/resources/db/migration/V2__seed_base_categories.sql)
- [`V3__add_user_currency.sql`](../backend/src/main/resources/db/migration/V3__add_user_currency.sql)
- [`V4__create_revoked_tokens.sql`](../backend/src/main/resources/db/migration/V4__create_revoked_tokens.sql)

```mermaid
erDiagram
    users {
        BIGSERIAL id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR role
        BOOLEAN active
        VARCHAR currency "Default COP (V3)"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    categories {
        BIGSERIAL id PK
        VARCHAR name
        VARCHAR type "INCOME | EXPENSE"
        VARCHAR color
        VARCHAR icon
        BOOLEAN is_default
        BIGINT user_id FK "Nullable para categorias base"
        TIMESTAMP created_at
    }

    transactions {
        BIGSERIAL id PK
        BIGINT user_id FK
        BIGINT category_id FK
        VARCHAR type "INCOME | EXPENSE"
        NUMERIC amount "NUMERIC(15,2) > 0"
        VARCHAR description
        DATE transaction_date
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    budgets {
        BIGSERIAL id PK
        BIGINT user_id FK
        BIGINT category_id FK "Nullable para presupuesto global"
        INTEGER month "1..12"
        INTEGER year "2000..2100"
        NUMERIC limit_amount "NUMERIC(15,2) > 0"
        INTEGER alert_threshold_pct "1..100"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    saving_goals {
        BIGSERIAL id PK
        BIGINT user_id FK
        VARCHAR name
        NUMERIC target_amount "NUMERIC(15,2) > 0"
        NUMERIC current_amount "NUMERIC(15,2) >= 0"
        DATE deadline
        VARCHAR status "IN_PROGRESS | COMPLETED | CANCELLED"
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    goal_contributions {
        BIGSERIAL id PK
        BIGINT saving_goal_id FK
        BIGINT user_id FK
        NUMERIC amount "NUMERIC(15,2) > 0"
        DATE contribution_date
        VARCHAR note
        TIMESTAMP created_at
    }

    revoked_tokens {
        BIGSERIAL id PK
        VARCHAR token_jti UK
        BIGINT user_id FK
        TIMESTAMPTZ expires_at
        TIMESTAMPTZ revoked_at
        VARCHAR reason
    }

    users ||--o{ categories : "posee (opcional)"
    users ||--o{ transactions : "registra"
    categories ||--o{ transactions : "clasifica"
    users ||--o{ budgets : "define"
    categories ||--o{ budgets : "delimita (opcional)"
    users ||--o{ saving_goals : "crea"
    saving_goals ||--o{ goal_contributions : "recibe"
    users ||--o{ goal_contributions : "aporta"
    users ||--o{ revoked_tokens : "revoca"
```

## Notas de Integridad y Restricciones

- **Moneda y precisión (`NUMERIC(15, 2)`):** `transactions.amount`, `budgets.limit_amount`, `saving_goals.target_amount`, `saving_goals.current_amount` y `goal_contributions.amount` garantizan precisión decimal exacta para montos en **COP**.
- **Eliminación referencial:** `ON DELETE CASCADE` desde `users` hacia todas sus entidades dependientes y desde `saving_goals` hacia `goal_contributions`; `ON DELETE RESTRICT` desde `categories` hacia `transactions` para preservar integridad histórica.
- **Índices únicos parciales:** `uq_categories_default_name_type`, `uq_categories_user_name_type`, `uq_budgets_global_month`, `uq_budgets_category_month` y `ux_revoked_tokens_jti`.
