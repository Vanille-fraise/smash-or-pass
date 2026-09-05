---
kind: external_dependency
name: Cloudflare R2 Object Storage
slug: cloudflare-r2
category: external_dependency
category_hints:
    - vendor_identity
    - client_constraint
scope:
    - '**'
---

Primary object storage service for user-uploaded images and media files. Uses AWS S3-compatible API via aws4fetch SDK with presigned URLs for direct client uploads. Configured through environment variables (CLOUDFLARE_R2_ACCOUNT_ID, ACCESS_KEY_ID, SECRET_ACCESS_KEY, BUCKET_NAME). Supports both development and production public URLs. Images remain orphaned when database records are deleted during moderation - only DB rows are removed, not R2 files.