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
broadside setup
```

`setup` walks you through it: pick a brand, pick a platform, and it takes you step by step, opening
the exact settings page you need (and the sign-up page if the brand has no account yet). Paste what it
asks for, it **logs in for real to check**, and only then saves. Secrets are hidden as you type and
stored in `~/.broadside/credentials.json`, readable only by you.

```text
$ broadside setup
Which brand is this for? grove

Platforms for grove
  1. Bluesky                              ready to connect
  2. Mastodon                             ready to connect
  3. LinkedIn                             keys only, posting coming soon
  ...
Pick a number (Enter for Bluesky):

Step 1 of 2. Open App Passwords (Settings → Privacy and security → App passwords)
  https://bsky.app/settings/app-passwords
  Enter to open it, s to skip:
...
✓ Connected grove as @grove.bsky.social.
```

Then:

```sh
broadside status --check                       # every brand × platform, verified live
broadside draft "We just shipped dark mode 🌙" --brand grove   # goes to all of grove's connected platforms
broadside approve 2026-11-26-a1b2c3
broadside post 2026-11-26-a1b2c3
```

**For agents and scripts:** `broadside setup bluesky --brand grove --json` prints the guide (steps, links,
fields and env var names) so an agent can walk a person through it, and
`echo '{"handle":"…","password":"…"}' | broadside setup bluesky --brand grove --stdin` checks and saves
without prompts. Env vars `BROADSIDE_<BRAND>_<PLATFORM>_<FIELD>` override saved credentials (handy in CI).

## Platforms

| Platform | Posting | Setup takes | What you need |
|---|---|---|---|
| Bluesky | ✅ text | 2 minutes | An app password |
| Mastodon | ✅ text | 3 minutes | An access token from your server |
| LinkedIn | guide ready, posting soon | 10 minutes | A developer app on a company page. Company-page posting needs LinkedIn's approval (weeks), so request it early |
| Meta (Facebook, Instagram, Threads) | guide ready, posting soon | 15 minutes | One Meta app. Your own pages work while it's in development mode |
| X | guide ready, posting soon | 10 minutes | A developer app; the free tier allows very few posts |
| TikTok | guide ready, posting soon | — | Posts stay private until TikTok audits your app |
| YouTube | guide ready, posting soon | — | Uploads stay private until Google verifies your app |

Every guide lives in [`src/platforms.js`](src/platforms.js): plain data, easy to fix when a platform moves
a button.

## Adding a platform

An adapter is one file in `src/adapters/` exporting an optional `check(text)` that returns a problem
string, `verify({ creds, fetch })` that returns `{ account }`, and `post({ text, creds, fetch })` that
returns `{ id, url }`. Attach it to the platform's guide in `src/platforms.js` and add a test with a fake
`fetch`. See `bluesky.js` and `mastodon.js`.

## Roadmap

LinkedIn and Meta posting (with a local OAuth sign-in, so no token copying), images and video, scheduling (`--at`), per-platform text variants, an MCP server over the same core,
and the adapters above.

## Licence

MIT
