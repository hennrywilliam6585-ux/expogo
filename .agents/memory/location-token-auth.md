---
name: Location token authentication
description: Rules for reliable token-gated location updates from foreground and background mobile tasks.
---

Token-gated mobile location updates should attach the persisted invite token explicitly on each foreground and background request, while still configuring a shared auth getter. This prevents the first start request or a background task from racing client initialization and silently omitting authorization.

**Why:** Native background tasks and storage initialization can run independently of the visible screen, so relying on only screen state or setup timing can produce false “invalid token” errors.

**How to apply:** Normalize and trim the stored token, validate it with an immediate foreground update before starting background tracking, and surface invalid/stopped-token errors without leaving a native task running.