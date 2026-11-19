---
name: Telegram sign-in and social authorization
description: Stickman Director uses Telegram Mini App identity for app sign-in; provider authorization is only for social publishing.
---

Use only server-verified Telegram Mini App initData for Stickman Director sign-in. Persist the immutable Telegram user ID; never treat a Telegram username as proof of identity. The designated administrator is assigned from the signed Telegram username only during first account creation, then permissions remain bound to that Telegram user ID.

**Why:** the user explicitly replaced the earlier username/password direction with Telegram-only identity and a stable-ID administrator binding.

**How to apply:** validate raw initData HMAC with the bot token and enforce a short auth-date window before creating a session. Do not add password-based entry points. Provider authorization remains limited to social accounts used for direct video publishing; require approved developer app configuration before enabling it, otherwise keep guided/manual sharing available.
