---
kind: external_dependency
name: Firebase Authentication & Admin SDK
slug: firebase
category: external_dependency
category_hints:
    - vendor_identity
    - auth_protocol
scope:
    - '**'
---

Authentication provider using Firebase Auth for user identity management. Client-side Firebase SDK handles authentication flow, while server-side Firebase Admin SDK verifies ID tokens and manages admin operations. Requires FIREBASE_ADMIN_PRIVATE_KEY, FIREBASE_ADMIN_CLIENT_EMAIL, and FIREBASE_ADMIN_PROJECT_ID environment variables. Used for user session management and admin access control in dashboard endpoints.