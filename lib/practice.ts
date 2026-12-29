import { radarTopic } from "./vacancy";
export type Practice = {
  remaining?: number;
  legacy?: boolean;
  id: string;
  questions: string[];
  scores: number[];
};
export function practiceQuestions(topics: unknown) {
  const defaults = [
    "Fale sobre você e sobre o momento profissional que está vivendo.",
    "Por que você se interessou por esta vaga?",
    "Conte uma situação de estudo ou trabalho. Que ação foi sua e que resultado você observou?",
  ];
  const safe = Array.isArray(topics)
    ? topics
        .slice(0, 3)
        .filter((t) => radarTopic(t?.label) && typeof t.found === "boolean")
    : [];
  return [
    ...safe.map((t) =>
      t.found
        ? "Qual situação real demonstra " +
          t.label +
          " no seu currículo? O que você fez e qual foi o resultado?"
        : "Como você se prepararia para uma tarefa que exige " + t.label + "?",
    ),
    ...defaults,
  ].slice(0, 3);
}
