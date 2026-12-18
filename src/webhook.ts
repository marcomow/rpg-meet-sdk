/** What a table's webhook posts as JSON. */
export interface WebhookEvent {
  /** The table the event happened at. */
  table: string;
  /** The event, such as `roll.created` or `music.changed`. */
  event: string;
  /** What changed. Its shape depends on the event. */
  data: unknown;
  /** When it happened: an ISO 8601 date, or milliseconds since 1970. */
  at: string | number;
}

/**
 * Says whether a webhook request really comes from RPG Meet.
 *
 * `body` is the request body exactly as received, `signature` the `X-RPGMeet-Signature` header and
 * `secret` the secret the API gave when the webhook was added.
 *
 * ```ts
 * const body = await request.text();
 * if (!await verifyWebhook(body, request.headers.get("x-rpgmeet-signature"), secret)) {
 *   return new Response("Bad signature", { status: 401 });
 * }
 * const event: WebhookEvent = JSON.parse(body);
 * ```
 */
export async function verifyWebhook(
  body: string,
  signature: string | null | undefined,
  secret: string,
): Promise<boolean> {
  const hex = /^sha256=((?:[0-9a-f]{2}){32})$/i.exec(signature ?? "")?.[1];
  if (!hex) return false;
  const mac = Uint8Array.from(hex.match(/../g)!, (pair) => parseInt(pair, 16));
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [
      "verify",
    ],
  );
  return crypto.subtle.verify("HMAC", key, mac, text.encode(body));
}
