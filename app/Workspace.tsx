"use client";
import { useEffect, useState, lazy, Suspense } from "react";
import type { Resume } from "../lib/career";
import { plans, isPlanId } from "../lib/plans";
import { readPlan, rememberPlan } from "./purchase-intent";
import { SITE_EMAIL } from "./site";
import { documentPDF } from "./files";
const Cloud = lazy(() => import("./Cloud"));
type Snapshot = { date: string; cv: Resume; letter: string };
type Job = { name: string; stage: string; date: string };
type History = { date: string; score: number; role: string };
export type Store = { docs: Snapshot[]; jobs: Job[]; history: History[] };
export default function Workspace({
  active, buy, busy,
  purchaseStatus,
  resume,
  restore,
  letter,
  message,
  kit,
}: {
  active: (keyof typeof plans)[];
  buy: (plan:keyof typeof plans)=>void;
  busy: boolean;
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
  const [selected, select] = useState<keyof typeof plans | null>(null);
  const [open, show] = useState(false);
  useEffect(() => {
    const login = (event:Event) => {
      select(event instanceof CustomEvent && isPlanId(event.detail) ? event.detail : null);
      show(true);
      requestAnimationFrame(() => {
        const panel=document.getElementById("pd-account");
        panel?.focus({preventScroll:true});
        panel?.scrollIntoView({block:"start"});
      });
    };
    window.addEventListener("pd-login", login);
    return () => window.removeEventListener("pd-login", login);
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (new URLSearchParams(location.search).has("conta")) {
        select(readPlan());
        show(true);
        requestAnimationFrame(() => {
        const panel=document.getElementById("pd-account");
        panel?.focus({preventScroll:true});
        panel?.scrollIntoView({block:"start"});
      });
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
        O rascunho, as três cópias editáveis e o histórico de evolução ficam neste navegador. Limpar os dados do site apaga os arquivos locais. Baixe os PDFs antes de trocar de aparelho.
      </p>
      <p>Para recuperar compras, entre com a mesma conta e abra Minhas compras. O progresso do simulado fica na conta. As respostas detalhadas ficam na aba do treino.</p>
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
        <button className="secondary-button" aria-expanded={open} onClick={() => show(!open)}>
          Conta e nuvem
        </button>
      </div>
      {open && (
        <div id="pd-account" tabIndex={-1} className="pd-stack" role="region" aria-label="Conta e nuvem">
          {selected && <section className="pd-intent">
            <strong>{plans[selected].title.split(" — ")[1]} · {plans[selected].amount.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}</strong>
            {purchaseStatus==="ready" ? active.includes(selected) ?
              <p>Esta compra já está liberada. Confira Minhas compras antes de comprar de novo.</p> :
              <button className="primary-button" disabled={busy} onClick={()=>buy(selected)}>{busy?"Abrindo…":"Continuar no Mercado Pago"}</button>
              : <p role="status">{purchaseStatus==="loading"?"Verificando sua conta…":purchaseStatus==="error"?"Não foi possível conferir suas compras. Recarregue antes de continuar.":"Entre com sua conta gratuita para continuar a compra. Você só paga no Mercado Pago."}</p>}
            <button className="secondary-button" disabled={busy} onClick={()=>{select(null);rememberPlan(null);location.hash="precos"}}>Voltar aos planos</button>
          </section>}
          <Suspense fallback="Abrindo…">
            <Cloud data={data} save={save} />
          </Suspense>
        </div>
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
        <p role="status">
          {purchaseStatus === "loading" ? "Consultando compras…"
            : purchaseStatus === "error" ? "Consulta indisponível. Recarregue antes de comprar novamente."
            : purchaseStatus === "guest" ? "Entre em Conta e nuvem com a mesma conta usada no pagamento para recuperar suas compras vinculadas."
            : active.length ? "Compras liberadas nesta conta"
            : "Nenhuma compra liberada nesta conta. O histórico local não confirma o pagamento."}
        </p>
        {active.map(id => <p key={id}>{plans[id].title} · Liberado</p>)}
        {orders.length > 0 && (
          <>
            <p><strong>Histórico deste navegador</strong></p>
            {orders.map((o, i) => (
              <p key={i}>{o}</p>
            ))}
          </>
        )}
        <a style={{ display: "block", marginTop: "0.75rem" }} href={"mailto:" + SITE_EMAIL + "?subject=Recuperar%20compra"}>
          Recuperar compra anterior pelo suporte
        </a>
      </details>
    </section>
  );
}
