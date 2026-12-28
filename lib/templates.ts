export const extraLabels = {
  summary: ["Resumo executivo", "Executive summary", "Resumen ejecutivo"],
  results: ["Resultados alcançados", "Key achievements", "Logros"],
  links: [
    "Portfólio e perfis profissionais",
    "Portfolio and profiles",
    "Portafolio y perfiles",
  ],
  languages: ["Idiomas", "Languages", "Idiomas"],
  projects: ["Projetos", "Projects", "Proyectos"],
  school: ["Projetos escolares", "School projects", "Proyectos escolares"],
  volunteer: ["Voluntariado", "Volunteering", "Voluntariado"],
  activities: [
    "Atividades extracurriculares",
    "Extracurricular activities",
    "Actividades extracurriculares",
  ],
  awards: [
    "Conquistas e certificações",
    "Awards and credentials",
    "Logros y certificados",
  ],
  availability: [
    "Disponibilidade de horários e turnos",
    "Shift availability",
    "Disponibilidad horaria",
  ],
  license: ["CNH · Categoria", "Driving licence class", "Permiso de conducir"],
  ear: [
    "EAR · Atividade remunerada",
    "Paid driving endorsement",
    "Autorización para conducción remunerada",
  ],
  travel: [
    "Disponibilidade para viagens",
    "Travel availability",
    "Disponibilidad para viajar",
  ],
  certificates: [
    "Certificações e normas de segurança",
    "Safety certifications",
    "Certificaciones de seguridad",
  ],
  equipment: [
    "Veículos e equipamentos",
    "Vehicles and equipment",
    "Vehículos y equipos",
  ],
  research: ["Pesquisa e iniciação científica", "Research", "Investigación"],
  publications: ["Publicações", "Publications", "Publicaciones"],
  tutoring: [
    "Monitoria e extensão",
    "Teaching and outreach",
    "Docencia y extensión",
  ],
  github: ["GitHub", "GitHub", "GitHub"],
  linkedin: ["LinkedIn", "LinkedIn", "LinkedIn"],
  portfolio: ["Portfólio", "Portfolio", "Portafolio"],
  lattes: ["Currículo Lattes", "Lattes CV", "Currículum Lattes"],
  informal: [
    "Experiências informais",
    "Informal experience",
    "Experiencia informal",
  ],
} as const;
export type Extra = keyof typeof extraLabels;
export const modelExtras: Extra[][] = [
  ["links", "github", "languages"],
  ["summary", "results", "linkedin", "github", "portfolio", "languages"],
  ["projects", "portfolio", "github", "linkedin"],
  ["school", "volunteer", "activities", "awards", "availability", "informal"],
  ["license", "ear", "travel", "availability", "certificates", "equipment"],
  [
    "projects",
    "research",
    "publications",
    "tutoring",
    "github",
    "linkedin",
    "portfolio",
    "lattes",
  ],
  ["certificates", "languages", "links"],
  ["languages", "linkedin", "portfolio", "projects"],
];
export function cvFilename(name: string, lang: number) {
  const stem = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .slice(0, 90)
    .replace(/^_+|_+$/g, "");
  return (
    (stem || "ProntoDoc") + "_" + ["Curriculo", "Resume", "CV"][lang] + ".pdf"
  );
}
export function licenseCategory(value: string) {
  const match = value
    .trim()
    .match(/^(?:(?:cnh|categoria|cat\.?)[\s:·-]*)*(A[BCDE]?|[BCDE]|ACC)$/i);
  return match ? match[1].toUpperCase() : value.trim();
}
export function skillLabel(value: string) {
  return /^[a-zà-ÿ]/.test(value) && !/[A-Z]/.test(value.split(/\s/)[0])
    ? value[0].toUpperCase() + value.slice(1)
    : value;
}
