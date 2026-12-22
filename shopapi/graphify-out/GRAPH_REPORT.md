# Graph Report - shopapi  (2026-12-22)

## Corpus Check
- 28 files · ~2,624 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 246 nodes · 458 edges · 17 communities (7 shown, 10 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- order_service.py
- auth_routes.py
- security.py
- models.py
- models.py
- product_routes.py
- CLAUDE.md
- order_routes.py
- my_orders
- EmailClient

## God Nodes (most connected - your core abstractions)
1. `AuthService` - 16 edges
2. `ProductRepository` - 15 edges
3. `OrderService` - 14 edges
4. `BaseRepository` - 14 edges
5. `OrderRepository` - 13 edges
6. `get_settings()` - 13 edges
7. `UserRepository` - 12 edges
8. `EmailClient` - 12 edges
9. `RefreshTokenRepository` - 11 edges
10. `Order` - 10 edges

## Surprising Connections (you probably didn't know these)
- `OrderService` --uses--> `EmailClient`  [INFERRED]
  app/services/order_service.py → app/notifications/email_client.py
- `OrderService` --uses--> `OrderRepository`  [INFERRED]
  app/services/order_service.py → app/repositories/order_repo.py
- `AuthService` --uses--> `EmailClient`  [INFERRED]
  app/auth/service.py → app/notifications/email_client.py
- `AuthService` --uses--> `RefreshTokenRepository`  [INFERRED]
  app/auth/service.py → app/repositories/user_repo.py
- `AuthService` --uses--> `UserRepository`  [INFERRED]
  app/auth/service.py → app/repositories/user_repo.py

## Import Cycles
- 2-file cycle: `app/db/models.py -> app/db/session.py -> app/db/models.py`

## Communities (17 total, 10 thin omitted)

### Community 0 - "order_service.py"
Cohesion: 0.08
Nodes (6): Product, ProductRepository, OrderService, PaymentError, PaymentGateway, get_logger()

### Community 1 - "auth_routes.py"
Cohesion: 0.11
Nodes (8): Credentials, login(), logout(), me(), refresh(), RefreshRequest, register(), AuthService

### Community 2 - "security.py"
Cohesion: 0.09
Nodes (9): create_access_token(), decode_access_token(), generate_refresh_token(), hash_password(), hash_refresh_token(), verify_password(), AuthError, get_settings() (+1 more)

### Community 3 - "models.py"
Cohesion: 0.11
Nodes (5): RefreshToken, TimestampMixin, User, RefreshTokenRepository, UserRepository

### Community 4 - "models.py"
Cohesion: 0.10
Nodes (4): Order, OrderItem, BaseRepository, OrderRepository

### Community 5 - "product_routes.py"
Cohesion: 0.12
Nodes (5): create_product(), get_product(), list_products(), ProductIn, require_admin()

### Community 7 - "order_routes.py"
Cohesion: 0.07
Nodes (13): OrderIn, OrderLine, place_order(), get_current_user(), TokenError, db_session(), get_db(), get_engine() (+5 more)

## Knowledge Gaps
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `BaseRepository` connect `models.py` to `order_service.py`, `models.py`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `AuthService` (e.g. with `EmailClient` and `RefreshTokenRepository`) actually correct?**
  _`AuthService` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `order_service.py` be split into smaller, more focused modules?**
  _Cohesion score 0.0796221322537112 - nodes in this community are weakly interconnected._
- **Why does `EmailClient` connect `EmailClient` to `order_service.py`, `auth_routes.py`, `security.py`, `models.py`?**
  _High betweenness centrality (0.095) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `ProductRepository` (e.g. with `Product` and `OrderService`) actually correct?**
  _`ProductRepository` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `auth_routes.py` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Why does `ProductRepository` connect `order_service.py` to `models.py`, `product_routes.py`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._