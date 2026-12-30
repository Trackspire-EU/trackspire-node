# Trackspire Node.js SDK

Server-side SDK for [Trackspire](https://trackspire.io) — send pageviews, custom events, and user identification from
your server: Next.js (route handlers, server actions, proxy/middleware), Vite SSR frameworks, Express, Fastify, Hono.

It only uses `fetch`, `Headers` and `AbortSignal`, so it runs on Node.js ≥ 18, Bun, Deno and edge runtimes. It ships
ESM and CommonJS builds with type declarations.

> For tracking in the browser (e.g. a Vite SPA or Next.js client components) use
> [`@trackspire/sdk`](https://www.npmjs.com/package/@trackspire/sdk) or the tracking script instead.

## Installation

```bash
npm install @trackspire/node
```

## Usage

```ts
import { Trackspire } from "@trackspire/node";

const trackspire = new Trackspire({
  apiHost: "https://track.example.com",
  siteId: "1",
});

await trackspire.pageview({ hostname: "example.com", pathname: "/checkout" });

await trackspire.event(
  "purchase",
  { hostname: "example.com", pathname: "/checkout" },
  { amount: 49.99, currency: "EUR" },
);

await trackspire.identify("user_123", false);
```

The methods never throw on network or API errors and abort after `timeoutMs`; enable `debug` to see failures.

## Forwarding the visitor

Events are sent from your server, so pass the visitor's context along. `toRequestContext()` reads it from the
incoming request's headers (Fetch `Headers` or Node's `IncomingMessage.headers`), `toPagePayload()` splits a URL into
`hostname`, `pathname` and `querystring`.

```ts
import { toPagePayload, toRequestContext } from "@trackspire/node";

await trackspire.event("purchase", toPagePayload(request.url), { amount: 49.99 }, toRequestContext(request.headers));
```

### Linking server events to the browser visitor

Neither the browser SDK nor the tracking script store an identifier on the visitor's device. Trackspire derives the
visitor on the server from IP address and user agent, so server-side events that forward both (which
`toRequestContext()` does) land in the same visitor and session as the browser events.

`visitorId` is only needed when you already have a stable id of your own, e.g. from your server session. Events with a
`visitorId` form their own visitor and are not merged with the browser events of the same person.

```ts
await trackspire.event("purchase", toPagePayload(request.url), {}, toRequestContext(request.headers, session.id));
```

Valid ids are 1–100 characters of `a-z`, `A-Z`, `0-9`, `_` and `-`; other values are dropped.

### IP address and location

The SDK sends the visitor's address in `X-Forwarded-For`. The API takes it from there when your server runs in a
hosting or cloud network (Vercel, AWS, Hetzner, Fly.io, Cloudflare Workers, …); a request from any other network is
counted with your server's own address, then country and city reflect your server's location.

`toRequestContext()` reads the visitor's address from `CF-Connecting-IP`, `X-Real-IP` or the first `X-Forwarded-For`
entry of the incoming request. Behind a proxy that sets none of these, pass `ipAddress` yourself.

## Next.js

Create one instance and reuse it:

```ts
// lib/trackspire.ts
import { Trackspire } from "@trackspire/node";

export const trackspire = new Trackspire({
  apiHost: process.env.TRACKSPIRE_API_HOST!,
  siteId: process.env.TRACKSPIRE_SITE_ID!,
});
```

Route handler — `after()` sends the event once the response is out, so tracking never slows it down:

```ts
// app/api/checkout/route.ts
import { after } from "next/server";
import { toPagePayload, toRequestContext } from "@trackspire/node";
import { trackspire } from "@/lib/trackspire";

export async function POST(request: Request) {
  const order = await createOrder(await request.json());

  after(() =>
    trackspire.event(
      "purchase",
      toPagePayload(request.url),
      { amount: order.total },
      toRequestContext(request.headers),
    ),
  );

  return Response.json(order, { status: 201 });
}
```

Server action:

```ts
"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { toRequestContext } from "@trackspire/node";
import { trackspire } from "@/lib/trackspire";

export async function subscribe(formData: FormData) {
  const requestHeaders = await headers();

  after(() =>
    trackspire.event(
      "newsletter_signup",
      { hostname: requestHeaders.get("host") ?? "example.com", pathname: "/newsletter" },
      {},
      toRequestContext(requestHeaders),
    ),
  );
}
```

## Vite SSR frameworks and Node servers

Any server handler that receives a Fetch `Request` (React Router, SvelteKit, Nuxt/Nitro, Astro, Hono) works like the
Next.js route handler above. With Express or Fastify pass the Node request headers:

```ts
app.post("/checkout", async (req, res) => {
  await trackspire.event(
    "purchase",
    { hostname: req.hostname, pathname: req.path },
    { amount: 49.99 },
    toRequestContext(req.headers),
  );

  res.sendStatus(201);
});
```

## Configuration

| Option      | Type      | Required | Description                                   |
| ----------- | --------- | -------- | --------------------------------------------- |
| `apiHost`   | `string`  | Yes      | Base URL of your Trackspire instance          |
| `siteId`    | `string`  | Yes      | Site ID to attribute events to                |
| `debug`     | `boolean` | No       | Log requests and errors to the console        |
| `timeoutMs` | `number`  | No       | Abort a request after this time. Default 3000 |

## License

MIT
