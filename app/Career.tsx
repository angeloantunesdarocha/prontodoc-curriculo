"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { models, criteria, parseCV, type Resume } from "../lib/career";
import { plans, type PlanId } from "../lib/plans";
import { readFile } from "./files";

export function Landing({
  paid,
  start,
  go,
  choose,
  model,
}: {
  start: () => void;
  go: () => void;
  paid: boolean;
  choose: (n: number) => void;
  model: number;
}) {
  const sampleDialog = useRef<HTMLDialogElement>(null);
  const [sample, setSample] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const [role, setRole] = useState("Assistente administrativo");
  return (
    <>
      <nav className="pd-nav" aria-label="Navegação principal">
        <a className="brand" href="#inicio">
          <span className="brand-mark">▤</span>ProntoDoc
        </a>
        <div>
          <a href="#inicio">Início</a>
          <button onClick={start}>Criar currículo</button>
          <button onClick={go}>Analisar vaga</button>
          <a href="/entrevista">Treinar entrevista</a>
          <a href="#modelos">Modelos</a>
          <a href="#precos">Preços</a>
        </div>
        <a className="pd-pill" href="#documentos">
          Meus documentos
        </a>
      </nav>
      <section className="pd-hero" id="inicio">
        <div>
          <span className="pd-tag">CURRÍCULO + ENTREVISTA</span>
          <h1>
            Seu próximo emprego <em>começa aqui.</em>
          </h1>
          <p>
            Monte seu currículo, compare com a vaga e pratique suas respostas
            pelo celular.
          </p>
          <div className="pd-actions">
            <button className="primary-button" onClick={start}>
              Criar meu currículo grátis →
            </button>
            <a className="secondary-button" href="/entrevista">
              Treinar uma entrevista
            </a>
          </div>
          <small>Crie e baixe o PDF grátis com marca-d’água sem cadastro ou cartão. Para treinar ou comprar, entre com uma conta gratuita.</small>
        </div>
        <div className="pd-stage">
          <div className="pd-paper" style={{ borderColor: models[model][1] }}>
            <b style={{ color: models[model][1] }}>Ana Martins</b>
            <strong>{role || "Seu cargo"}</strong>
            <small>Belo Horizonte, MG · ana@example.com</small>
            <h3>Objetivo</h3>Atuar como {role || "profissional"} e contribuir
            para a organização da equipe.
            <h3>Experiência</h3>
            <strong>Auxiliar de escritório · 2024 – 2026</strong>Organizei
            documentos e acompanhei pedidos de clientes.
          </div>
          <label>
            Experimente trocar o cargo
            <input
              value={role}
              maxLength={55}
              onChange={(e) => setRole(e.target.value)}
            />
          </label>
        </div>
      </section>
      <section className="pd-wrap" id="modelos">
        <span className="pd-tag">01 / MODELOS</span>
        <h2>Escolha como se apresentar</h2>
        <p>
          O Profissional é grátis com marca-d’água. Do PDF Profissional de R$ 4,90 à Jornada, todos os planos de currículo liberam os oito modelos sem marca. A entrevista avulsa não inclui modelos pagos.
        </p>
        <div className="pd-grid pd-samples">
          {models.map(([name, , desc], i) => (
            <div key={name} className="pd-sample">
              <button
                type="button"
                disabled={!paid && i !== 0}
                aria-pressed={i === model}
                onClick={() => choose(i)}
              >
                <Image unoptimized
                  className="pd-template-thumb"
                  src={`/modelos/cv-${i}.svg`}
                  width={595}
                  height={842}
                  alt=""
                  loading="lazy"
                />
                <strong>{name}{!paid && i !== 0 ? " · Pago" : ""}</strong>
                <small>{desc}</small>
              </button>
              <button type="button" className="pd-read-sample"
                aria-label={`Ampliar amostra: ${name}`} aria-haspopup="dialog"
                onClick={() => {
                  setSample(i);
                  setZoom(false);
                  sampleDialog.current?.showModal();
                }}>
                Ampliar amostra
              </button>
            </div>
          ))}
        </div>
        <dialog className="pd-sample-view" ref={sampleDialog} onClose={()=>setSample(null)} aria-labelledby="pd-sample-title">
          {sample !== null && <>
          <header>
            <strong id="pd-sample-title">{models[sample][0]}</strong>
            <button type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>
              {zoom ? "Ajustar" : "Ampliar +"}
            </button>
            <button type="button" onClick={()=>sampleDialog.current?.close()}>Fechar</button>
          </header>
          <div key={sample} tabIndex={0} role="region" aria-label="Exemplo de currículo" className={zoom ? "pd-reading" : ""}>
            <Image unoptimized src={`/modelos/cv-${sample}.svg`} width={595} height={842}
              alt={`Currículo fictício de Ana Martins, modelo ${models[sample][0]}`} />
          </div>
          </>}
        </dialog>
      </section>
    </>
  );
}
export function Review({
  data,
  apply,
}: {
  data: Resume;
  apply: (r: Resume) => void;
}) {
  const [raw, set] = useState("");
  const [info, tell] = useState("");
  const checks = criteria(data);
  return (
    <div className="pd-stack">
      <label>
        Importar currículo em PDF ou DOCX
        <input
          type="file"
          accept=".pdf,.docx"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            set("");
            tell("Lendo no aparelho…");
            try {
              const s = await readFile(file);
              set(s);
              tell(
                s
                  ? "Revise o texto. Só preencheremos campos vazios reconhecidos."
                  : "Documento sem texto. Cole os dados ou use a voz.",
              );
            } catch {
              tell("Use um PDF com texto de até 20 páginas ou DOCX, até 5 MB.");
            }
          }}
        />
      </label>
      <small role="status">{info}</small>
      {raw && (
        <>
          <textarea
            aria-label="Texto importado"
            value={raw}
            onChange={(e) => set(e.target.value)}
          />
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              const next = { ...data };
              for (const [k, v] of Object.entries(parseCV(raw)))
                if (!next[k as keyof Resume]) next[k as keyof Resume] = v;
              apply(next);
              tell("Confira os campos preenchidos e complete os demais.");
            }}
          >
            Usar dados reconhecidos
          </button>
        </>
      )}
      <details>
        <summary>
          Revisão do currículo · {checks.filter(([ok]) => ok).length * 20}/100
        </summary>
        <p>Checklist de preenchimento. Cada item vale 20 pontos.</p>
        {checks.map(([ok, label]) => (
          <p key={label}>
            {ok ? "✓" : "Falta revisar ·"} {label}
          </p>
        ))}
      </details>
    </div>
  );
}
export function Prices({
  start,
  buy,
  busy,
}: {
  start: () => void;
  buy: (p: PlanId) => void;
  busy: PlanId | null;
}) {
  const card = (id: PlanId | "free") => (
    <article key={id}>
      <h3>
        {id === "free"
          ? "Grátis"
          : id === "vacancy"
            ? "Carreira Completa"
            : plans[id].title.split(" — ")[1]}
      </h3>
      <b>
        {id === "free"
          ? "R$ 0"
          : plans[id].amount.toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
      </b>
      <p>
        {id === "free"
          ? "Radar e PDF Profissional com marca sem cadastro. Com conta gratuita, um único simulado de três perguntas."
          : plans[id].description}
      </p>
      <button
        className={busy === id ? "primary-button" : "secondary-button"}
        aria-label={id === "free" ? undefined : "Escolher plano "+plans[id].title.split(" — ")[1]}
        aria-busy={busy === id}
        disabled={busy !== null}
        onClick={() => (id === "free" ? start() : buy(id))}
      >
        {id === "free" ? "Criar grátis" : "Escolher plano"}
      </button>
    </article>
  );
  return (
    <section id="precos" className="pd-wrap">
      <span className="pd-tag">PREÇOS</span>
      <h2>Pagamento único, sem assinatura</h2>
      <p>Para comprar, entre com uma conta gratuita. No Mercado Pago, escolha entre Pix, cartão de crédito ou pré-pago e boleto bancário. Confira o valor antes de confirmar. Nunca envie dinheiro para uma chave pessoal.</p>
      <p><a href="/seguranca">Segurança do pagamento</a> · <a href="/contato">Atendimento do ProntoDoc</a> · <a href="/termos#condicoes">Validade e limites</a> · <a href="/termos#reembolso">Cancelamento e reembolso</a></p>
      <div className="pd-offers">
        {card("free")}
        {card("pdf")}
        {card("versions")}
        {card("kit")}
        {card("vacancy")}
        {card("journey")}
      </div>
      <aside className="pd-offers pd-single" aria-label="Entrevista avulsa">
        <div><h3>Já tem currículo?</h3><p>Treine só a entrevista. Esta opção avulsa não inclui o PDF pago.</p></div>
        {card("interview")}
      </aside>
    </section>
  );
}
