// Connection URLs such as postgres://user:pass@host:5432/db?sslmode=require.
// Pure, so `npm run test:js` can load it without React or Tauri.
import type { ConnectionConfig } from "./types";

type UrlFields = Pick<ConnectionConfig, "kind" | "host" | "port" | "user" | "database" | "file_path" | "ssl_mode">;

const KINDS: Record<string, ConnectionConfig["kind"]> = {
  "postgres:": "postgres", "postgresql:": "postgres", "mysql:": "mysql", "mariadb:": "mysql", "sqlite:": "sqlite",
};
const PORTS = { postgres: 5432, mysql: 3306, sqlite: 0 };
const USERS = { postgres: "postgres", mysql: "root", sqlite: "" };

function ssl(v: string | null): string {
  if (!v) return "prefer";
  const s = v.toLowerCase();
  if (s === "disable" || s === "disabled" || s === "false") return "disable";
  if (s === "require" || s === "required" || s === "true" || s.startsWith("verify")) return "require";
  return "prefer";
}

/** Parses a connection URL into form fields and a password, or returns an error to show. */
export function parseConnectionUrl(input: string): { fields: UrlFields; password: string } | { error: string } {
  const raw = input.trim();
  const scheme = /^[a-z][a-z0-9+.-]*:/i.exec(raw)?.[0].toLowerCase();
  const kind = scheme ? KINDS[scheme] : undefined;
  if (!kind) return { error: "Use a postgres://, mysql:// or sqlite:// URL." };
  try {
    if (kind === "sqlite") {
      // sqlite:///abs/path, sqlite://~/rel, sqlite://rel or sqlite:rel; any ?mode=… is dropped.
      const path = decodeURIComponent(raw.slice(scheme!.length).replace(/^\/\//, "").split("?")[0]);
      if (!path) return { error: "The URL has no SQLite file path." };
      return { fields: { kind, host: "", port: 0, user: "", database: "", file_path: path, ssl_mode: "prefer" }, password: "" };
    }
    const u = new URL(raw);
    const host = u.hostname.replace(/^\[(.*)\]$/, "$1");
    if (!host) return { error: "The URL has no host." };
    const q = u.searchParams;
    return {
      fields: {
        kind,
        host,
        port: u.port ? Number(u.port) : PORTS[kind],
        user: decodeURIComponent(u.username) || USERS[kind],
        database: decodeURIComponent(u.pathname.replace(/^\//, "")),
        file_path: "",
        ssl_mode: ssl(q.get("sslmode") ?? q.get("ssl-mode") ?? q.get("ssl")),
      },
      password: decodeURIComponent(u.password),
    };
  } catch {
    return { error: "That URL could not be read. Check for unescaped characters such as @ or / in the password." };
  }
}
