# Broadside

**One post, every network. Agent-first, from your terminal, with your own keys.**

Most "post everywhere" tools for AI agents are a thin client on someone else's hosted service: your posts
and tokens go through their servers, and you pay per brand. Broadside talks to each platform directly,
from your machine, using developer apps and keys you own. No middleman, no subscription, no dashboard.

It's built for agents (Claude Code, Codex, Cursor, anything with a shell) and the people who approve them:

- **Draft → approve → post.** An agent can draft all day; nothing goes out until a person approves it.
- **Plain files.** Each draft is a JSON file in `~/.broadside/drafts/`, and every attempt is appended
  to `~/.broadside/log.jsonl`. Easy to read, diff, back up or audit.
- **Safe retries.** If one network fails, the draft is `partial`; posting again only retries what failed.
- **Many brands.** Credentials are scoped per brand, so one machine can run several accounts.
- **`--json` everywhere**, plus a [SKILL.md](SKILL.md) that teaches an agent the workflow.
- **Zero dependencies.** Node 20+ and nothing else.

## Quick start

```sh
npm install -g github:makemore/broadside

# Credentials come from the environment only, never from flags or draft files.
export BROADSIDE_GROVE_BLUESKY_HANDLE=grove.bsky.social
export BROADSIDE_GROVE_BLUESKY_PASSWORD=xxxx-xxxx-xxxx-xxxx   # a Bluesky app password

broadside draft "We just shipped dark mode 🌙" --brand grove --to bluesky
broadside list
broadside approve 2026-11-26-a1b2c3
broadside post 2026-11-26-a1b2c3
```

## Platforms

| Platform | Status | What you need |
|---|---|---|
| Bluesky | ✅ text posts | An [app password](https://bsky.app/settings/app-passwords) |
| LinkedIn (personal profile) | planned | A LinkedIn app with "Share on LinkedIn" (self-serve) |
| Facebook Pages, Instagram business | planned | Your own Meta app |
| Threads | planned | Threads API access through your Meta app |
| Mastodon | planned | An access token from your instance |
| LinkedIn company pages | later | LinkedIn must approve the Community Management API |
| X | later | A paid API tier for meaningful volume |
| TikTok, YouTube | later | Posts stay private until the platform audits your app |

The hard part of "post everywhere" isn't code, it's each platform's access rules. Every adapter will ship
with a short guide to getting your own keys.

## Adding a platform

An adapter is one file in `src/adapters/` exporting `name`, an optional `check(text)` that returns a
problem string, and `post({ text, creds, fetch })` that returns `{ id, url }`. Register it in
`src/core.js` and add a test with a fake `fetch`. See `bluesky.js`.

## Roadmap

Images and video, scheduling (`--at`), per-platform text variants, an MCP server over the same core,
and the adapters above.

## Licence

MIT
