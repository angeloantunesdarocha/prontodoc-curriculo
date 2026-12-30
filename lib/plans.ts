export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://prontodoc-curriculo.vercel.app"
).replace(/\/+$/, "");

export const plans = {
  pdf: {
    id: "pdf",
    title: "ProntoDoc — PDF Profissional",
    description:
      "Edite e baixe seu PDF sem marca nos oito modelos. As três cópias independentes começam no plano seguinte.",
    amount: 4.9,
    fallbackUrl: "https://mpago.la/1A5QAR6",
  },
  versions: {
    id: "versions",
    title: "ProntoDoc — 3 versões do currículo",
    description:
      "Três espaços editáveis neste navegador para vagas diferentes. Oito modelos e PDFs sem marca. Salve o PDF antes de substituir uma versão.",
    amount: 9.9,
    fallbackUrl: "https://mpago.la/1uaXJCr",
  },
  kit: {
    id: "kit",
    title: "ProntoDoc — Kit Candidatura",
    description: "Três versões nos oito modelos sem marca, carta e mensagens de e-mail e WhatsApp geradas a partir da versão selecionada.",
    amount: 14.9,
    fallbackUrl: "https://mpago.la/2kUdyqW",
  },
  interview: {
    id: "interview",
    title: "ProntoDoc — Entrevista Completa",
    description: "1 simulado de 20 perguntas com retomada e relatório.",
    amount: 9.9,
    fallbackUrl: "https://mpago.la/2ikME5o",
  },
  vacancy: {
    id: "vacancy",
    title: "ProntoDoc — Carreira Completa",
    description:
      "Kit Candidatura + 1 entrevista de 20 perguntas com retomada e relatório.",
    amount: 19.9,
    fallbackUrl: "https://mpago.la/1KvZ1DY",
  },
  journey: {
    id: "journey",
    title: "ProntoDoc — Jornada de Contratação",
    description: "Kit Candidatura + 3 entrevistas de 20 perguntas cada, com retomada, relatórios e evolução neste aparelho.",
    amount: 29.9,
    fallbackUrl: "https://mpago.la/1pZUVJS",
  },
} as const;

export type PlanId = keyof typeof plans;

export function isPlanId(value: unknown): value is PlanId {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(plans, value)
  );
}
