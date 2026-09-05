---
kind: external_dependency
name: Vercel Blob Storage
slug: vercel-blob
category: external_dependency
category_hints:
    - vendor_identity
scope:
    - '**'
---

Alternative blob storage option mentioned in README configuration. Uses BLOB_READ_WRITE_TOKEN environment variable for upload token generation and blob deletion. Marked as sensitive in Vercel platform. Appears to be a backup or alternative storage solution alongside Cloudflare R2.