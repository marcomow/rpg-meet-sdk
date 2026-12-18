# RPG Meet SDK

The [RPG Meet](https://rpgmeet.app) API for TypeScript and JavaScript. It has one typed method for every
action of the API: roll dice, set the background and the music, write on the board, run the initiative order,
change your avatar and stats, save and play scenes, and listen to what happens at a table.

The methods are generated from the API's [OpenAPI file](https://rpgmeet.app/api/v1/openapi.json), so the SDK
follows the API. The full list of actions, with what each one takes, is in the
[API reference](https://rpgmeet.app/integrations/api/reference).

## Install

```sh
deno add jsr:@rpgmeet/sdk     # Deno
npx jsr add @rpgmeet/sdk      # Node, Bun and others, from JSR
npm install @rpgmeet/sdk      # Node, from npm
```

It runs on Deno, Node 20 or later, Bun, Cloudflare Workers and browsers. It has no dependencies.

## Use

Make a token in the app: open your account sheet and choose "API and assistants". A Read token can look, a
Control token can also change things. A token reaches the tables you own or have sat at, and acts as you.

```ts
import { RpgMeet } from "@rpgmeet/sdk";

const rpg = new RpgMeet({ token: Deno.env.get("RPGMEET_TOKEN") });

const { owned, recent } = await rpg.listTables<{ owned: unknown[]; recent: unknown[] }>();

const table = rpg.table("my-table");
await table.roll({ formula: "2d6+3" });
await table.setScene({
  background: { id: "tavern" },
  music: { url: "https://www.youtube.com/watch?v=...", playing: true },
});
await table.changeStat("HP", { delta: -5 });
```

Calls that are not about one table are on the client itself (`getMe`, `listTables`, `listGames`). The rest are
on `rpg.table(name)`, where the name is the table's name or the code of a free table.

What a method takes is typed. What it answers is JSON whose shape the OpenAPI file does not describe yet, so
answers are `unknown` unless you pass a type, as `listTables` does above.

### Errors

A refused call throws an `RpgMeetError` with the API's `code`, its `message` and the HTTP `status`.

```ts
import { RpgMeetError } from "@rpgmeet/sdk";

try {
  await table.addToBoard({ kind: "note", text: "Hello", x: 100, y: 100, w: 200, h: 120 });
} catch (error) {
  if (error instanceof RpgMeetError && error.code === "table-full") {
    // The table reached its storage limit.
  } else throw error;
}
```

The API allows 120 requests a minute per token. The SDK does not retry or wait on its own.

### Webhooks

A table can post its events to your server (`table.addWebhook`). Check each request with the secret that
`addWebhook` answered, before you trust it:

```ts
import { verifyWebhook, type WebhookEvent } from "@rpgmeet/sdk";

Deno.serve(async (request) => {
  const body = await request.text();
  if (!await verifyWebhook(body, request.headers.get("x-rpgmeet-signature"), secret)) {
    return new Response("Bad signature", { status: 401 });
  }
  const event: WebhookEvent = JSON.parse(body);
  console.log(event.table, event.event, event.data);
  return new Response("ok");
});
```

## Versions

The SDK speaks version 1 of the API (`/api/v1`). Until the SDK reaches 1.0, a patch release can rename or
remove a method when the API's list of actions changes.

## Working on the SDK

```sh
deno task generate   # reads the live OpenAPI file, rewrites openapi.json and src/generated.ts
deno task check      # format, lint, types, tests
deno task npm        # builds the npm package into ./npm
```

`src/generated.ts` is written by `scripts/generate.ts`; change the generator, not the file. Every day a
workflow regenerates it from the live API and, when something changed, publishes a new patch version to JSR
and npm.

## License

MIT
