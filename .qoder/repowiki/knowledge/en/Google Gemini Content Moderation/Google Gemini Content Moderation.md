---
kind: external_dependency
name: Google Gemini Content Moderation
slug: google-gemini-ai
category: external_dependency
category_hints:
    - vendor_identity
    - sdk_real_api
scope:
    - '**'
---

AI-powered content moderation service using Google's Gemini 2.5 Flash Lite model to analyze images and text for policy violations. Handles card content moderation (images + metadata) and list name/thumbnail validation. Returns structured JSON responses with appropriate/inappropriate decisions and reasons. Requires GEMINI_API_KEY environment variable. Supports multiple image formats including webp, jpeg, png, heic, heif.