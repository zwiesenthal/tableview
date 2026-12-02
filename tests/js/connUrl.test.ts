// Run with `npm run test:js`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConnectionUrl } from "../../src/connUrl.ts";

test("reads a full Postgres URL", () => {
  assert.deepEqual(parseConnectionUrl("postgres://app:s3cret@db.example.com:6543/shop?sslmode=verify-full"), {
    fields: { kind: "postgres", host: "db.example.com", port: 6543, user: "app", database: "shop", file_path: "", ssl_mode: "require" },
    password: "s3cret",
  });
});

test("fills the default port and user and leaves the database empty", () => {
  const r = parseConnectionUrl("  postgresql://localhost  ");
  assert.ok("fields" in r);
  assert.equal(r.fields.port, 5432);
  assert.equal(r.fields.database, "");
  assert.equal(r.fields.user, "postgres");
  assert.equal(r.fields.ssl_mode, "prefer");
});

test("decodes percent-encoded credentials and IPv6 hosts", () => {
  const r = parseConnectionUrl("postgres://me%40corp:p%40ss%2Fword@[::1]:5433/my%20db?sslmode=disable");
  assert.ok("fields" in r);
  assert.equal(r.password, "p@ss/word");
  assert.equal(r.fields.user, "me@corp");
  assert.equal(r.fields.host, "::1");
  assert.equal(r.fields.database, "my db");
  assert.equal(r.fields.ssl_mode, "disable");
});

test("reads a MySQL URL", () => {
  const r = parseConnectionUrl("mysql://root@127.0.0.1/shop?ssl-mode=REQUIRED");
  assert.ok("fields" in r);
  assert.equal(r.fields.kind, "mysql");
  assert.equal(r.fields.port, 3306);
  assert.equal(r.fields.database, "shop");
  assert.equal(r.fields.ssl_mode, "require");
  assert.equal(r.password, "");
});

test("reads SQLite URLs", () => {
  for (const [url, path] of [["sqlite:///Users/me/app.db", "/Users/me/app.db"], ["sqlite://~/data/app.db?mode=ro", "~/data/app.db"], ["sqlite://app.db", "app.db"], ["sqlite:app.db", "app.db"]]) {
    const r = parseConnectionUrl(url);
    assert.ok("fields" in r, url);
    assert.equal(r.fields.kind, "sqlite");
    assert.equal(r.fields.file_path, path);
  }
});

test("rejects other schemes and garbage", () => {
  for (const url of ["mongodb://localhost/db", "localhost:5432", "", "postgres://", "postgres://u:%E0%A4%A@host/db"]) {
    assert.ok("error" in parseConnectionUrl(url), url);
  }
});
