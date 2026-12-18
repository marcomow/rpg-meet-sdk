import { assertEquals, assertRejects } from "@std/assert";
import { RpgMeet, RpgMeetError, verifyWebhook } from "../mod.ts";
import { generate, toType } from "../scripts/generate.ts";

/** A client whose fetch records the request and answers `status` with `body`. */
function fake(status = 200, body: unknown = { ok: true }) {
  const seen: { url: string; init: RequestInit }[] = [];
  const rpg = new RpgMeet({
    token: "rpgm_test",
    fetch: (url, init) => {
      seen.push({ url: String(url), init: init! });
      return Promise.resolve(
        new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
      );
    },
  });
  return { rpg, seen };
}

Deno.test("a body call posts JSON with the token", async () => {
  const { rpg, seen } = fake(200, { total: 9 });
  assertEquals(await rpg.table("my table").roll({ formula: "2d6+3" }), { total: 9 });
  assertEquals(seen[0].url, "https://rpgmeet.app/api/v1/tables/my%20table/rolls");
  assertEquals(seen[0].init.method, "POST");
  assertEquals(seen[0].init.body, '{"formula":"2d6+3"}');
  assertEquals((seen[0].init.headers as Record<string, string>).authorization, "Bearer rpgm_test");
});

Deno.test("a GET call puts its input in the query, path parts are escaped", async () => {
  const { rpg, seen } = fake();
  await rpg.table("t").getRolls({ before: 7 });
  await rpg.table("t").changeStat("HP/max", { delta: -5 });
  await rpg.listTables();
  assertEquals(seen[0].url, "https://rpgmeet.app/api/v1/tables/t/rolls?before=7");
  assertEquals(seen[0].init.body, undefined);
  assertEquals(seen[1].url, "https://rpgmeet.app/api/v1/tables/t/me/look/stats/HP%2Fmax");
  assertEquals(seen[2].url, "https://rpgmeet.app/api/v1/me/tables");
});

Deno.test("a refusal throws the API's code and status", async () => {
  const { rpg } = fake(413, { error: { code: "table-full", message: "The table is full" } });
  const error = await assertRejects(() => rpg.table("t").undo(), RpgMeetError, "The table is full");
  assertEquals([error.code, error.status], ["table-full", 413]);
  await assertRejects(() => fake(502, "<html>").rpg.getMe(), RpgMeetError, "without JSON");
});

Deno.test("verifyWebhook accepts only the right signature", async () => {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode("secret"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("{}")));
  const signature = "sha256=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  assertEquals(await verifyWebhook("{}", signature, "secret"), true);
  assertEquals(await verifyWebhook("{ }", signature, "secret"), false);
  assertEquals(await verifyWebhook("{}", signature, "other"), false);
  assertEquals(await verifyWebhook("{}", null, "secret"), false);
  assertEquals(await verifyWebhook("{}", "sha256=abcd", "secret"), false);
});

Deno.test("toType turns schemas into types", () => {
  assertEquals(toType({ type: "string", enum: ["a", "b"] }), '"a" | "b"');
  assertEquals(toType({ anyOf: [{ type: "string" }, { type: "null" }] }), "string | null");
  assertEquals(toType({ type: "array", items: { enum: [1, 2] } }), "(1 | 2)[]");
  assertEquals(toType({ type: "object", additionalProperties: {} }), "Record<string, unknown>");
  assertEquals(
    toType({
      type: "object",
      required: ["a"],
      properties: { a: { type: "integer" }, "b-c": { type: "boolean" } },
    }),
    '{\n  a: number;\n  "b-c"?: boolean;\n}',
  );
  assertEquals(toType({ $ref: "#/x" }), "unknown");
});

Deno.test("generate needs an input only when the schema requires something", () => {
  const op = (required: string[]) => ({
    operationId: "do_it",
    summary: "Do it",
    "x-level": "control",
    parameters: [{ name: "table", in: "path" }, { name: "peerId", in: "path", schema: { type: "string" } }],
    requestBody: {
      content: { "application/json": { schema: { type: "object", required, properties: { a: {} } } } },
    },
  });
  const out = (required: string[]) =>
    generate({ paths: { "/tables/{table}/x/{peerId}": { post: op(required) } } });
  assertEquals(out(["a"]).includes("doIt<T = unknown>(peerId: string, input: DoItInput)"), true);
  assertEquals(out([]).includes("doIt<T = unknown>(peerId: string, input?: DoItInput)"), true);
  assertEquals(out([]).includes("/x/${encodeURIComponent(peerId)}`, input)"), true);
});
