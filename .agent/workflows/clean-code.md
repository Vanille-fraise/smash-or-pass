---
description: Clean the code base, remove duplicate code and useless code ans styling.
---

** Always check for global use before changeing / deleting to keep the app healthy on all its features **

* Run lint check
* Fix the lint feedbacks
* Read all the components:
 - Fix if any duplicates in code. If multiple components or code uses the same behavior, centralize it into a single place.
 - Fix dirty code. Code should be concise and clear. No magic numbers, every values used at different places in the code, must be centralized within a variable.
 - Fix useless variables and fields. If a field is present but never used in the code, it is a relicat of a past version, and should not clutter the current code. Remove it.
 - Remove code comments linked to a specific update or code change. Keep only useful comments about code behaviors or informations.
* Read the styling sheets:
 - Fix if some styling is useless.
 - Remove unecessary parameters.
* Remove unused script or files. Scripts created for a single time use should not remain in the code base.