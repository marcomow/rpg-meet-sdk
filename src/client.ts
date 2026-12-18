import { Account, type Call, Table } from "./generated.ts";

/** How to reach the API. */
export interface RpgMeetOptions {
  /** A token made in the app's account sheet, under "API and assistants". It starts with `rpgm_`. */
  token?: string;
  /** Where the API lives. Default: `https://rpgmeet.app/api/v1`. */
  baseUrl?: string;
  /** The fetch to use. Default: the global one. */
  fetch?: typeof fetch;
}

/** A call the API refused, or an answer that was not JSON. */
export class RpgMeetError extends Error {
  /** The API's code for the refusal, such as `not-found` or `table-full`. */
  readonly code: string;
  /** The HTTP status. */
  readonly status: number;

  /** Makes the error from the API's code, its message and the HTTP status. */
  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "RpgMeetError";
    this.code = code;
    this.status = status;
  }
}

/**
 * The RPG Meet API as an account: every call acts as the person who made the token.
 *
 * ```ts
 * const rpg = new RpgMeet({ token: "rpgm_..." });
 * const roll = await rpg.table("my-table").roll({ formula: "2d6+3" });
 * ```
 */
export class RpgMeet extends Account {
  /** Makes a client. Without a token only the calls that need none work. */
  constructor(options: RpgMeetOptions = {}) {
    const base = (options.baseUrl ?? "https://rpgmeet.app/api/v1").replace(/\/+$/, "");
    const send = options.fetch ?? fetch;
    const call: Call = async (method, path, input) => {
      const headers: Record<string, string> = { accept: "application/json" };
      if (options.token) headers.authorization = `Bearer ${options.token}`;
      let url = base + path;
      let body: string | undefined;
      if (input !== undefined && method === "GET") {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
          if (value !== undefined && value !== null) query.set(key, String(value));
        }
        if (query.size) url += `?${query}`;
      } else if (input !== undefined) {
        headers["content-type"] = "application/json";
        body = JSON.stringify(input);
      }
      const response = await send(url, { method, headers, body });
      const text = await response.text();
      let data: unknown;
      try {
        data = text ? JSON.parse(text) : undefined;
      } catch {
        throw new RpgMeetError(
          "bad-answer",
          `The API answered ${response.status} without JSON`,
          response.status,
        );
      }
      if (!response.ok) {
        const error = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
        throw new RpgMeetError(
          error?.code ?? "error",
          error?.message ?? `The API answered ${response.status}`,
          response.status,
        );
      }
      return data;
    };
    super(call);
  }

  /** The calls at one table: its name, or the code of a free table. */
  table(name: string): Table {
    return new Table(this.call, name);
  }
}
