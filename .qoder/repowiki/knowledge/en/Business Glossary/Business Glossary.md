---
kind: business_term
name: Business Glossary
category: business_term
scope:
    - '**'
---

### Moderation Log
- Definition：Audit trail table that records all content moderation actions before deletion. Captures card details (name, description, image URL), list information (ID, name), creator information (ID, username), rejection reason, moderation type (card_content, list_name, list_thumbnail), and timestamp. Created to preserve context of filtered content even after database deletion.
- Aliases：moderation_log、filtered elements log

### Smash or Pass
- Definition：Core voting mechanism where users vote 'smash' (approve) or 'pass' (reject) on cards within curated lists. The system tracks vote distribution and calculates 'smash percentage' as a key metric for list quality assessment.
- Aliases：smash %、vote distribution

### List Privacy Levels
- Definition：Three-tier visibility system for user-created lists: 'public' (fully visible), 'private' (hidden from general browsing), and 'unlisted' (accessible only via direct link). Used for filtering and displaying appropriate content based on user permissions.
- Aliases：privacy enum、visibility status

### Verification Status
- Definition：Quality assurance states for lists and cards: 'not_checked' (initial state), 'under_verification' (in review process), and 'verified' (approved by moderators). Tracks the moderation workflow lifecycle.
- Aliases：verified enum、verification states

### Inappropriate Card Publish Attempts
- Definition：Counter tracking how many times a user has attempted to publish content flagged as inappropriate during moderation. Used for user reputation scoring and potential account restrictions.
- Aliases：inappropriate attempts、user violation count

### Drilldown Modal
- Definition：Interactive dashboard feature allowing administrators to click on any row (lists, users, moderation entries) to view detailed information in a modal overlay. Supports three modes: list-cards (showing cards within a list), user-lists (showing all lists by a user), and moderation-log (showing filtered content details).
- Aliases：detail modal、interactive drilldown

### Period Selector
- Definition：Dashboard time range filter allowing administrators to view metrics across different periods: 3d, 7d, 28d (days) and 3m, 6m, 9m, 12m (months). Affects all KPI calculations, charts, and data queries in the admin dashboard.
- Aliases：time period filter、date range selector
