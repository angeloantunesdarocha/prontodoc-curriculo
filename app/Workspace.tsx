"use client";
import { useEffect, useState, lazy, Suspense } from "react";
import type { Resume } from "../lib/career";
import { plans, isPlanId } from "../lib/plans";
import { accountFetch } from "./account";
import { SITE_EMAIL } from "./site";
import { documentPDF } from "./files";
const Cloud = lazy(() => import("./Cloud"));
type Snapshot = { date: string; cv: Resume; letter: string };
type Job = { name: string; stage: string; date: string };
type History = { date: string; score: number; role: string };
export type Store = { docs: Snapshot[]; jobs: Job[]; history: History[] };
export default function Workspace({
  active,
  purchaseStatus,
  resume,
  restore,
  letter,
  message,
  kit,
}: {
  active: (keyof typeof plans)[];
  purchaseStatus: "loading" | "guest" | "ready" | "error";
  resume: Resume;
  restore: (r: Resume) => void;
  letter: string;
  message: string;
  kit: boolean;
}) {
  const [data, set] = useState<Store>({ docs: [], jobs: [], history: [] });
  const [orders, purchases] = useState<string[]>([]);
  const [job, change] = useState("");
  const [note, tell] = useState("");
  const [pendingVersion, setPendingVersion] = useState<Snapshot | null>(null);
  const [open, show] = useState(false);
  useEffect(() => {
    const login = () => {
      show(true);
      document.getElementById("documentos")?.scrollIntoView();
    };
    window.addEventListener("pd-login", login);
    return () => window.removeEventListener("pd-login", login);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (new URLSearchParams(location.search).has("conta")) {
        show(true);
        document.getElementById("documentos")?.scrollIntoView();
      }
      try {
        set({
          docs: JSON.parse(localStorage.getItem("pd-docs") || "[]"),
          jobs: JSON.parse(localStorage.getItem("pd-jobs") || "[]"),
          history: JSON.parse(localStorage.getItem("pd-history") || "[]"),
        });
        purchases(
          Object.keys(localStorage)
            .filter((k) => k.startsWith("pd-order-"))
            .map((k) => {
              const { date, plan } = JSON.parse(localStorage.getItem(k) || "{}");
              return isPlanId(plan) ? date + " · " + plans[plan].title : "";
            }),
        );
      } catch {
        tell("Não foi possível abrir o histórico local.");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function save(next: Store) {
    const backup = new Map<string, string | null>();
    try {
      for (const key of ["docs", "jobs", "history"] as const) {
        backup.set("pd-" + key, localStorage.getItem("pd-" + key));
        localStorage.setItem("pd-" + key, JSON.stringify(next[key]));
      }
      set(next);
      tell("Salvo neste aparelho.");
      return true;
    } catch {
      try {
        for (const [k, v] of backup)
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
      } catch {}
      tell("Espaço insuficiente para salvar.");
      return false;
    }
  }
  const date = new Date().toLocaleDateString("pt-BR");
  const role = resume.role || "[cargo]";
  const messages = {
    WhatsApp: message,
    LinkedIn:
      "Olá! Vi a vaga de " +
      role +
      " e gostaria de saber mais sobre o processo seletivo. Podemos conversar?",
    Email: "Candidatura para " + role + " — " + resume.name + "\n\n" + message,
    Apresentação: letter,
    Acompanhamento:
      "Olá! Enviei meu currículo para " +
      role +
      ". Há alguma novidade sobre o processo? Obrigado pela atenção.",
    Agradecimento:
      "Agradeço a conversa sobre a oportunidade de " +
      role +
      ". Continuo à disposição para os próximos passos.",
  };
  return (
    <section className="pd-wrap pd-stack" id="documentos">
      <span className="pd-tag">02 / ÁREA DO CANDIDATO</span>
      <h2>Meus documentos</h2>
      <p>
        O rascunho fica neste navegador. Salve uma versão antes de trocar de
        vaga. Limpar os dados do navegador apaga o histórico local.
      </p>
      <div className="pd-actions">
        <button
          className="primary-button"
          onClick={() =>
            resume.name.trim()
              ? save({
                  ...data,
                  docs: [
                    { cv: resume, date, letter: kit ? letter : "" },
                    ...data.docs,
                  ],
                })
              : tell("Preencha seu nome no editor primeiro.")
          }
        >
          Salvar versão
        </button>
        <button className="secondary-button" onClick={() => show(!open)}>
          Conta e nuvem
        </button>
      </div>
      {open && (
        <Suspense fallback="Abrindo…">
          <Cloud data={data} save={save} />
        </Suspense>
      )}
      <p role="status">{note}</p>
      {data.docs.map((d, i) => (
        <details key={i}>
          <summary>
            {d.date} · {d.cv.name} · {d.cv.role}
          </summary>
          <p>{d.letter}</p>
          <button
            className="secondary-button"
            onClick={() => setPendingVersion(d)}
          >
            Abrir versão
          </button>
        </details>
      ))}
      {pendingVersion && (
        <div role="alert" className="smart-panel">
          <strong>Substituir o rascunho pela versão salva?</strong>
          <p>
            Abrir {pendingVersion.cv.name} substituirá os dados atuais do editor
            neste aparelho. As versões salvas e a cópia na nuvem permanecerão.
          </p>
          <div className="pd-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                restore(pendingVersion.cv);
                setPendingVersion(null);
              }}
            >
              Confirmar abertura
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setPendingVersion(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
      <details>
        <summary>Minhas candidaturas ({data.jobs.length})</summary>
        <form
          className="pd-actions"
          onSubmit={(e) => {
            e.preventDefault();
            if (job.trim()) {
              save({
                ...data,
                jobs: [{ name: job, date, stage: "Enviei" }, ...data.jobs],
              });
              change("");
            }
          }}
        >
          <input
            aria-label="Empresa e cargo"
            placeholder="Empresa e cargo"
            value={job}
            onChange={(e) => change(e.target.value)}
          />
          <button className="secondary-button">Adicionar</button>
        </form>
        {data.jobs.map((j, i) => (
          <label key={i}>
            {j.date} · {j.name}
            <select
              value={j.stage}
              onChange={(e) =>
                save({
                  ...data,
                  jobs: data.jobs.map((x, n) =>
                    n === i ? { ...x, stage: e.target.value } : x,
                  ),
                })
              }
            >
              {[
                "Enviei",
                "Em análise",
                "Entrevista",
                "Proposta",
                "Contratação",
                "Encerrada",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </details>
      <details>
        <summary>Cartas e mensagens para recrutadores</summary>
        {kit ? (
          Object.entries(messages).map(([name, text]) => (
            <article key={name}>
              <h3>{name}</h3>
              <p style={{ whiteSpace: "pre-line" }}>{text}</p>
              <button
                className="secondary-button"
                onClick={() =>
                  navigator.clipboard.writeText(text).then(
                    () => tell("Texto copiado."),
                    () => tell("Selecione e copie o texto."),
                  )
                }
              >
                Copiar
              </button>
              {name === "Apresentação" && (
                <button
                  className="secondary-button"
                  onClick={() =>
                    documentPDF(resume.name, role, [
                      ["Carta de apresentação", letter],
                    ])
                  }
                >
                  Baixar carta
                </button>
              )}
            </article>
          ))
        ) : (
          <a href="#precos">Ver Kit Candidatura, Carreira Completa e Jornada</a>
        )}
      </details>
      <details>
        <summary>Histórico de entrevistas ({data.history.length})</summary>
        {data.history.map((h, i) => (
          <p key={i}>
            {h.date} · {h.role} · {h.score}/100{" "}
            {data.history[i + 1]
              ? " · Variação " + (h.score - data.history[i + 1].score)
              : ""}
          </p>
        ))}
        <a href="/entrevista">Treinar agora →</a>
      </details>
      <details>
        <summary>Minhas compras</summary>
        {purchaseStatus === "ready" && typeof window !== "undefined" &&
          location.hostname === "prontodoc-curriculo-git-test-entrevista-a-ceeeea-angeloantunes1.vercel.app" && (
          <button type="button" className="secondary-button" onClick={async () => {
            tell("Consultando o Mercado Pago…");
            try {
              const response = await accountFetch("/api/orders/preview-search", {cache:"no-store"});
              const result = await response.json();
              tell(result.message || "Consulta indisponível.");
            } catch { tell("Consulta indisponível."); }
          }}>Consultar pedido de PDF no ambiente de teste</button>
        )}
        <p role="status">
          {purchaseStatus === "loading" ? "Consultando compras…"
            : purchaseStatus === "error" ? "Consulta indisponível. Recarregue antes de comprar novamente."
            : purchaseStatus === "guest" ? "Entre em Conta e nuvem com a mesma conta usada no pagamento para recuperar suas compras vinculadas."
            : active.length ? "Compras liberadas nesta conta"
            : "Nenhuma compra liberada nesta conta. O histórico local não confirma o pagamento."}
        </p>
        {active.map(id => <p key={id}>{plans[id].title} · Liberado</p>)}
        <strong>Histórico deste navegador</strong>
        {orders.map((o, i) => (
          <p key={i}>{o}</p>
        ))}
        <a href={"mailto:" + SITE_EMAIL + "?subject=Recuperar%20compra"}>
          Recuperar compra anterior pelo suporte
        </a>
      </details>
    </section>
  );
}
