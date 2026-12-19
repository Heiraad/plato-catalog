# Assistant AI proxy

Cloudflare Worker (free tier: 100,000 requests/day) that holds the
Gemini API key server-side. The static site never contains the key.

Deploy (needs a Cloudflare account with Workers edit permission):

```sh
cd worker
npx wrangler deploy
npx wrangler secret put GEMINI_API_KEY
```

Then set `AI_ENDPOINT` in `assets/assistant.js` to the workers.dev URL
and bump the site version.

Privacy: the site sends only the user message, up to 6 history turns,
the parsed intent state, and up to 100 compact candidate items
(id, name, slot, price, hue) retrieved locally. No account, no owned
list, no photos, no personal data. The client validates every returned
item id, slot, price and budget against the real catalog and falls
back to the in-site engine when the Worker or Gemini is unavailable,
rate limited, or returns anything invalid.

Guards: origin allowlist (the GitHub Pages site + localhost), POST
only, 600-char message cap, 12 requests/minute/IP soft rate limit,
model fallback gemini-flash-lite-latest then gemini-flash-latest
(Gemini free tier quotas apply; quota exhaustion returns 502 and the
site falls back locally, never a bill without a billing account).
