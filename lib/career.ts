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
export { compare } from "./vacancy";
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
  // PDF text extraction can join the footer to the last sentence without a line break.
  const cleaned = raw
    .replace(/\s*PRONTODOC\s+(?:GRÁTIS|GRATIS|FREE)\s*\d+\s*\/\s*\d+\s*$/i, "")
    // PDF extraction may wrap a sentence after the conjunction. Keep an
    // actual space before assembling the skills field into the editor.
    .replace(/\be[ \t]*\r?\n[ \t]*dom[ií]nio\b/giu, "e domínio")
    .replace(/e[\u200b-\u200d\ufeff]*dom[ií]nio/giu, "e domínio");
  const rows = cleaned
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const result: Partial<Resume> = {
    name: rows[0]?.slice(0, 90) || "",
    email: cleaned.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || "",
    phone: cleaned.match(/(?:\+55 *)?\(?\d\d\)? *\d{4,5}[ -]?\d{4}/)?.[0] || "",
  };
  // The generated document starts with name, role and a contact line.
  // Only infer these fields from that header, never from later job history.
  const contactIndex = rows.findIndex(
    (row, index) =>
      index > 0 && index < 5 && row.includes(result.email || "\u0000"),
  );
  if (contactIndex > 1 && rows[contactIndex - 1].length <= 90)
    result.role = rows[contactIndex - 1];
  if (contactIndex >= 0) {
    const parts = rows[contactIndex].split(/\s*[|•]\s*/);
    const city = parts.find(
      (part) =>
        !part.includes("@") &&
        !/\d{4,}/.test(part) &&
        /[\p{L}]{2,}/u.test(part),
    );
    if (city) result.city = city.trim().slice(0, 90);
    if (!result.city) {
      const nearby = rows.slice(contactIndex + 1, contactIndex + 5);
      const separate = nearby.find((row) =>
        /^[\p{L}][\p{L}\s.'-]{1,70}\s*[–-]\s*[A-Z]{2}$/u.test(row),
      );
      if (separate) result.city = separate;
    }
  }
  let key: keyof typeof headings | undefined;
  for (const row of rows.slice(1)) {
    if (
      /^PRONTODOC (?:GRÁTIS|GRATIS|FREE)$/i.test(row) ||
      /^\d+\s*\/\s*\d+$/.test(row)
    )
      continue;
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
