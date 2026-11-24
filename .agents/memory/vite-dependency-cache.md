---
name: Vite dependency cache
description: Distinguishing stale Vite React prebundles from an actual installed-package mismatch
---

When a React patch upgrade produces a runtime React/React DOM version mismatch, compare the installed package versions with the versions embedded in Vite's dependency prebundles before changing dependencies again.

**Why:** The installed packages matched after the Clerk-compatible patch upgrade, but a previously cached React DOM prebundle still contained the old version. Restarting the service alone did not rebuild it.

**How to apply:** If installed versions match but the bundle reports an older one, remove only that artifact's generated Vite dependency cache and restart its managed workflow. Do not downgrade the auth SDK or change application code to work around a stale bundle.
