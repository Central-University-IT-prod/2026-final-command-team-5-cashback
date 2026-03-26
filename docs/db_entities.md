erDiagram
      USERS {
          uuid user_id PK
          string email UK
          string role
          string password
          long party_rk
          datetime created_at
          datetime updated_at
      }

      CASHBACKS {
          uuid cashback_id PK
          string name
          string eng_name
          string subtitle
          string icon_url
          string status
          decimal cashback_percent_min
          decimal cashback_percent_max
          decimal cashback_percent_default
          string cashback_percent_source
          string cashback_percent_model_version
          string model_category
          string period
          datetime created_at
          datetime updated_at
      }

      CASHBACK_BUDGETS {
          uuid cashback_budget_id PK
          uuid cashback_id FK
          string period
          decimal budget_limit
          decimal budget_reserved
          decimal budget_spent
          decimal budget_available
          boolean hard_cap
          string budget_state
          datetime updated_at
      }

      CASHBACK_PERCENT_PREDICTIONS {
          uuid prediction_id PK
          uuid cashback_id FK
          string period
          decimal predicted_cashback_percent
          string model_version
          decimal confidence
          text features_json
          datetime predicted_at
      }

      CLIENT_FEATURE_SNAPSHOTS {
          uuid snapshot_id PK
          uuid user_id FK
          string period
          string feature_version
          text socdem_json
          text behavior_json
          text category_facts_json
          datetime snapshot_at
      }

      RECOMMENDATION_SESSIONS {
          uuid recommendation_session_id PK
          uuid user_id FK
          string period
          text items_json
          datetime created_at
      }

      CLIENT_CASHBACK_SELECTIONS {
          uuid selection_id PK
          uuid user_id FK
          uuid cashback_id FK
          uuid recommendation_session_id
          string period
          int source_rank
          decimal selected_cashback_percent
          string state
          string idempotency_key UK
          datetime selected_at
      }

      CASHBACK_SPEND_EVENTS {
          uuid spend_event_id PK
          uuid user_id FK
          uuid cashback_id FK
          string period
          decimal amount_spent
          decimal cashback_percent_applied
          decimal cashback_saved
          string idempotency_key UK
          datetime spent_at
      }

      CLIENT_CASHBACK_PROGRESS {
          uuid progress_id PK
          uuid user_id FK
          uuid cashback_id FK
          string period
          decimal total_spent
          decimal total_saved
          long spend_operations
          datetime updated_at
      }

      CLIENT_TOTAL_PROGRESS {
          uuid total_progress_id PK
          uuid user_id FK
          string period
          decimal total_spent
          decimal total_saved
          long spend_operations
          datetime updated_at
      }

      CASHBACK_STATS {
          uuid cashback_stats_id PK
          uuid cashback_id FK
          string period
          long impressions
          long selections
          decimal selection_rate
          long spend_operations
          decimal gmv_fact
          decimal cashback_fact
          decimal cost_rate_fact
          datetime updated_at
      }

      AUDIT_EVENTS {
          uuid event_id PK
          string entity_type
          string entity_id
          string action
          string actor_id
          text before_json
          text after_json
          datetime created_at
      }

      USERS ||--o{ CLIENT_FEATURE_SNAPSHOTS : has
      USERS ||--o{ RECOMMENDATION_SESSIONS : has
      USERS ||--o{ CLIENT_CASHBACK_SELECTIONS : has
      USERS ||--o{ CASHBACK_SPEND_EVENTS : has
      USERS ||--o{ CLIENT_CASHBACK_PROGRESS : has
      USERS ||--o{ CLIENT_TOTAL_PROGRESS : has

      CASHBACKS ||--o{ CASHBACK_BUDGETS : has
      CASHBACKS ||--o{ CASHBACK_PERCENT_PREDICTIONS : has
      CASHBACKS ||--o{ CLIENT_CASHBACK_SELECTIONS : has
      CASHBACKS ||--o{ CASHBACK_SPEND_EVENTS : has
      CASHBACKS ||--o{ CLIENT_CASHBACK_PROGRESS : has
      CASHBACKS ||--o{ CASHBACK_STATS : has
