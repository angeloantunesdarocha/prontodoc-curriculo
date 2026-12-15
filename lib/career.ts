import type { Extra } from "./templates";
export type Resume = Record<
  | "name"
  | "role"
  | "email"
  | "phone"
  | "city"
  | "objective"
  | "skills"
  | "experience"
  | "education"
  | "courses",
  string
> &
  Partial<Record<Extra, string>>;
export const models = [
  [
    "Profissional",
    "#145aa1",
    "Clássico com divisórias azuis",
    "experience education courses skills",
  ],
  [
    "Executivo",
    "#243449",
    "Experiência em destaque",
    "experience skills education courses",
  ],
  [
    "Moderno",
    "#087e76",
    "Competências primeiro",
    "skills experience education courses",
  ],
  [
    "Primeiro emprego",
    "#6846b4",
    "Estudos e projetos",
    "education courses skills experience",
  ],
  [
    "Operacional",
    "#9d4624",
    "Prática e certificações",
    "experience courses skills education",
  ],
  [
    "Acadêmico",
    "#455d85",
    "Formação e pesquisa",
    "education courses experience skills",
  ],
  [
    "ATS",
    "#181818",
    "Texto simples, sem foto",
    "experience education skills courses",
  ],
  [
    "Internacional",
    "#254994",
    "Resumo em estilo internacional",
    "skills experience education courses",
  ],
];
export const headings = {
  objective: ["Objetivo", "Objective", "Objetivo"],
  experience: ["Experiência", "Experience", "Experiencia"],
  education: ["Formação", "Education", "Formación"],
  courses: ["Cursos", "Courses", "Cursos"],
  skills: ["Habilidades", "Skills", "Competencias"],
};
export function sections(model: number) {
  return ("objective " + models[model][3]).split(
    " ",
  ) as (keyof typeof headings)[];
}
const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z0-9][a-z0-9+#-]*/g) || [];
export function compare(job: string, r: Resume) {
  const skip = new Set(
    words(
      "para como trabalhar buscamos experiencia empresa vaga requisitos atividades deseja desejavel sobre com uma das dos que por seu sua seus suas nossa nosso time voce será ter ser trabalho profissional área",
    ),
  );
  const list = [...new Set<string>(words(job))].filter(
    (w) =>
      !skip.has(w) &&
      (w.length >= 3 || ["rh", "ti", "bi", "c#", "ux"].includes(w)),
  );
  const evidence = new Set(
    words([r.experience, r.education, r.skills, r.courses].join(" ")),
  );
  const matched = list.filter((w) => evidence.has(w));
  return {
    matched,
    missing: list.filter((w) => !evidence.has(w)),
    score: list.length ? Math.round((100 * matched.length) / list.length) : 0,
  };
}
export function criteria(r: Resume) {
  return [
    [
      r.name.trim() &&
        (/\S+@\S+\.\S+/.test(r.email) ||
          r.phone.replace(/\D/g, "").length >= 10),
      "Identificação e contato",
    ],
    [
      r.role.trim() && r.objective.trim().length >= 20,
      "Cargo e objetivo específico",
    ],
    [r.education.trim() || r.courses.trim(), "Formação ou cursos"],
    [
      r.experience.trim().length >= 40,
      "Exemplo de trabalho ou projeto com 40 caracteres",
    ],
    [
      r.skills.split(/[,;\n]/).filter((x) => x.trim()).length >= 2,
      "Duas competências separadas por vírgula",
    ],
  ] as const;
}
export function parseCV(raw: string) {
  const rows = raw
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const result: Partial<Resume> = {
    name: rows[0]?.slice(0, 90) || "",
    email: raw.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || "",
    phone: raw.match(/(?:\+55 *)?\(?\d\d\)? *\d{4,5}[ -]?\d{4}/)?.[0] || "",
  };
  let key: keyof typeof headings | undefined;
  for (const row of rows.slice(1)) {
    const found = Object.keys(headings).find((k) =>
      headings[k as keyof typeof headings].some(
        (h) => words(row)[0] === words(h)[0] && row.length < 32,
      ),
    );
    if (found) key = found as keyof typeof headings;
    else if (key) result[key] = [result[key], row].filter(Boolean).join("\n");
  }
  return result;
}
