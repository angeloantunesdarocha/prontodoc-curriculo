// Run with an isolated PGlite installation. No connection to a Supabase project.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(
  process.env.PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
try {
  await db.exec(
    "create schema auth; create table auth.users(id uuid primary key); create role anon; create role authenticated; create role service_role;",
  );
  await db.query("insert into auth.users values ($1),($2)", [a, b]);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202612290001_single_practice.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const step = async (user, initial, id = null, index = null, score = null) =>
    (
      await db.query(
        "select public.pd_step_practice($1,$2,$3,$4,$5) as state",
        [user, initial, id, index, score],
      )
    ).rows[0].state;
  const prompts = ["A", "B", "C"];
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(step(a, prompts), /permission denied/);
    await assert.rejects(
      db.query("select * from public.pd_single_practice"),
      /permission denied/,
    );
    await db.exec("reset role");
  }
  await db.exec("set role service_role");
  const starts = await Promise.all(
    Array.from({ length: 8 }, () => step(a, prompts)),
  );
  const { id } = starts[0];
  assert.ok(starts.every((s) => s.id === id));
  assert.equal(await step(b, null, id, 0, 50), null);
  assert.notEqual((await step(b, prompts)).id, id);
  assert.equal(await step(a, null, id, 1, 10), null);
  for (let i = 0; i < 3; i++) {
    const updates = await Promise.all(
      Array.from({ length: 8 }, () => step(a, null, id, i, 70)),
    );
    assert.equal(updates.filter(Boolean).length, 1);
    const resumed = await step(a, ["X", "Y", "Z"]);
    assert.deepEqual(resumed.questions, prompts);
    assert.equal(resumed.scores.length, i + 1);
  }
  assert.equal(await step(a, null, id, 3, 100), null);
  console.log(
    "PostgreSQL: grants, atomic start, single advance, resume, ownership and completion OK",
  );
} finally {
  await db.close();
}
