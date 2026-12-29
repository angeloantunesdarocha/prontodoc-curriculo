import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(
  process.env.PGLITE_MODULE || "@electric-sql/pglite"
);
const db = new PGlite();
const sql = (name) => readFile("supabase/migrations/" + name + ".sql", "utf8");
try {
  await db.exec(
    "create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);",
  );
  await db.exec(await sql("202612260001_account_orders"));
  async function fixture(plan) {
    const id = (
      await db.query(
        "insert into auth.users values(gen_random_uuid()) returning id",
      )
    ).rows[0].id;
    await db.query(
      "insert into pd_account_orders(reference,owner,environment,seller,plan,cents) values($1,$2,'preview','fixture',$3,990)",
      [id, id, plan],
    );
    await db.query(
      "insert into pd_payment_attempts values('preview',$1,$2,'approved',now())",
      [id, id],
    );
    return id;
  }
  const prior = await fixture("interview");
  await db.exec(await sql("202612300001_paid_practice"));
  const step = async (uid, id = null, n = null) =>
    (
      await db.query("select pd_paid_step($1,'preview',$2,$3,$4,80) s", [
        uid,
        id ? null : JSON.stringify(Array(20).fill("Questão")),
        id,
        n,
      ])
    ).rows[0].s;
  assert.equal((await step(prior)).legacy, true);
  const ongoing = await fixture("interview");
  await db.query("insert into pd_paid_practice(ref,slot,questions,scores) values($1,1,$2,ARRAY[70])", [ongoing,JSON.stringify(Array(12).fill("Anterior"))]);
  const saved = await step(ongoing);
  assert.equal(saved.questions.length,12);
  assert.equal(saved.scores.length,1);
  for(let i=1;i<12;i++) assert.equal((await step(ongoing,saved.id,i)).scores.length,i+1);
  assert.equal(await step(ongoing,saved.id,12),null);
  assert.equal((await step(ongoing)).exhausted,true);
  for (const [plan, count] of Object.entries({
    pdf: 0,
    versions: 0,
    kit: 0,
    journey: 3,
    interview: 1,
    vacancy: 1,
  })) {
    const owner = await fixture(plan);
    if (!count) {
      assert.equal(await step(owner), null);
      continue;
    }
    for (let i = 0; i < count; i++) {
      const starts = await Promise.all(Array.from({length:6},()=>step(owner)));
      const { id, remaining } = starts[0];
      assert.ok(starts.every(s=>s.id===id));
      assert.equal(await step(ongoing,id,0),null);
      assert.equal(remaining, count - i - 1);
      for (let n = 0; n < 20; n++) {
        const attempts=await Promise.all([step(owner,id,n),step(owner,id,n)]);
        assert.equal(attempts.filter(Boolean).length,1);
        assert.equal(attempts.find(Boolean).scores.length,n+1);
        if (n === 5) assert.equal((await step(owner)).scores.length, 6);
      }
    }
    assert.equal((await step(owner)).exhausted, true);
    await db.query(
      "update pd_payment_attempts set state='refunded' where reference=$1",
      [owner],
    );
    assert.equal(await step(owner), null);
  }
  console.log("OK");
} finally {
  await db.close();
}
