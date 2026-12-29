import { useEffect, useState, useRef } from "react";
import type { Resume, compare } from "../lib/career";
import { recommend, labels, type Field, type Changes } from "../lib/radar";
import "./radar.css";

export function Radar({
  languages,
  resume,
  job,
  analysis,
  change,
  approve,
  undo,
  applied,
}: {
  languages: boolean;
  resume: Resume;
  job: string;
  analysis: ReturnType<typeof compare>;
  change: (s: string) => void;
  approve: (v: Changes) => void;
  undo: () => void;
  applied: boolean;
}) {
  const [input, setInput] = useState(job);
  const [status, tell] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const [edits, edit] = useState<Changes>({});
  const [excluded, exclude] = useState<Field[]>([]);
  const [dismissed, dismiss] = useState(false);
  useEffect(() => () => request.current?.abort(), []);
  function reset() {
    edit({});
    exclude([]);
    dismiss(false);
  }
  function read(raw: string) {
    request.current?.abort();
    setBusy(false);
    tell("");
    setInput(raw);
    reset();
    const s = raw.trim();
    if (!/^(?:https?:\/\/|www\.)\S+$/i.test(s)) {
      const enough =
        s.length >= 30 && s.split(/\s+/).length >= 4 && !/^\w+:\/\//.test(s);
      change(enough ? s : "");
      if (s && !enough)
        tell("Cole o anúncio completo, com cargo e requisitos.");
      return;
    }
    change("");
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/vaga", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: s }),
          signal,
        });
        if(res.status===410){if(!signal.aborted)tell("O Greenhouse redirecionou para uma página de erro. Confira se a vaga ainda está publicada ou cole a descrição aqui.");return}
        if (!res.ok) throw Error();
        const data = await res.json();
        if (signal.aborted) return;
        setInput(data.text);
        change(data.text);
        tell("Anúncio importado. Confira o texto e o prazo no portal.");
      } catch {
        if (!signal.aborted)
          tell(
            "Não consegui ler a vaga. O link pode estar bloqueado, expirado ou sem descrição pública. Cole o texto do anúncio.",
          );
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }, 550);
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  }
  const suggestion = recommend(job, resume, analysis);
  const proposed: Changes = { ...suggestion, ...edits };
  if (excluded.includes("role") || edits.role !== undefined) {
    const target = excluded.includes("role") ? resume.role : edits.role?.trim();
    proposed.objective =
      edits.objective ??
      (target
        ? "Busco atuar como " +
          target +
          ", contribuindo para os objetivos da equipe."
        : resume.objective);
  }
  const fields = (Object.keys(labels) as Field[]).filter(
    (k) => k !== "languages" || languages,
  );
  const changes = fields.filter(
    (k) =>
      !excluded.includes(k) && proposed[k]?.trim() && proposed[k] !== resume[k],
  );
  const gaps = analysis.items.filter((i) => !i.proof);
  const matches = analysis.items.filter((i) => i.proof);
  const practice = [matches[0], gaps[0], ...analysis.items]
    .filter((i, n, all) => i && all.indexOf(i) === n)
    .slice(0, 3);
  return (
    <div className="pd-radar">
      <p>
        Compare a vaga com o que você já fez. Revise uma cópia antes de baixar.
        Seu original fica preservado.
      </p>
      <label>
        Descrição ou link público da vaga
        <textarea
          data-no-voice="true"
          rows={5}
          value={input}
          maxLength={20000}
          onChange={(e) => read(e.target.value)}
          placeholder="Cole aqui a descrição completa da vaga ou um link…"
        />
      </label>
      <small>
        Análise local em todos os planos, inclusive grátis. Links de Gupy,
        Greenhouse, Lever e Ashby passam pelo servidor sem o currículo. Para
        outros portais, cole o texto.
      </small>
      <p role="status">{busy ? "Lendo o anúncio…" : status}</p>
      {busy && (
        <button type="button" onClick={() => read("")}>
          Cancelar leitura
        </button>
      )}
      {job && (
        <>
          <strong>Rascunho direcionado</strong>
          <p>
            Confira o cargo e informe somente dados verdadeiros. Informe o nome
            para baixar. Complete contato, formação e vivências reais. A cópia
            vale nesta sessão. Ao trocar a vaga, revise novamente.
          </p>
          {!languages && (
            <p>Para incluir idiomas, escolha Profissional ou Executivo.</p>
          )}
          {dismissed ? (
            <button type="button" onClick={reset}>
              Recriar rascunho
            </button>
          ) : (
            <>
              {fields.map((k) => {
                const before = resume[k] || "",
                  after = proposed[k] ?? before;
                const evidence = matches.find((i) => before.includes(i.proof));
                return (
                  <details key={k} open={["role", "objective"].includes(k)}>
                    <summary>
                      {labels[k]} ·{" "}
                      {excluded.includes(k)
                        ? "Original mantido"
                        : !after.trim()
                          ? "A preencher"
                          : after !== before
                            ? "Revisar"
                            : "Mantido"}
                    </summary>
                    <p>Antes · {before || "Em branco"}</p>
                    <small>
                      {k === "role" || k === "objective"
                        ? "Direção sugerida pelo anúncio. Confira se corresponde ao seu objetivo."
                        : evidence
                          ? "Trecho do currículo relacionado a " +
                            evidence.label +
                            " · " +
                            evidence.proof
                          : before
                            ? "Dados do original. Destaque resultados verificáveis."
                            : "Complete se for pertinente. Não inferimos dados da vaga."}
                    </small>
                    <label>
                      Depois · {labels[k]}
                      <textarea
                        data-no-voice="true"
                        maxLength={k === "experience" ? 10000 : 2000}
                        rows={k === "experience" ? 5 : 2}
                        disabled={excluded.includes(k)}
                        value={after}
                        onChange={(e) => {
                          undo();
                          edit({ ...edits, [k]: e.target.value });
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        undo();
                        exclude(
                          excluded.includes(k)
                            ? excluded.filter((x) => x !== k)
                            : [...excluded, k],
                        );
                      }}
                    >
                      {excluded.includes(k) ? "Reincluir" : "Rejeitar"} ·{" "}
                      {labels[k]}
                    </button>
                  </details>
                );
              })}
              <div className="radar-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={!changes.length}
                  onClick={() =>
                    approve(
                      Object.fromEntries(
                        changes.map((k) => [k, proposed[k]!.trim()]),
                      ),
                    )
                  }
                >
                  {excluded.length ? "Aplicar selecionados" : "Aprovar todos"} (
                  {changes.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    dismiss(true);
                    undo();
                  }}
                >
                  Descartar
                </button>
              </div>
              {applied && (
                <p role="status">
                  Versão aprovada na prévia e no PDF. Edições posteriores exigem
                  nova aprovação.{" "}
                  <button type="button" onClick={undo}>
                    Desfazer adaptação
                  </button>
                </p>
              )}
            </>
          )}
          <details key={job}>
            <summary>Conferir requisitos e preparar entrevista</summary>
            <p>
              Marque o que já revisou. A lista não adiciona competências ao PDF.
            </p>
            {analysis.items.map((i) => (
              <label key={i.label}>
                <input type="checkbox" /> {i.label} ·{" "}
                {i.proof
                  ? "Confira o exemplo abaixo"
                  : "Precisa de confirmação"}
              </label>
            ))}
            {analysis.manual.map((t) => (
              <label key={t}>
                <input type="checkbox" /> {t} · Revisão manual
              </label>
            ))}
            {gaps.slice(0, 5).map((i) => (
              <p key={i.label}>
                <b>{i.label}</b> ·{" "}
                {i.hint ||
                  "Revise o conceito e pratique uma tarefa simples. Registre o resultado antes de mencionar essa habilidade."}
              </p>
            ))}
            {practice.map((i) => (
              <p key={i.label}>
                {i.proof
                  ? "Como você demonstrou " +
                    i.label +
                    " neste exemplo: “" +
                    i.proof +
                    "”? Qual foi o resultado?"
                  : "Como você se prepararia para trabalhar com " +
                    i.label +
                    "?"}
              </p>
            ))}
            {practice.length > 0 && (
              <a
                href="/entrevista#radar"
                target="_blank"
                rel="noopener"
                onClick={(e) => {
                  e.preventDefault();
                  const topics = practice.map((i) => ({
                    label: i.label,
                    found: !!i.proof,
                  }));
                  window.open(
                    "/entrevista#radar=" +
                      encodeURIComponent(JSON.stringify(topics)),
                    "_blank",
                    "noopener,noreferrer",
                  );
                }}
              >
                Treinar no simulador com estes temas ↗
              </a>
            )}
            <p>
              Somente os temas reconhecidos e a indicação de correspondência
              seguem para o treino. IA opcional no simulador, conforme
              consentimento e limites do plano.
            </p>
          </details>
          <p>
            Cobertura parcial de termos reconhecidos. Não estima chance de
            contratação.
          </p>
        </>
      )}
    </div>
  );
}
