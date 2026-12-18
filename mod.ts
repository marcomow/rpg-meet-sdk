/**
 * The RPG Meet API for TypeScript and JavaScript: one typed method per action at a table.
 *
 * ```ts
 * import { RpgMeet } from "@rpgmeet/sdk";
 *
 * const rpg = new RpgMeet({ token: "rpgm_..." });
 * const table = rpg.table("my-table");
 * await table.roll({ formula: "2d6+3" });
 * ```
 *
 * @module
 */
export { RpgMeet, RpgMeetError, type RpgMeetOptions } from "./src/client.ts";
export { verifyWebhook, type WebhookEvent } from "./src/webhook.ts";
export * from "./src/generated.ts";
