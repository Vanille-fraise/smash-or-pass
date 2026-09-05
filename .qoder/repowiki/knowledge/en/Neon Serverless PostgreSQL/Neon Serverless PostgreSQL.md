---
kind: external_dependency
name: Neon Serverless PostgreSQL
slug: neon-database
category: external_dependency
category_hints:
    - vendor_identity
    - client_constraint
scope:
    - '**'
---

Serverless PostgreSQL database provider accessed via @neondatabase/serverless driver. Configured through DATABASE_URL environment variable with Drizzle ORM for schema management. Supports connection pooling and serverless deployment patterns. Used as the primary data store for users, lists, cards, reviews, and moderation logs.