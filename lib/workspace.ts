import type { Store } from "../app/Workspace";
export function validWorkspace(value: unknown): value is Store {
  const record = (x: unknown): x is Record<string, unknown> =>
    !!x && typeof x === "object" && !Array.isArray(x);
  const fields = (x: unknown, keys: string[]) =>
    record(x) && keys.every((k) => typeof x[k] === "string");
  if (!record(value)) return false;
  const { docs, jobs, history } = value;
  return (
    Array.isArray(docs) &&
    Array.isArray(jobs) &&
    Array.isArray(history) &&
    docs.every(
      (d) =>
        fields(d, ["date", "letter"]) &&
        fields(d.cv, [
          "name",
          "role",
          "email",
          "phone",
          "city",
          "objective",
          "skills",
          "experience",
          "education",
          "courses",
        ]),
    ) &&
    jobs.every((j) => fields(j, ["date", "stage", "name"])) &&
    history.every(
      (h) =>
        fields(h, ["date", "role"]) &&
        Number.isFinite(h.score) &&
        h.score >= 0 &&
        h.score <= 100,
    )
  );
}

// O Postgres pode devolver as chaves de um objeto JSONB em outra ordem.
export function sameWorkspace(expected: Store, actual: unknown) {
  if (!validWorkspace(actual)) return false;
  const canonical = (data: Store) =>
    JSON.stringify(data, (_, value) =>
      value && typeof value === "object" && !Array.isArray(value)
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((k) => [k, value[k]]),
          )
        : value,
    );
  return canonical(expected) === canonical(actual);
}
