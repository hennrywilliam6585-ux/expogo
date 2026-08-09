---
name: Mobile location permissions
description: Native iOS location permissions depend on app.json values being included in a rebuilt native app.
---

The location-sharing mobile app must declare both foreground and background iOS usage descriptions, plus the location background mode. Changes to these values do not reach an already-installed iOS build; the app must be rebuilt and reinstalled. Background location testing should use a development or standalone native build rather than relying only on the web preview.

**Why:** iOS validates location usage strings from the compiled Info.plist, while Expo web preview and an existing installed binary do not consume later app.json edits.

**How to apply:** When changing location permission behavior, update the static Expo config first, keep the location plugin aligned, then rebuild/reinstall the native app and verify the mobile workflow separately.