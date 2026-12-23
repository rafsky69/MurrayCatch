# MurrayCatch AI

A mobile-first Murray River fish identifier and rules reference built with Vite, React, TypeScript, Tailwind CSS 4 and the official Cloudflare Vite plugin. The field guide and sample fish work offline; photo identification uses Gemini when the Worker has a key and the device is online.

## Local development

```sh
npm install
npm run dev
```

`npm run build` type-checks the app and Worker and produces the Cloudflare Vite build. `npm run preview` previews the built app.

## Deploy to Cloudflare Workers

1. Connect the Git repository in Cloudflare Workers Builds and use `npm run build` as the build command and `npm run deploy` as the deploy command. The Cloudflare Vite plugin configures the Worker and SPA assets; `wrangler.jsonc` also records the Worker entry and SPA fallback for Wrangler-based deployment.
2. In the Worker dashboard, open **Settings → Variables and Secrets → Add** and create `GEMINI_API_KEY` as an encrypted secret. Do not put the key in client-side code or commit it to the repository.
3. Alternatively, set it from a trusted terminal with `npx wrangler secret put GEMINI_API_KEY`, then deploy with `npx cf deploy` (`npm run deploy`).

Without a key, or when the identification service cannot be reached, photo identification displays an offline fallback message. The sample tests, fish guide, rules and safety information remain available on the device. Install the PWA while online once so its app shell and assets are cached for later offline use.

## Rules and safety

`src/data/murrayFishRules.ts` contains the 13 species and the quick-reference rules for the three selectable regions. Regulations, exceptions and health alerts can change and may vary by waterway. Always confirm current rules with NSW DPI, Victorian Fisheries Authority or PIRSA and check local water-quality alerts before fishing or eating a catch. AI identification is not a legal determination; when uncertain, release the fish carefully.
