---
name: broadside
description: Draft and publish social media posts with the broadside CLI, and help connect brands to platforms. Use when the person asks to post, announce or share something on social media for one of their brands, or to set up or connect a social account.
---

# Posting with Broadside

You draft; a person approves; then you post. Never approve a draft yourself unless the person has
clearly told you to post this exact text.

0. **Check what's connected:** `broadside status --json`. If a brand isn't connected, help set it up
   (below) before drafting.
1. **Draft** one post per brand, in that brand's voice. With no `--to`, it goes to every platform that
   brand has connected:
   `broadside draft "TEXT" --brand BRAND --json`
   If it fails a platform's limit, shorten it and try again.
2. **Show** the person the text and the draft id, and ask for a yes.
3. On a yes, `broadside approve ID --json`, then `broadside post ID --json`.
4. **Report** each platform's `url`. A `partial` status means some networks failed: say which, and why
   (`results.<platform>.error`). Running `post` again only retries those.

`broadside list --json` shows every draft and its status.

## Connecting a platform

Best: ask the person to run `broadside setup` in their own terminal. It walks them through every step,
opens the right pages, hides secrets as they type, and checks the login before saving.

If you're guiding them instead, `broadside setup PLATFORM --brand BRAND --json` gives you the steps,
links and fields. Walk them through it one step at a time, with the links. Never ask them to paste a
password, token or secret into chat, and never put one on a command line: they finish with
`broadside setup PLATFORM --brand BRAND` themselves.
