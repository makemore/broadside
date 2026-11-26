// The onboarding guide for every platform: what you need, where to click, what to paste back.
// `ready` platforms can be verified and posted to; the rest have guides so you can get keys early.
import * as bluesky from './adapters/bluesky.js';
import * as mastodon from './adapters/mastodon.js';

export const platforms = {
  bluesky: {
    label: 'Bluesky',
    adapter: bluesky,
    effort: '2 minutes',
    account: { text: 'No account yet? Sign up (free)', url: 'https://bsky.app/' },
    steps: [
      { text: 'Open App Passwords (Settings → Privacy and security → App passwords)', url: 'https://bsky.app/settings/app-passwords' },
      { text: 'Click "Add App Password", name it "broadside", leave direct messages off, and copy it' },
    ],
    fields: [
      { key: 'handle', label: 'Handle', hint: 'e.g. grove.bsky.social or your own domain' },
      { key: 'password', label: 'App password', secret: true, hint: 'xxxx-xxxx-xxxx-xxxx, NOT your login password' },
    ],
  },

  mastodon: {
    label: 'Mastodon',
    adapter: mastodon,
    effort: '3 minutes',
    account: { text: 'No account yet? Pick a server', url: 'https://joinmastodon.org/servers' },
    fields: [
      { key: 'server', label: 'Server', hint: 'e.g. mastodon.social', default: 'mastodon.social' },
      { key: 'token', label: 'Access token', secret: true, hint: 'from the application page, "Your access token"' },
    ],
    // The link depends on the server, so steps are built after we ask for it.
    steps: (v) => [
      { text: 'Create an application (Preferences → Development → New application)', url: `https://${v.server || 'mastodon.social'}/settings/applications/new` },
      { text: 'Name it "broadside". Under scopes, untick everything except write:statuses and read:accounts, then Submit' },
      { text: 'Open the new application and copy "Your access token"' },
    ],
  },

  linkedin: {
    label: 'LinkedIn',
    effort: '10 minutes, then instant for your profile; company pages need LinkedIn approval (weeks)',
    account: { text: 'A LinkedIn app needs a company page to belong to. No page yet? Create one', url: 'https://www.linkedin.com/company/setup/new/' },
    steps: [
      { text: 'Create a developer app, linked to your company page', url: 'https://www.linkedin.com/developers/apps/new' },
      { text: 'Products tab: add "Share on LinkedIn" and "Sign In with LinkedIn using OpenID Connect" (both self-serve)' },
      { text: 'Auth tab: add http://localhost:8765/callback as a redirect URL, then copy the Client ID and Client Secret' },
      { text: 'To post as the company page too, request "Community Management API" on the Products tab now (it takes a while)', url: 'https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview' },
    ],
    fields: [
      { key: 'client_id', label: 'Client ID' },
      { key: 'client_secret', label: 'Client secret', secret: true },
    ],
  },

  meta: {
    label: 'Meta (Facebook, Instagram, Threads)',
    effort: '15 minutes; your own pages work without Meta review while the app is in development mode',
    account: { text: 'Need a Facebook Page first? Create one', url: 'https://www.facebook.com/pages/create' },
    steps: [
      { text: 'Instagram: switch it to a professional account and link it to the Facebook Page', url: 'https://help.instagram.com/502981923235522' },
      { text: 'Create a Meta app (type "Business"), and add the Facebook Login, Instagram and Threads products', url: 'https://developers.facebook.com/apps/' },
      { text: 'Settings → Basic: copy the App ID and App Secret' },
      { text: 'Optional: check any token in the Access Token Debugger', url: 'https://developers.facebook.com/tools/debug/accesstoken/' },
    ],
    fields: [
      { key: 'app_id', label: 'App ID' },
      { key: 'app_secret', label: 'App secret', secret: true },
    ],
  },

  x: {
    label: 'X (Twitter)',
    effort: '10 minutes; the free tier allows very few posts, so check the current tiers',
    steps: [
      { text: 'Open the developer portal and create a project and app', url: 'https://developer.x.com/en/portal/dashboard' },
      { text: 'User authentication settings: Read and write, type "Web App", callback http://localhost:8765/callback' },
      { text: 'Keys and tokens: generate the API key and secret, and the Access token and secret' },
    ],
    fields: [
      { key: 'api_key', label: 'API key' },
      { key: 'api_secret', label: 'API secret', secret: true },
      { key: 'access_token', label: 'Access token' },
      { key: 'access_secret', label: 'Access token secret', secret: true },
    ],
  },

  tiktok: {
    label: 'TikTok',
    effort: 'Posts stay private until TikTok audits your app',
    steps: [
      { text: 'Create an app and add the Content Posting API', url: 'https://developers.tiktok.com/apps' },
      { text: 'Copy the Client key and Client secret, then submit the app for audit so posts can be public' },
    ],
    fields: [
      { key: 'client_key', label: 'Client key' },
      { key: 'client_secret', label: 'Client secret', secret: true },
    ],
  },

  youtube: {
    label: 'YouTube',
    effort: 'Uploads stay private until Google verifies your app',
    steps: [
      { text: 'Enable the YouTube Data API v3 in a Google Cloud project', url: 'https://console.cloud.google.com/apis/library/youtube.googleapis.com' },
      { text: 'APIs & Services → Credentials: create an OAuth client ID of type "Desktop app", then copy its ID and secret', url: 'https://console.cloud.google.com/apis/credentials' },
    ],
    fields: [
      { key: 'client_id', label: 'Client ID' },
      { key: 'client_secret', label: 'Client secret', secret: true },
    ],
  },
};

export const ready = (p) => Boolean(platforms[p]?.adapter?.post);
export const stepsFor = (p, values = {}) => [platforms[p].steps].flat().flatMap((s) => (typeof s === 'function' ? s(values) : s));
export const adapters = Object.fromEntries(Object.entries(platforms).filter(([, v]) => v.adapter).map(([k, v]) => [k, v.adapter]));
