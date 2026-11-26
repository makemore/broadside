---
name: broadside
description: Draft and publish social media posts with the broadside CLI (Bluesky now, more networks coming). Use when the person asks to post, announce, share or schedule something on social media for one of their brands.
---

# Posting with Broadside

You draft; a person approves; then you post. Never approve a draft yourself unless the person has
clearly told you to post this exact text.

1. **Draft** one post per brand, in that brand's voice:
   `broadside draft "TEXT" --brand BRAND --to bluesky --json`
   If it fails a platform's limit, shorten it and try again.
2. **Show** the person the text and the draft id, and ask for a yes.
3. On a yes, `broadside approve ID --json`, then `broadside post ID --json`.
4. **Report** each platform's `url`. A `partial` status means some networks failed: say which, and why
   (`results.<platform>.error`). Running `post` again only retries those.

`broadside list --json` shows every draft and its status. Credentials come from environment variables
(`BROADSIDE_<BRAND>_<PLATFORM>_HANDLE` / `_PASSWORD`). Never ask for them in chat, and never put them on
a command line.
