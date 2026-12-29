import type { Resume, compare } from "./career";
export const labels = {
  role: "Cargo desejado",
  objective: "Objetivo",
  experience: "Experiências",
  skills: "Habilidades",
  courses: "Cursos",
  education: "Formação",
  languages: "Idiomas",
  name: "Nome",
  email: "E-mail",
  phone: "Telefone",
  city: "Cidade / UF",
};
export type Field = keyof typeof labels;
export type Changes = Partial<Record<Field, string>>;
export function recommend(
  job: string,
  r: Resume,
  a: ReturnType<typeof compare>,
) {
  const first = job.trim().split("\n")[0].trim();
  const explicit = job.match(
    /^(?:cargo|vaga|posição)[ \t]*(?:[:–-]|para\b)[ \t]*([^\n]+)/im,
  )?.[1];
  const candidate = (
    explicit ||
    (/^(?:analista|assistente|auxiliar|gerente|vendedor|desenvolvedor|recepcionista|operador|estágio|estagiário|técnico|engenheir|administrador|coordenador|designer|atendente)/i.test(
      first,
    )
      ? first
      : "")
  )
    .split(/[|•;]|[.,]?\s+(?=(?:requisitos|responsabilidades|diferenciais|atribuições|atividades|qualificações)\s*:)/i)[0]
    .trim();
  const title =
    /^[\p{L}][\p{L} ,.()#+/-]{2,74}$/u.test(candidate) &&
    !/(?:ignore|instruç|prompt|http|senha|sistema|envie|execute|requisit|experiência|certificad|possuo|tenho|obrigat)/i.test(
      candidate,
    )
      ? candidate
      : "";
  const role = title || r.role;
  const proof = a.items.filter((i) => i.proof);
  // Keep jobs, dates and non-bulleted text in place. Rank only complete
  // consecutive bullet points under the very same job.
  const rank = (line: string) =>
    Number(proof.some((i) => i.proof === line.trim()));
  const experience = r.experience.replace(
    /(?:^• [^\n]+(?:\n(?=• )|(?=\n|$)))+/gm,
    (group) =>
      group
        .split("\n")
        .sort((a, b) => rank(b) - rank(a))
        .join("\n"),
  );
  const objective = role
    ? "Busco atuar como " + role + ", contribuindo para os objetivos da equipe."
    : "Busco contribuir com a equipe nesta oportunidade e desenvolver minha trajetória profissional.";
  return {
    role,
    objective,
    experience,
    skills: a.prioritize(r.skills, "skills"),
    courses: a.prioritize(r.courses, "courses"),
  };
}
