# Vever

A fictional Belgrade band site built with Next.js App Router, Payload, TypeScript, Tailwind and SQLite. Node 24 and npm 11 were used for verification.

## Local setup

On a fresh checkout, run these commands from the project root.

```sh
npm ci
cp .env.example .env
openssl rand -hex 32
```

Put the random value in PAYLOAD_SECRET. Keep the demo URL exactly http://localhost:3000, without a trailing slash. The current workspace already has an ignored .env and seeded DB.

```sh
npm run seed
npm run dev
```

Open [the site](http://localhost:3000) or [Payload](http://localhost:3000/admin). The first development request to each route group compiles it.

| Local role | Email | Demo password |
| --- | --- | --- |
| Admin | admin@example.com | NightTrain!2027 |
| Customers | luka@example.com, mina@example.com, ivan@example.com | NightTrain!2027 |

Never expose this DB or the sample accounts publicly. Development writes transactional messages and confirmation links to the server console. No live payments or messages are sent. For reset and newsletter links, open the URL and submit the confirmation form.

Seed runs migrations and looks up demo records before inserting them. For a complete reset, stop the server and run `NODE_ENV=development npm run seed:reset`. Type RESET at the prompt. This archives the **entire** local vever.db and media directory under timestamped backup names before rebuilding the demo, including any custom additions. Keep the backup files private. Reset is limited to local demo paths.

## Editorial workflow

- Edit Pages → Home and keep the slug `home`. Add, reorder or remove blocks and publish. On lists, leave Items empty for automatic selection, or choose records in display order. Featured Only filters the selected pool. Hero accepts an image or MP4. Use internal paths starting with / or absolute HTTPS URLs.
- Pages → Bio supplies the introduction and rich history. Members are sorted by Position. Use the active flag for former members. Additional published pages appear at their slug. Avoid reserved catalog, account and system paths.
- Header controls navigation and the logo override. Footer controls credits and links. Settings holds identity, contact details, default SEO, currency, manual checkout and instructions. The SR/EN switch saves a cookie. English is the fallback for untranslated fields. Some interface messages and sample articles remain in English.
- Dates on the website use Europe/Belgrade. Concerts move to Past at their start time. Streaming embeds accept HTTPS Spotify, Apple Music and Bandcamp embed URLs. YouTube players load on click. Replace demo video, streaming, ticket, social and contact destinations before launch.
- Products use major currency units, at most two decimal places. Use one Standard variant for a product with no choices. Each size/color combination has its own stock. The browser cart holds an expected price. The server checks the published price, variant, quantity, stock and currency and writes orders and inventory atomically. Manual checkout creates pending orders. Reconcile payments in Orders, arrange fulfillment and restore stock manually on cancellation. Tax and shipping costs are assumed included. Mock checkout only runs in development. Extend paymentMethod in src/core.ts for future providers.
- Orders are linked only to the signed-in customer. Guest purchases never grant access by email. Customers use /account with a separate HttpOnly cookie. Admin accounts use Payload Users. Subscribers and contact submissions are independent protected collections. Keep campaign delivery separate and send only to confirmed addresses.
- Public content is rendered on demand. REST publishing hooks also invalidate the layout. Media files are public even when used in a draft. Never upload confidential material.

## Checks and schema changes

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm start
```

Use npm run format for Prettier. For HTTP tests, stop any server writing to the **demo** DB, then create a disposable copy and start a separate dev server. Use an unused temporary filename as shown and keep real customer data out of the test.

```sh
cp vever.db /tmp/vever-dev-check.db
SITE_URL=http://127.0.0.1:3100 DATABASE_URL=file:/tmp/vever-dev-check.db npm run dev -- -H 127.0.0.1 -p 3100
```

Run `npm run smoke` in a second terminal. This changes the copy, exercises protected APIs, registration, profile, password reset, newsletter opt-in and opt-out, contact, order isolation, guest checkout, stock and rollback. Stop the temporary server afterwards.

Automatic schema push is disabled. After changing src/payload.config.ts, run `npm run payload -- migrate:create change_name`, review the migration and run `npm run payload -- migrate`. Refresh the admin module map with `npm run payload -- generate:importmap`. Commit migrations and map alongside the schema.

## Deployment

1. Use a fresh production environment with a strong unique PAYLOAD_SECRET and HTTPS SITE_URL matching the public origin. Configure a verified Resend FROM_EMAIL, RESEND_API_KEY and CONTACT_TO. Resend is enabled only in production. Receipt failures are logged and do not reverse orders. Check Submissions if delivery fails.
2. **Database**. For a single persistent Node host, set DATABASE_URL to an absolute file URL such as file:/data/vever.db on a writable durable volume. Back up and test restoration. For distributed or ephemeral hosting, switch to a managed database adapter, generate a corresponding migration baseline, transfer content and retest order locking under concurrency. SQLite migrations are dialect specific.
3. **Uploads**. Set MEDIA_DIR to a separate durable writable directory such as /data/media. Back it up independently. On serverless hosts install and configure a Payload object storage adapter before deploying. Neither SQLite files nor uploaded assets can depend on a serverless instance's local filesystem.
4. Run npm ci, npm run build, then apply reviewed migrations once against the persistent DB before starting npm start. Keep initial access private while creating the first administrator at /admin. Do not run demo seed in production. Configure globals and publish Home and Bio.
5. Terminate TLS at a trusted proxy, overwrite X-Real-IP with the real client address and enforce request size and rate limits on /action and /api, especially authentication endpoints. The form limiter is per process. Use shared limits across replicas. Monitor order mail and database backups. Verify consent copy, policies, pricing, payment instructions and sender delivery before enabling purchases.

## Project references

The local Anni Cosmetics project in ~/Code/nina supplied Payload route scaffolding and patterns for collections, localization and manual payment. Its patched ecommerce dependency was tied to Payload 3.69. This implementation uses aligned Payload 3.97 packages and a small store with explicit SQLite transactions. The Advokat Popadić source could not be located locally. The design follows the written brief with locally bundled Inter and Barlow Condensed, original concert imagery and generated placeholder sleeves.
