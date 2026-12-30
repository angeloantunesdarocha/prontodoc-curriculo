"use client";
import { resumeAccess } from "../lib/radar-access";
import { Radar } from "./radar";
import type { Changes } from "../lib/radar";
import Link from "next/link";
import { rememberPlan } from "./purchase-intent";
import { accountFetch, db } from "./account";

import {
  CSSProperties,
  ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Landing, Prices, Review } from "./Career";
import Workspace from "./Workspace";
import { groups, weights } from "../lib/vacancy";
import { compare, models, type Resume } from "../lib/career";
import {
  licenseCategory,
  extraLabels,
  modelExtras,
  cvFilename,
} from "../lib/templates";
import { resumePDF } from "./files";
import { combineSpeechResults } from "../lib/speech";
type NameAlignment = "left" | "center" | "right";

type NameLayout = {
  fontSize: number;
  offsetX: number;
  offsetY: number;
  alignment: NameAlignment;
  breakAfter: number;
};

const defaultNameLayout: NameLayout = {
  fontSize: 38,
  offsetX: 0,
  offsetY: 0,
  alignment: "center",
  breakAfter: 0,
};

const emptyResume: Resume = {
  name: "",
  email: "",
  phone: "",
  city: "",
  role: "",
  objective: "",
  education: "",
  courses: "",
  experience: "",
  skills: "",
};

type PlanId = "pdf" | "versions" | "kit" | "interview" | "vacancy" | "journey";
type ResumeStyle = "ats" | "visual" | "vaga";
type PhotoChoice = "no" | "requested" | "visual";

type SpeechRecognitionEventLike = {
  results: ArrayLike<{ 0: { transcript: string } }>;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

type SmartRule = {
  keywords: string[];
  objective: (role: string) => string;
  skills: string[];
};

function normalizeText(text: string) {
  return text
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const SMART_RULES: SmartRule[] = [
  {
    keywords: ["vigilante", "seguranca", "porteiro", "vigia", "monitoramento"],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para atuar com responsabilidade, atenção preventiva, controle de acesso e proteção de pessoas e patrimônios, cumprindo os procedimentos da empresa com postura profissional.`,
    skills: [
      "Atenção",
      "Responsabilidade",
      "Controle de acesso",
      "Comunicação",
      "Trabalho em equipe",
      "Postura profissional",
    ],
  },
  {
    keywords: [
      "administrativo",
      "administrativa",
      "assistente",
      "auxiliar",
      "recepcionista",
      "rh",
      "escritorio",
    ],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para contribuir com organização, atendimento, controle de documentos e apoio às rotinas da equipe, desenvolvendo minhas competências e colaborando com bons resultados.`,
    skills: [
      "Organização",
      "Comunicação",
      "Pacote Office",
      "Atendimento ao cliente",
      "Gestão de documentos",
      "Trabalho em equipe",
    ],
  },
  {
    keywords: ["vendedor", "vendas", "comercial", "caixa", "promotor"],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para contribuir com atendimento de qualidade, identificação das necessidades dos clientes e alcance de metas, mantendo organização, cordialidade e foco em resultados.`,
    skills: [
      "Atendimento ao cliente",
      "Comunicação",
      "Negociação",
      "Organização",
      "Foco em resultados",
      "Trabalho em equipe",
    ],
  },
  {
    keywords: [
      "atendente",
      "atendimento",
      "telemarketing",
      "call center",
      "suporte",
    ],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para oferecer atendimento claro e respeitoso, solucionar solicitações com agilidade e contribuir para uma boa experiência dos clientes e da equipe.`,
    skills: [
      "Atendimento ao cliente",
      "Comunicação",
      "Empatia",
      "Agilidade",
      "Organização",
      "Resolução de problemas",
    ],
  },
  {
    keywords: [
      "motorista",
      "entregador",
      "logistica",
      "estoque",
      "almoxarife",
      "conferente",
    ],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para contribuir com segurança, pontualidade, organização e cumprimento das rotinas operacionais, cuidando dos materiais, veículos e prazos sob minha responsabilidade.`,
    skills: [
      "Pontualidade",
      "Responsabilidade",
      "Organização",
      "Atenção",
      "Trabalho em equipe",
      "Cumprimento de rotas e prazos",
    ],
  },
  {
    keywords: [
      "programador",
      "desenvolvedor",
      "tecnologia",
      "ti",
      "suporte tecnico",
      "sistemas",
    ],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para aplicar conhecimentos de tecnologia, aprender continuamente e colaborar na solução de problemas, na melhoria de processos e na entrega de resultados para a equipe.`,
    skills: [
      "Raciocínio lógico",
      "Resolução de problemas",
      "Aprendizado contínuo",
      "Organização",
      "Comunicação",
      "Trabalho em equipe",
    ],
  },
  {
    keywords: ["enfermagem", "cuidador", "saude", "farmacia", "clinica"],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para prestar atendimento cuidadoso, humanizado e responsável, seguindo procedimentos de segurança e colaborando com a equipe e o bem-estar das pessoas atendidas.`,
    skills: [
      "Empatia",
      "Atenção",
      "Responsabilidade",
      "Comunicação",
      "Organização",
      "Trabalho em equipe",
    ],
  },
  {
    keywords: [
      "limpeza",
      "servicos gerais",
      "auxiliar de producao",
      "operador",
      "manutencao",
    ],
    objective: (role) =>
      `Busco uma oportunidade como ${role} para contribuir com disciplina, organização, produtividade e cumprimento dos padrões de qualidade e segurança da empresa.`,
    skills: [
      "Organização",
      "Agilidade",
      "Responsabilidade",
      "Atenção aos detalhes",
      "Disciplina",
      "Trabalho em equipe",
    ],
  },
];

const EVIDENCE_SKILLS: { keywords: string[]; skill: string }[] = [
  { keywords: ["excel", "word", "office"], skill: "Pacote Office" },
  { keywords: ["informatica", "computador"], skill: "Informática" },
  { keywords: ["primeiros socorros"], skill: "Primeiros socorros" },
  {
    keywords: ["brigadista", "incendio"],
    skill: "Prevenção e combate a incêndio",
  },
  { keywords: ["habilitacao", "cnh", "carteira ab"], skill: "CNH" },
  {
    keywords: ["atendimento", "cliente", "recepcao"],
    skill: "Atendimento ao cliente",
  },
  { keywords: ["lideranca", "supervisor", "encarregado"], skill: "Liderança" },
  { keywords: ["estoque", "almoxarifado"], skill: "Controle de estoque" },
  { keywords: ["caixa"], skill: "Operação de caixa" },
  { keywords: ["vigilancia", "vigilante"], skill: "Vigilância patrimonial" },
  {
    keywords: ["motorista", "entrega", "rota"],
    skill: "Direção e cumprimento de rotas",
  },
];

function buildSmartSuggestions(
  role: string,
  education: string,
  courses: string,
  experience: string,
) {
  const cleanRole = role.replace(/\s+/g, " ").trim();
  if (!cleanRole) return { objective: "", skills: "" };

  const normalizedRole = normalizeText(cleanRole);
  const rule = SMART_RULES.find((item) =>
    item.keywords.some((keyword) => normalizedRole.includes(keyword)),
  );

  const selectedRule = rule ?? {
    objective: (desiredRole: string) =>
      `Busco uma oportunidade como ${desiredRole} para aplicar minhas experiências e conhecimentos com responsabilidade, disposição para aprender e compromisso com os resultados da equipe e da empresa.`,
    skills: [
      "Organização",
      "Comunicação",
      "Responsabilidade",
      "Proatividade",
      "Aprendizado contínuo",
      "Trabalho em equipe",
    ],
  };

  const evidence = normalizeText(`${education} ${courses} ${experience}`);
  const skills = [...selectedRule.skills];

  EVIDENCE_SKILLS.forEach(({ keywords, skill }) => {
    if (
      keywords.some((keyword) => evidence.includes(keyword)) &&
      !skills.includes(skill)
    ) {
      skills.push(skill);
    }
  });

  const distinctSkills = skills.filter((skill) =>
    evidence.includes(normalizeText(skill)),
  );

  return {
    objective: selectedRule.objective(cleanRole),
    skills: distinctSkills.slice(0, 8).join(", "),
  };
}

function ResumePreview({ generate }: { generate: () => Promise<Blob> }) {
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, report] = useState("Preparando PDF…");
  const view = useRef<HTMLDivElement>(null);
  const large = useRef<HTMLCanvasElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [zoom, resize] = useState(100);

  function copyPage(number: number) {
    const c = large.current;
    const src = view.current?.children[number - 1];
    if (c && src instanceof HTMLCanvasElement) {
      c.width = src.width;
      c.height = src.height;
      c.setAttribute("aria-label", src.getAttribute("aria-label") || "");
      c.getContext("2d")?.drawImage(src, 0, 0);
      c.parentElement?.scrollTo(0, 0);
    }
  }
  function goTo(number: number) {
    const list = view.current;
    const sheet = list?.children[number - 1];
    if (!list || !(sheet instanceof HTMLCanvasElement)) return;
    list.scrollTop = sheet.offsetTop;
    setPage(number);
    if (modal.current?.open) copyPage(number);
  }
  function trackPage() {
    const list = view.current;
    if (!list || modal.current?.open) return;
    const middle = list.scrollTop + list.clientHeight / 2;
    const next = Array.from(list.children).findIndex(
      (sheet) => sheet instanceof HTMLCanvasElement && sheet.offsetTop > middle,
    );
    setPage(next < 0 ? list.childElementCount || 1 : Math.max(1, next));
  }
  useEffect(() => {
    let stale = false;
    queueMicrotask(() => { if (!stale) report("Atualizando prévia…"); });
    const timer = setTimeout(async () => {
      try {
        const [file, { getDocumentProxy }] = await Promise.all([
          generate(),
          import("unpdf"),
        ]);
        if (stale) return;
        const pdf = await getDocumentProxy(
          new Uint8Array(await file.arrayBuffer()),
        );
        try {
          if (stale) return;
          const sheets = document.createDocumentFragment();
          for (let n = 1; n <= pdf.numPages; n++) {
            if (stale) return;
            const current = await pdf.getPage(n);
            const viewport = current.getViewport({ scale: 2 });
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const ctx = canvas.getContext("2d");
            if (!ctx) throw Error();
            await current.render({ canvas, canvasContext: ctx, viewport }).promise;
            const content = await current.getTextContent();
            const description = content.items
              .map((item) => ("str" in item ? item.str : ""))
              .join(" ");
            canvas.setAttribute("role", "img");
            canvas.setAttribute("aria-label", "Prévia do currículo em PDF, página " + n + ". " + description);
            sheets.append(canvas);
          }
          if (stale || !view.current) return;
          view.current.replaceChildren(sheets);
          setTotal(pdf.numPages);
          setPage(1);
          view.current.scrollTop = 0;
          if (modal.current?.open) copyPage(1);
          report("");
        } finally {
          await pdf.cleanup();
        }
      } catch {
        if (!stale)
          report(
            "Não foi possível mostrar a prévia. Tente baixar o PDF para conferir.",
          );
      }
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [generate]);
  return (
    <div className="pd-reader">
      <div role="status" style={{ marginBottom: 8, fontSize: 14 }}>
        {status || "Página " + page + " de " + total + " · A4"}
      </div>
      {total > 1 && (
        <div className="pd-actions" style={{ marginBottom: 10 }}>
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => goTo(page - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={page >= total}
            onClick={() => goTo(page + 1)}
          >
            Próxima página
          </button>
        </div>
      )}
      <button
        type="button"
        className="secondary-button"
        disabled={!!status}
        onClick={() => {
          resize(100);
          copyPage(page);
          modal.current?.showModal();
        }}
      >
        Ampliar prévia
      </button>
      <dialog ref={modal} className="pd-zoom" aria-label="PDF ampliado">
        <div>
          <button
            type="button"
            disabled={page <= 1 || !!status}
            onClick={() => goTo(page - 1)}
            aria-label="Página anterior"
          >
            ‹
          </button>
          <span>
            {page}/{total}
          </span>
          <button
            type="button"
            disabled={page >= total || !!status}
            onClick={() => goTo(page + 1)}
            aria-label="Avançar página"
          >
            ›
          </button>
          <button
            type="button"
            disabled={zoom <= 75}
            onClick={() => resize(zoom - 25)}
            aria-label="Reduzir"
          >
            −
          </button>
          {zoom}%
          <button
            type="button"
            disabled={zoom >= 250}
            onClick={() => resize(zoom + 25)}
            aria-label="Aumentar"
          >
            +
          </button>
          <button type="button" onClick={() => modal.current?.close()}>
            Fechar
          </button>
        </div>
        <section>
          {status}
          <canvas
            ref={large}
            style={{ width: zoom + "%", display: status ? "none" : "block" }}
          />
        </section>
      </dialog>
      <div
        ref={view}
        className="pd-sheets"
        role="region"
        aria-label="Páginas do currículo"
        tabIndex={0}
        onScroll={trackPage}
        hidden={!!status}
      />
    </div>
  );
}
type EntryField = "experience" | "education" | "languages";

function EntryBuilder({ field, append }: {
  field: EntryField;
  append: (text: string) => void;
}) {
  const [values, set] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState(false);
  const box = useRef<HTMLDetailsElement>(null);
  const job = field === "experience", language = field === "languages";
  const title = job ? "Cargo" : language ? "Idioma" : "Curso ou formação";
  const input = (label: string) => (
    <label>{label}
      <input data-no-voice="true" value={values[label] || ""}
        disabled={label === "Fim" && current}
        onChange={e => set({ ...values, [label]: e.target.value })} />
    </label>
  );
  const get = (k: string) => values[k]?.trim() || "";
  const start = get("Início"), end = current ? "Atual" : get("Fim");
  const period = start && end ? start + " a " + end
    : start ? "Início: " + start : current ? end : end ? "Fim: " + end : "";
  const heading = [get(title), language ? get("Nível") : get(job ? "Empresa" : "Instituição"), period]
    .filter(Boolean).join(" — ");
  const text = [heading, ...get("Descrição").split(/\r?\n/).filter(s => s.trim()).map(s => "• " + s.trim())]
    .filter(Boolean).join("\n");
  return <details className="pd-options" ref={box}>
    <summary>{job ? "Adicionar emprego" : language ? "Adicionar idioma e nível" : "Adicionar formação e período"}</summary>
    <div className="smart-panel">
      {input(title)}
      {language ? <label>Nível
        <select value={values["Nível"] || ""} onChange={e => set({ ...values, Nível: e.target.value })}>
          <option value="">Não informado</option>
          {["Básico", "Intermediário", "Avançado", "Fluente", "Nativo"].map(n => <option key={n}>{n}</option>)}
        </select>
      </label> : <>
        {input(job ? "Empresa" : "Instituição")}
        <p>Datas opcionais. Informe o ano ou mês e ano.</p>
        {input("Início")}{input("Fim")}
        <button type="button" className="secondary-button" aria-pressed={current}
          onClick={() => setCurrent(!current)}>{current ? "✓ " : ""}{job ? "Trabalho aqui atualmente" : "Em andamento"}</button>
        {job && <label>Descrição<textarea data-no-voice="true" value={values["Descrição"] || ""}
          onChange={e => set({ ...values, Descrição: e.target.value })} /></label>}
      </>}
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</p>
      <button type="button" className="secondary-button"
        disabled={language ? !get(title) : !text}
        onClick={() => {
          append(text);
          set({}); setCurrent(false);
          if (box.current) box.current.open = false;
        }}>Adicionar ao texto</button>
    </div>
  </details>;
}

function Formatting({ resume, update }: {
  resume: Resume;
  update: (field: keyof Resume, value: string) => void;
}) {
  const capitalize = (s: string) => s.split(/\r?\n/).map(line =>
    line.trim().replace(/[ \t]+/g, " ").replace(/^\p{Ll}/u, c => c.toLocaleUpperCase("pt-BR"))
  ).join("\n");
  const phone = resume.phone.trim().replace(/[ ().-]/g, "");
  const suggestions: [keyof Resume, string, string][] = [
    ["role", "Cargo", capitalize(resume.role)],
    ["courses", "Cursos", capitalize(resume.courses)],
    ["languages", "Idiomas", capitalize(resume.languages || "")],
    ["city", "Cidade/UF", capitalize(resume.city).replace(/\s*[-/,]\s*([a-z]{2})$/i, (_, uf) => "/" + uf.toUpperCase())],
  ];
  if (/^(\+55)?\d{10,11}$/.test(phone))
    suggestions.push(["phone", "Telefone (Brasil)", phone.replace(/^(\+55)?(\d{2})(\d{4,5})(\d{4})$/, (_, code, a,b,c) => (code ? "+55 " : "") + "("+a+") "+b+"-"+c)]);
  if (/^\+351\d{9}$/.test(phone)) suggestions.push(["phone","Telefone (Portugal)",phone.replace(/(\+351)(...)(...)(...)/,"$1 $2 $3 $4")]);
  const changes = suggestions.filter(([key,, value]) => value && value !== resume[key]);
  return <details className="pd-options">
    <summary>Sugestões de formatação</summary>
    {!changes.length && <p>Sem sugestões no momento. Você pode editar os campos diretamente.</p>}
    {changes.map(([key, label, value]) => <div key={key} className="smart-panel">
      <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{label} · {value}</p>
      <button type="button" className="secondary-button" onClick={() => update(key, value)}>Aplicar em {label}</button>
    </div>)}
  </details>;
}

function ExperienceDictation({ append }: { append: (text: string) => void }) {
  const [phase, setPhase] = useState<"closed" | "listening" | "stopping" | "review">("closed");
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const active = useRef<SpeechRecognitionLike | null>(null);
  const open = useRef(false);
  const busy = phase === "listening" || phase === "stopping";

  function disconnect() {
    const recognition = active.current;
    active.current = null;
    if (recognition) {
      recognition.onresult = recognition.onend = recognition.onerror = null;
      try { recognition.stop(); } catch { /* Já encerrado pelo navegador. */ }
    }
  }
  useEffect(() => () => disconnect(), []);

  function close() {
    open.current = false;
    disconnect();
    setDraft("");
    setPhase("closed");
    button.current?.focus();
  }

  function start() {
    if (active.current) return;
    open.current = true;
    const browser = window as typeof window & {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    function review(message: string) {
      active.current = null;
      setPhase("review");
      setHint(message);
    }
    if (!Recognition) {
      review("Ditado indisponível neste navegador. Você pode digitar abaixo.");
      return;
    }
    try {
      const recognition = new Recognition();
      active.current = recognition;
      recognition.lang = "pt-BR";
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        if (active.current === recognition)
          setDraft(combineSpeechResults(draft, event.results));
      };
      recognition.onend = () => {
        if (active.current === recognition)
          review("Revise antes de acrescentar. O texto anterior será mantido.");
      };
      recognition.onerror = () => {
        if (active.current === recognition)
          review("Não consegui ouvir. Confira o microfone ou digite abaixo.");
      };
      setPhase("listening");
      setHint("Ouvindo… Pare o ditado para revisar.");
      recognition.start();
    } catch {
      disconnect();
      review("Não foi possível iniciar o ditado. Você pode digitar abaixo.");
    }
  }

  function stop() {
    setPhase("stopping");
    setHint("Finalizando a transcrição…");
    try { active.current?.stop(); } catch {
      disconnect();
      setPhase("review");
      setHint("Confira o trecho transcrito antes de acrescentar.");
    }
  }

  function confirmDraft() {
    const text = draft.trim();
    if (!open.current || phase !== "review" || !text) return;
    close();
    append(text);
  }

  return (
    <div onKeyDown={(event) => {
      if (event.key === "Escape" && open.current) close();
    }}>
      <button
        type="button"
        ref={button}
        className={busy ? "danger-button" : "secondary-button"}
        disabled={phase === "stopping"}
        aria-expanded={phase !== "closed"}
        onClick={busy ? stop : start}
      >
        {busy ? "Parar ditado" : phase === "review" ? "🎙️ Ditar mais" : "🎙️ Ditar experiência"}
      </button>
      {phase !== "closed" && (
        <div className="smart-panel">
          <p role="status">{hint}</p>
          <label>
            Rascunho do ditado
            <textarea
              data-no-voice="true"
              value={draft}
              readOnly={busy}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <div className="inline-actions">
            <button type="button" className="primary-button" disabled={busy || !draft.trim()} onClick={confirmDraft}>
              Acrescentar
            </button>
            <button type="button" className="secondary-button" onClick={close}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const [resume, setResume] = useState<Resume>(emptyResume);
  const [preferredModel, pick] = useState(0);
  const [lang, language] = useState(0);
  const [active, setActive] = useState<PlanId[]>([]);
  const [purchaseStatus, setPurchaseStatus] = useState<"loading" | "guest" | "ready" | "error">("loading");
  const clean = resumeAccess(active);
  const model = clean ? preferredModel : 0;
  const kit = active.some((x) => ["kit", "vacancy", "journey"].includes(x));
  const canCopy = kit || active.includes("versions");
  const [owner, setOwner] = useState("");
  const [slot, setSlot] = useState(0);
  const [target, setTarget] = useState("");
  const [saveError, setSaveError] = useState(false);
  const returnToOriginal = useRef(()=>{});
  const lastVisual = useRef(0);
  function switchStyle(style: ResumeStyle) {
    if (style === "vaga" && !validCopy) {
      document.getElementById("vaga")?.scrollIntoView();
      return;
    }
    if (!clean && style !== "vaga") return;
    if (style === "ats") {
      if (model !== 6) lastVisual.current = model;
      pick(6);
    }
    if (style === "visual" && model === 6) pick(lastVisual.current);
    setResumeStyle(style);
  }
  function choose(n: number) {
    if (!clean && n !== 0) return;
    if (model !== 6) lastVisual.current = model;
    pick(n);
    language(n === 7 ? 1 : 0);
    setResumeStyle(n === 6 ? "ats" : "visual");
    startNew();
  }
  function restore(r: Resume) {
    setAutoObjective(false);
    setAutoSkills(false);
    resetDraft((v) => v + 1);
    setJobText("");
    undoRadar();
    setResume(r);
    removePhoto();
    startNew();
  }
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [entitlement, setEntitlement] = useState<PlanId | null>(null);
  const [resumeStyle, setResumeStyle] = useState<ResumeStyle>("visual");
  const [checkoutLoading, setCheckoutLoading] = useState<PlanId | null>(null);
  useEffect(() => {
    const resetOnReturn = (event: PageTransitionEvent) => {
      if (event.persisted) setCheckoutLoading(null);
    };
    window.addEventListener("pageshow", resetOnReturn);
    return () => window.removeEventListener("pageshow", resetOnReturn);
  }, []);
  const [notice, setNotice] = useState("");
  const [photoChoice, setPhotoChoice] = useState<PhotoChoice>("no");
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoFeedback, setPhotoFeedback] = useState("");
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const pendingPhoto = useRef<(() => void) | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  useEffect(() => () => pendingPhoto.current?.(), []);

  function cancelPhotoLoad() {
    pendingPhoto.current?.();
    setProcessingPhoto(false);
    setPhotoFeedback("");
  }

  function removePhoto() {
    cancelPhotoLoad();
    setPhotoUrl("");
  }
  const [jobText, setJobText] = useState("");
  const [draftVersion, resetDraft] = useState(0);
  const [autoObjective, setAutoObjective] = useState(false);
  const [autoSkills, setAutoSkills] = useState(false);
  const [nameLayout, setNameLayout] = useState<NameLayout>(defaultNameLayout);

  useEffect(() => {
    const pref = localStorage.getItem("pd-template");
    if (pref) {
      const [m, l] = pref.split(",").map(Number);
      if (models[m] && [0, 1, 2].includes(l)) {
        queueMicrotask(() => {
          pick(m);
          language(l);
          setResumeStyle(m === 6 ? "ats" : "visual");
        });
      }
    }
    const stored = window.localStorage.getItem("prontodoc-resume");
    const storedSmart = window.localStorage.getItem("prontodoc-smart-auto");

    if (stored) {
      try {
        const parsedResume = JSON.parse(stored) as Partial<Resume>;
        const restored = { ...emptyResume, ...parsedResume };
        queueMicrotask(() => setResume(restored));

        if (!storedSmart) {
          queueMicrotask(() => {
            setAutoObjective(!restored.objective.trim());
            setAutoSkills(false);
          });
        }
      } catch {
        window.localStorage.removeItem("prontodoc-resume");
      }
    }

    if (storedSmart) {
      try {
        const parsed = JSON.parse(storedSmart) as {
          objective?: boolean;
          skills?: boolean;
        };
        queueMicrotask(() => {
          setAutoObjective(parsed.objective ?? true);
          setAutoSkills(false);
        });
      } catch {
        window.localStorage.removeItem("prontodoc-smart-auto");
      }
    }

    const storedLayout = window.localStorage.getItem("prontodoc-name-layout");
    if (storedLayout) {
      try {
        const parsed = JSON.parse(storedLayout) as Partial<NameLayout>;
        queueMicrotask(() =>
          setNameLayout({ ...defaultNameLayout, ...parsed }),
        );
      } catch {
        window.localStorage.removeItem("prontodoc-name-layout");
      }
    }

    let revision = 0;
    const refresh = (signedIn = false, account = "") => {
      returnToOriginal.current();
      setOwner(account);
      setPurchaseStatus("loading");
      const current = ++revision;
      setActive([]);
      setEntitlement(null);
      accountFetch("/api/access", {cache:"no-store"})
        .then(async r=>{
          if (!r.ok) throw Error("Consulta indisponível");
          const data = await r.json();
          if (!Array.isArray(data.plans)) throw Error("Resposta inválida");
          return data;
        }).then(({plans})=>{
          if (current !== revision) return;
          setPurchaseStatus(signedIn ? "ready" : "guest");
          setActive(plans);
          setEntitlement(plans[0] || null);
        }).catch(()=>{
          if (current !== revision) return;
          setPurchaseStatus("error");
          setNotice("Não foi possível consultar suas compras. Recarregue antes de comprar novamente.");
        });
    };
    const sub = db?.auth.onAuthStateChange((event, session)=>{
      if (event !== "TOKEN_REFRESHED") setTimeout(() => refresh(!!session, session?.user.id), 0);
    });
    if (!sub) queueMicrotask(() => refresh());
    const route = () => {
      if (["#editor", "#vaga"].includes(location.hash))
        startNew(location.hash === "#vaga");
    };
    queueMicrotask(route);
    window.addEventListener("hashchange", route);
    return () => { ++revision; sub?.data.subscription.unsubscribe(); window.removeEventListener("hashchange", route); };
  }, []);

  useEffect(() => {
    if (!editing || slot) return;
    localStorage.setItem("pd-template", [preferredModel, lang].join(","));
    window.localStorage.setItem("prontodoc-resume", JSON.stringify(resume));
  }, [resume, editing, preferredModel, lang, slot]);

  useEffect(() => {
    if (slot) return;
    window.localStorage.setItem(
      "prontodoc-smart-auto",
      JSON.stringify({ objective: autoObjective, skills: autoSkills }),
    );
  }, [autoObjective, autoSkills, slot]);

  useEffect(() => {
    if (slot) return;
    window.localStorage.setItem(
      "prontodoc-name-layout",
      JSON.stringify(nameLayout),
    );
  }, [nameLayout, slot]);

  const smartSuggestions = useMemo(
    () =>
      buildSmartSuggestions(
        resume.role,
        resume.education,
        resume.courses,
        resume.experience,
      ),
    [resume.role, resume.education, resume.courses, resume.experience],
  );

  useEffect(() => {
    if (!resume.role.trim()) return;
    let stale = false;
    queueMicrotask(() => {
      if (stale) return;
      setResume((current) => {
        const objective = autoObjective
          ? smartSuggestions.objective
          : current.objective;
        const skills = autoSkills ? smartSuggestions.skills : current.skills;

        if (objective === current.objective && skills === current.skills)
          return current;
        return { ...current, objective, skills };
      });
    });
    return () => { stale = true; };
  }, [resume.role, smartSuggestions, autoObjective, autoSkills]);

  const progress = useMemo(() => {
    const complete = Object.keys(emptyResume).filter((key) =>
      resume[key as keyof Resume]?.trim(),
    ).length;
    return Math.round((complete / Object.keys(emptyResume).length) * 100);
  }, [resume]);

  function update(field: keyof Resume, value: string, manual = true) {
    setResume((current) => ({ ...current, [field]: value }));

    if (manual && field === "objective") setAutoObjective(false);
    if (manual && field === "skills") setAutoSkills(false);

    setSaved(true);
    window.setTimeout(() => setSaved(false), 1400);
  }

  function entry(field: EntryField) {
    return <EntryBuilder key={field + draftVersion} field={field}
      append={text => setResume(previous => ({
        ...previous,
        [field]: [previous[field], text].filter(Boolean).join("\n"),
      }))} />;
  }

  function applySmartSuggestions() {
    if (!resume.role.trim()) {
      setNotice(
        "Preencha primeiro o cargo desejado para gerar o objetivo e as habilidades.",
      );
      return;
    }

    if (
      !confirm(
        "Usar este objetivo? " +
          smartSuggestions.objective +
          "\nRevise antes de salvar.",
      )
    )
      return;
    setAutoObjective(false);
    setAutoSkills(false);
    setResume((current) => ({
      ...current,
      objective: smartSuggestions.objective,
      skills: current.skills || smartSuggestions.skills,
    }));
    setNotice(
      "Objetivo e habilidades atualizados. Revise e mantenha somente informações verdadeiras.",
    );
  }

  function startNew(vaga = false) {
    setEditing(true);
    const hash = vaga ? "#vaga" : "#editor";
    if (location.hash !== hash) history.pushState(null, "", hash);
    setTimeout(() => document.querySelector(hash)?.scrollIntoView(), 60);
  }
  const jobAnalysis = useMemo(
    () =>
      compare(jobText, {
        ...resume,
        ...Object.fromEntries(
          (["projects", "certificates", "languages", "license"] as const)
            .filter((k) => !modelExtras[model].includes(k))
            .map((k) => [k, ""]),
        ),
      }),
    [jobText, resume, model],
  );
  const [approved, setApproved] = useState<{source: Resume; changes: Changes} | null>(null);
  const validCopy = approved?.source === resume ? approved.changes : null;
  const displayedResume = useMemo(() =>
    resumeStyle === "vaga" && validCopy ? {...resume,...validCopy} : resume,
    [resume, resumeStyle, validCopy]);
  const currentDraft = useMemo(() => ({
    resume, preferredModel, lang, nameLayout, jobText, photoChoice, photoUrl,
    autoObjective, autoSkills, resumeStyle, changes:validCopy, target,
  }), [resume, preferredModel, lang, nameLayout, jobText, photoChoice, photoUrl,
    autoObjective, autoSkills, resumeStyle, validCopy, target]);
  type Draft = typeof currentDraft;
  const original = useRef<Draft | null>(null);
  const copyKey = (i:number) => "pd-application-v1:"+owner+":"+i;
  function openCopy(i:number) {
    if (i===slot || (i && !canCopy)) return;
    if (!slot) original.current=currentDraft;
    let next=original.current;
    if (!next) return;
    try {
      if (i) {
        const raw=localStorage.getItem(copyKey(i));
        next=raw ? JSON.parse(raw) as Draft : {
          ...next, resume:{...next.resume,...(next.resumeStyle==="vaga"?next.changes:null)},
          target:"", changes:null, jobText:"", resumeStyle:next.preferredModel===6?"ats":"visual",
          autoObjective:false, autoSkills:false
        };
        if (!next.resume || typeof next.resume.name!=="string" || !models[next.preferredModel]) throw Error();
      }
    } catch { setNotice("Não foi possível abrir a cópia. Os dados salvos foram preservados."); return; }
    cancelPhotoLoad();
    resetDraft(v=>v+1);
    setSlot(i); setResume(next.resume); pick(next.preferredModel); language(next.lang);
    setNameLayout(next.nameLayout); setJobText(next.jobText); setTarget(next.target);
    setSaved(false); setNotice("");
    setPhotoChoice(next.photoChoice); setPhotoUrl(next.photoUrl);
    setAutoObjective(next.autoObjective); setAutoSkills(next.autoSkills);
    setApproved(next.changes?{source:next.resume,changes:next.changes}:null);
    setResumeStyle(next.resumeStyle); setSaveError(false);
  }
  useEffect(()=>{
    if (!slot || !canCopy) return;
    try {
      localStorage.setItem("pd-application-v1:"+owner+":"+slot,JSON.stringify(currentDraft));
      queueMicrotask(()=>setSaveError(false));
    } catch { queueMicrotask(()=>setSaveError(true)); }
  },[slot,owner,canCopy,currentDraft]);
  useEffect(()=>{ returnToOriginal.current=()=>openCopy(0); });
  function undoRadar() {
    setApproved(null);
    if (resumeStyle === "vaga") setResumeStyle(model === 6 ? "ats" : "visual");
  }

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    cancelPhotoLoad();
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        !file.size || file.size > 8 * 1024 * 1024) {
      setPhotoFeedback("Escolha uma foto JPG, PNG ou WebP de até 8 MB.");
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    function release() {
      image.onload = image.onerror = null;
      image.removeAttribute("src");
      URL.revokeObjectURL(url);
      pendingPhoto.current = null;
    }
    pendingPhoto.current = release;
    setProcessingPhoto(true);
    setPhotoFeedback("Preparando foto…");
    image.decoding = "async";
    image.onerror = () => {
      release();
      setProcessingPhoto(false);
      setPhotoFeedback("Não foi possível ler a foto. Escolha outra imagem.");
    };
    image.onload = () => {
      const canvas = document.createElement("canvas");
      try {
        const w = image.naturalWidth, h = image.naturalHeight;
        if (!w || !h || Math.max(w, h) > 8192 || w * h > 24000000) {
          setPhotoFeedback("Resolução muito alta. Escolha uma foto de até 24 MP e 8192 pixels por lado.");
          return;
        }
        // Mesma proporção da área de foto no PDF, sem recortar o rosto.
        canvas.width = 460;
        canvas.height = 580;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error();
        const scale = Math.min(canvas.width / w, canvas.height / h);
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, (canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2, w * scale, h * scale);
        const jpeg = canvas.toDataURL("image/jpeg", 0.86);
        if (!jpeg.startsWith("data:image/jpeg;base64,")) throw Error();
        setPhotoUrl(jpeg);
        setPhotoFeedback(Math.min(w, h) < 400 ? "Foto adicionada. A resolução é baixa." : "Foto adicionada ao currículo.");
      } catch {
        setPhotoFeedback("Não foi possível preparar a foto. Tente uma imagem menor.");
      } finally {
        canvas.width = canvas.height = 0;
        release();
        setProcessingPhoto(false);
      }
    };
    image.src = url;
  }

  const coverLetter = useMemo(
    () =>
      `Olá,\n\nMeu nome é ${displayedResume.name || "candidato(a)"} e gostaria de me candidatar a uma oportunidade como ${displayedResume.role || "profissional"}${target.trim() ? " ("+target.trim()+")" : ""}. ${displayedResume.objective || "Tenho interesse em contribuir com a equipe, aprender e gerar bons resultados."}\n\n${[displayedResume.education, displayedResume.courses, displayedResume.skills].filter(Boolean).join("\n")}\n\nAgradeço pela atenção e fico à disposição para uma entrevista.\n\nAtenciosamente,\n${displayedResume.name || "Seu nome"}`,
    [displayedResume, target],
  );

  const whatsappMessage = useMemo(
    () =>
      `Olá! Meu nome é ${displayedResume.name || "seu nome"}. Tenho interesse na oportunidade de ${displayedResume.role || "trabalho"}${target.trim() ? " ("+target.trim()+")" : ""} e gostaria de encaminhar meu currículo para avaliação. Fico à disposição para conversar. Obrigado(a)!`,
    [displayedResume, target],
  );

  async function startCheckout(plan: PlanId) {
    setCheckoutLoading(plan);
    setNotice("");

    try {
      const response = await accountFetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      const data = await response.json();

      if (response.status === 401) {
        rememberPlan(plan);
        window.dispatchEvent(new CustomEvent("pd-login",{detail:plan}));
        setCheckoutLoading(null);
        return;
      }
      if (data.error) {
        setNotice(data.error);
        setCheckoutLoading(null);
        return;
      }
      if (data.checkoutUrl) {
        // Redireciona diretamente para o checkout do Mercado Pago
        rememberPlan(null);
        window.location.href = data.checkoutUrl;
      } else {
        throw new Error("URL de checkout não disponível");
      }
    } catch {
      setNotice("Não foi possível iniciar o pagamento. Tente novamente.");
      setCheckoutLoading(null);
    }
  }

  const generate = useMemo(() => {
    let saved: Promise<Blob> | undefined;
    return () => {
      if (!saved)
        saved = resumePDF(
          displayedResume,
          model,
          lang,
          !clean,
          model !== 6 && photoChoice !== "no"
            ? photoUrl
            : "",
          nameLayout.fontSize,
          nameLayout.alignment,
          nameLayout,
        ).catch((error) => {
          saved = undefined;
          throw error;
        });
      return saved;
    };
  }, [
    displayedResume,
    model,
    lang,
    clean,
    photoChoice,
    photoUrl,
    nameLayout,
  ]);
  async function downloadPdf() {
    if (!displayedResume.name.trim()) {
      setNotice("Informe seu nome antes de baixar.");
      return;
    }
    try {
      const file = await generate();
      const href = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = href;
      link.download = (slot ? "Versao-"+slot+"-" : "") + cvFilename(displayedResume.name, lang);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    } catch {
      setNotice(
        "Não foi possível gerar o PDF. Confira a foto e tente novamente.",
      );
    }
  }
  async function copyText(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setNotice(`${label} copiada.`);
  }

  const nameWordOptions = resume.name.trim().split(/\s+/).filter(Boolean);

  return (
    <main>
      <Landing
        start={() => startNew()}
        go={() => startNew(true)}
        paid={clean}
        choose={choose}
        model={model}
      />
      {notice && (
        <div className="pd-toast">
          <span role="status">{notice}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setNotice("")}>×</button>
        </div>
      )}
      <section
        className={`builder section ${editing ? "is-open" : ""}`}
        id="editor"
      >
        <div className="section-heading">
          <span className="kicker">Seu currículo</span>
          <h2>Preencha, revise e baixe</h2>
          <p>
            {saveError ? "Cópia ainda não salva." : saved
              ? "Alterações salvas neste aparelho."
              : `${progress}% preenchido`}
          </p>
        </div>
        {!editing ? (
          <div className="builder-closed">
            <p>Você pode experimentar sem criar conta e sem informar cartão.</p>
            <button className="primary-button" onClick={() => startNew()}>
              Começar agora
            </button>
          </div>
        ) : (
          <div className="builder-grid">
            <form
              className="resume-form"
              onSubmit={(event) => event.preventDefault()}
            >
              {canCopy && <section className="pd-copies" aria-label="Currículos por candidatura">
                <strong>Três versões independentes</strong>
                <p>Na primeira abertura, cada versão copia o original. Edite os campos ou use o Radar para adaptar à vaga. Os dados e a foto ficam neste navegador. Baixe o PDF de cada versão separadamente.</p>
                <div>{["Original","Versão 1","Versão 2","Versão 3"].map((label,i)=>
                  <button key={i} type="button" aria-pressed={slot===i} disabled={processingPhoto || (saveError && slot!==i)} onClick={()=>openCopy(i)}>{label}</button>)}</div>
                {!!slot && <label>Empresa ou identificação da vaga
                  <input maxLength={80} value={target} onChange={e=>setTarget(e.target.value)} placeholder="Ex.: Loja Centro" />
                </label>}
                {saveError && <p role="alert">Sem espaço para salvar. Baixe seu PDF e libere espaço ou retire a foto antes de trocar de versão.</p>}
              </section>}
              <Review key={slot} data={resume} apply={restore} />
              <label>
                Modelo
                <select value={model} onChange={(e) => choose(+e.target.value)}>
                  {models.map(([n], i) => (
                    <option key={n} value={i} disabled={!clean && i !== 0}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              {!clean && <small>Grátis · Profissional com marca em todas as páginas. Os planos de currículo a partir de R$ 4,90 liberam os oito modelos sem marca.</small>}
              <a href="#modelos">Comparar os oito modelos</a>
              <small>
                O idioma altera os títulos e o rodapé. O texto preenchido
                permanece como você escreveu.
              </small>
              <label>
                Idioma dos títulos do PDF
                <select
                  value={lang}
                  onChange={(e) => language(+e.target.value)}
                >
                  <option value="0">Português</option>
                  <option value="1">English</option>
                  <option value="2">Español</option>
                </select>
              </label>
              <div
                className="progress-track"
                aria-label={`${progress}% preenchido`}
              >
                <span style={{ width: `${progress}%` }} />
              </div>

              <label>
                Nome completo
                <input
                  data-no-voice="true"
                  value={resume.name}
                  onChange={(event) => update("name", event.target.value)}
                  placeholder="Ex.: Ana Souza"
                />
              </label>

              <fieldset className="smart-panel name-layout-panel">
                <legend>↔ Ajustar o nome no currículo</legend>
                <p>
                  Altere somente a apresentação do nome. Os dados digitados não
                  serão modificados.
                </p>
                <label className="name-size-control">
                  Tamanho do nome: <strong>{nameLayout.fontSize}px</strong>
                  <input
                    type="range"
                    min="24"
                    max="52"
                    step="1"
                    value={nameLayout.fontSize}
                    onChange={(event) =>
                      setNameLayout((current) => ({
                        ...current,
                        fontSize: Number(event.target.value),
                      }))
                    }
                  />
                </label>
                <div
                  className="name-control-group"
                  role="group"
                  aria-label="Alinhamento do nome"
                >
                  <span>Alinhamento</span>
                  {(["left", "center", "right"] as NameAlignment[]).map(
                    (alignment) => (
                      <button
                        type="button"
                        key={alignment}
                        className={
                          nameLayout.alignment === alignment
                            ? "primary-button"
                            : "secondary-button"
                        }
                        onClick={() =>
                          setNameLayout((current) => ({
                            ...current,
                            alignment,
                          }))
                        }
                      >
                        {
                          {
                            left: "Esquerda",
                            center: "Centro",
                            right: "Direita",
                          }[alignment]
                        }
                      </button>
                    ),
                  )}
                </div>
                <div
                  className="name-move-controls"
                  role="group"
                  aria-label="Mover nome"
                >
                  <span>Mover o nome</span>
                  <button
                    type="button"
                    onClick={() =>
                      setNameLayout((current) => ({
                        ...current,
                        offsetY: current.offsetY - 4,
                      }))
                    }
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNameLayout((current) => ({
                        ...current,
                        offsetX: current.offsetX - 4,
                      }))
                    }
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNameLayout((current) => ({
                        ...current,
                        offsetX: current.offsetX + 4,
                      }))
                    }
                  >
                    →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNameLayout((current) => ({
                        ...current,
                        offsetY: current.offsetY + 4,
                      }))
                    }
                  >
                    ↓
                  </button>
                </div>
                <label>
                  Colocar parte do nome na linha de baixo
                  <select
                    value={nameLayout.breakAfter}
                    onChange={(event) =>
                      setNameLayout((current) => ({
                        ...current,
                        breakAfter: Number(event.target.value),
                      }))
                    }
                  >
                    <option value={0}>Manter o nome em uma linha</option>
                    {nameWordOptions.slice(0, -1).map((word, index) => (
                      <option value={index + 1} key={`${word}-${index}`}>
                        Quebrar depois de “{word}”
                      </option>
                    ))}
                  </select>
                </label>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setNameLayout(defaultNameLayout)}
                  >
                    Restaurar posição
                  </button>
                </div>
              </fieldset>

              <div className="field-row">
                <label>
                  E-mail
                  <input
                    data-no-voice="true"
                    type="email"
                    value={resume.email}
                    onChange={(event) => update("email", event.target.value)}
                    placeholder="voce@email.com"
                  />
                </label>
                <label>
                  Telefone
                  <input
                    data-no-voice="true"
                    inputMode="tel"
                    value={resume.phone}
                    onChange={(event) => update("phone", event.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                </label>
              </div>

              <div className="field-row">
                <label>
                  Cidade
                  <input
                    data-no-voice="true"
                    value={resume.city}
                    onChange={(event) => update("city", event.target.value)}
                    placeholder="Cidade, Estado"
                  />
                </label>
                <label>
                  Cargo desejado
                  <input
                    data-no-voice="true"
                    value={resume.role}
                    onChange={(event) => update("role", event.target.value)}
                    placeholder="Ex.: Auxiliar administrativo"
                  />
                </label>
              </div>

              <div className="smart-autofill-card" aria-live="polite">
                <div>
                  <strong>✨ Preenchimento inteligente</strong>
                  <p>
                    Informe o cargo e toque em Atualizar sugestões para revisar
                    o objetivo. Suas habilidades já preenchidas serão mantidas.
                  </p>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={applySmartSuggestions}
                >
                  Atualizar sugestões
                </button>
                <small>
                  Objetivo:{" "}
                  {autoObjective ? "automático" : "editado manualmente"} ·
                  Habilidades:{" "}
                  {autoSkills ? "automáticas" : "editadas manualmente"}. Revise
                  e mantenha apenas informações verdadeiras.
                </small>
              </div>

              <label>
                Objetivo profissional
                <textarea
                  value={resume.objective}
                  onChange={(event) => update("objective", event.target.value)}
                  placeholder="Será personalizado de acordo com o cargo desejado."
                />
              </label>
              <label>
                Formação
                <textarea
                  value={resume.education}
                  onChange={(event) => update("education", event.target.value)}
                  placeholder="Curso, instituição e ano"
                />
              </label>
              {entry("education")}
              <label>
                Cursos
                <textarea
                  value={resume.courses}
                  onChange={(event) => update("courses", event.target.value)}
                  placeholder={
                    "Um curso por linha. Ex.:\nInformática básica — concluído\nPrimeiros socorros — concluído"
                  }
                />
              </label>
              <label>
                Experiências
                <textarea
                  data-no-voice="true"
                  value={resume.experience}
                  onChange={(event) => update("experience", event.target.value)}
                  placeholder="Cargo, empresa e principais atividades"
                />
              </label>
              <ExperienceDictation
                key={draftVersion}
                append={(text) => setResume((current) => ({
                  ...current,
                  experience: current.experience
                    ? current.experience + (current.experience.endsWith("\n") ? "" : "\n") + text
                    : text,
                }))}
              />
              {entry("experience")}
              <label>
                Habilidades
                <input
                  value={resume.skills}
                  onChange={(event) => update("skills", event.target.value)}
                  placeholder="Ex.: atendimento, Excel, organização"
                />
              </label>

              <details className="pd-options">
                <summary>Campos opcionais · {models[model][0]}</summary>
                <p>
                  Preencha apenas o que fizer sentido para a vaga. Cada modelo
                  exibe seus próprios campos e mantém os demais guardados no
                  editor.
                </p>
                {model <= 1 && <p>Use uma URL por linha. No campo GitHub, também vale @usuário.</p>}
                {modelExtras[model].map((k) => (
                  <label key={k}>
                    {extraLabels[k][0]}
                    {k === "license" ? (
                      <select
                        value={licenseCategory(resume.license ?? "")}
                        onChange={(e) => update(k, e.target.value)}
                      >
                        <option value="">Não informar</option>
                        {Array.from(
                          new Set([
                            "A",
                            "B",
                            "C",
                            "D",
                            "E",
                            "AB",
                            "AC",
                            "AD",
                            "AE",
                            "ACC",
                            licenseCategory(resume.license ?? ""),
                          ]),
                        )
                          .filter(Boolean)
                          .map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                      </select>
                    ) : (
                      <textarea
                        rows={2}
                        value={resume[k] ?? ""}
                        onChange={(e) => update(k, e.target.value)}
                      />
                    )}
                  </label>
                ))}
                {modelExtras[model].includes("languages") && entry("languages")}
              </details>
              <Formatting resume={resume} update={update} />

              {model === 6 ? (
                <p>O modelo ATS usa uma coluna e não inclui foto.</p>
              ) : (
                <fieldset className="smart-panel">
                  <legend>📷 Foto no currículo</legend>
                  <p>
                    O padrão recomendado é sem foto. Use somente se a empresa
                    pedir ou se você desejar uma apresentação visual.
                  </p>
                  <div className="choice-grid">
                    <label>
                      <input
                        type="radio"
                        name="photo"
                        checked={photoChoice === "no"}
                        onChange={() => { cancelPhotoLoad(); setPhotoChoice("no"); }}
                      />{" "}
                      Sem foto <small>Recomendado para ATS</small>
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="photo"
                        checked={photoChoice === "requested"}
                        onChange={() => setPhotoChoice("requested")}
                      />{" "}
                      Empresa solicitou
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="photo"
                        checked={photoChoice === "visual"}
                        onChange={() => setPhotoChoice("visual")}
                      />{" "}
                      Currículo visual
                    </label>
                  </div>
                  {photoChoice !== "no" && (
                    <>
                      <input ref={gallery} hidden type="file" accept="image/*" onChange={handlePhoto} />
                      <input ref={camera} hidden type="file" accept="image/*" capture="user" onChange={handlePhoto} />
                      <button type="button" className="secondary-button" disabled={processingPhoto}
                        onClick={() => gallery.current?.click()}>Escolher foto da galeria</button>
                      <button type="button" className="secondary-button" disabled={processingPhoto}
                        onClick={() => camera.current?.click()}>Tirar foto</button>
                      <p>No computador, o navegador pode abrir o seletor de arquivos. Para trocar a foto, escolha outra.</p>
                      {photoUrl && (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={photoUrl} width={92} height={116} alt="Foto selecionada para o currículo" />
                          <button type="button" className="secondary-button" onClick={removePhoto}>Remover foto</button>
                        </>
                      )}
                      <p role="status" className="field-feedback">{photoFeedback}</p>
                      <ul className="photo-guide">
                        <li>Rosto e ombros centralizados</li>
                        <li>Fundo claro e neutro</li>
                        <li>Sem filtros ou outras pessoas</li>
                      </ul>
                    </>
                  )}
                </fieldset>
              )}

              <fieldset id="vaga" className="smart-panel vacancy-panel">
                <legend>Radar Inteligente de Vagas</legend>
                <Radar languages={modelExtras[model].includes("languages")} key={draftVersion} job={jobText} resume={resume} analysis={jobAnalysis}
                  change={text=>{setJobText(text);undoRadar()}}
                  approve={changes=>{setApproved({source:resume,changes});setResumeStyle("vaga")}}
                  applied={!!validCopy} undo={undoRadar}/>
                {jobText.trim() && (
                  <div className="match-result">
                    {jobAnalysis.total ? (
                      <>
                        <strong>
                          {jobAnalysis.score}% de cobertura de termos
                        </strong>
                        <div className="score-track">
                          <span style={{ width: jobAnalysis.score + "%" }} />
                        </div>
                        <p>
                          {jobAnalysis.matched.length} de{" "}
                          {jobAnalysis.items.length} critérios encontrados no
                          currículo · {jobAnalysis.points} de{" "}
                          {jobAnalysis.total} pontos.
                        </p>
                        <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
                          <span style={{ color: "#10634c" }}>
                            Encontrados · {jobAnalysis.matched.length}
                          </span>
                          <span style={{ color: "#874509" }}>
                            Correspondências parciais ·{" "}
                            {jobAnalysis.partial.length}
                          </span>
                          <span style={{ color: "#475569" }}>
                            Não identificados · {jobAnalysis.missing.length}
                          </span>
                        </div>
                        {jobAnalysis.partial.length > 0 && (
                          <div
                            style={{
                              background: "#fff7e5",
                              borderLeft: "3px solid #ad6700",
                              padding: 12,
                              borderRadius: 6,
                            }}
                          >
                            <strong style={{ color: "#734000" }}>
                              Potencial após confirmação ·{" "}
                              {jobAnalysis.potential}%
                            </strong>
                            <p>
                              {jobAnalysis.potentialPoints} de{" "}
                              {jobAnalysis.total} pontos se você puder comprovar
                              todos os itens parciais. Eles ainda não somam
                              pontos.
                            </p>
                          </div>
                        )}
                        <details>
                          <summary>Como calculamos</summary>
                          <p>
                            Cada requisito vale {weights[0]} pontos, cada
                            responsabilidade vale {weights[1]} e cada
                            diferencial vale {weights[2]}. Só os itens
                            encontrados pontuam. O potencial simula o valor
                            integral dos parciais caso todos sejam comprovados.
                            Comparamos expressões do anúncio com seus dados
                            neste dispositivo. A estimativa considera apenas os
                            critérios reconhecidos e não prevê contratação.
                            Confira níveis, datas e experiências no anúncio
                            original.
                          </p>
                        </details>
                        {groups.map((title, index) => {
                          const items = jobAnalysis.items.filter(
                            (i) => i.group === index,
                          );
                          if (!items.length) return null;
                          return (
                            <section
                              key={title}
                              style={{
                                borderTop: "1px solid #dbe4ef",
                                paddingTop: 12,
                              }}
                            >
                              <strong>
                                {title} · {items.filter((i) => i.proof).length}/
                                {items.length}
                              </strong>
                              {items.map((i) => (
                                <div
                                  key={i.label}
                                  style={{
                                    padding: "7px 0",
                                    fontSize: 14,
                                    overflowWrap: "anywhere",
                                  }}
                                >
                                  {i.proof ? (
                                    <details>
                                      <summary
                                        style={{
                                          color: "#10634c",
                                          cursor: "pointer",
                                        }}
                                      >
                                        Encontrado · {i.label}
                                      </summary>
                                      <p>{i.proof}</p>
                                    </details>
                                  ) : i.related ? (
                                    <details>
                                      <summary
                                        style={{
                                          color: "#874509",
                                          cursor: "pointer",
                                        }}
                                      >
                                        Correspondência parcial · {i.label}
                                      </summary>
                                      <p>{i.related}</p>
                                      <p>{i.hint}</p>
                                    </details>
                                  ) : (
                                    <span style={{ color: "#475569" }}>
                                      Não identificado · {i.label}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </section>
                          );
                        })}
                        <p>
                          Toque em um item encontrado ou parcial para conferir o
                          trecho. Edite apenas informações verdadeiras no
                          currículo para recalcular a cobertura. A adaptação só
                          muda a ordem dos cursos e habilidades.
                        </p>
                      </>
                    ) : (
                      <p>
                        Não reconhecemos critérios suficientes. Cole os
                        requisitos e as responsabilidades, de preferência um por
                        linha.
                      </p>
                    )}
                    {!!jobAnalysis.manual.length && (
                      <details>
                        <summary>
                          Trechos para revisão manual (
                          {jobAnalysis.manual.length})
                        </summary>
                        <p>Estes trechos ficam fora da pontuação.</p>
                        {jobAnalysis.manual.map((t) => (
                          <p key={t}>{t}</p>
                        ))}
                      </details>
                    )}
                  </div>
                )}
              </fieldset>

              <div
                className="version-switch"
                role="group"
                aria-label="Versão do currículo"
              >
                {clean && <>
                <button
                  type="button"
                  className={
                    resumeStyle === "ats"
                      ? "primary-button"
                      : "secondary-button"
                  }
                  onClick={() => switchStyle("ats")}
                >
                  Versão ATS
                </button>
                <button
                  type="button"
                  className={
                    resumeStyle === "visual"
                      ? "primary-button"
                      : "secondary-button"
                  }
                  onClick={() => switchStyle("visual")}
                >
                  Versão visual
                </button>
                </>}
                {!clean && validCopy && <button type="button" className="secondary-button" onClick={()=>setResumeStyle("visual")}>Original</button>}
                {jobText.trim() && (
                  <button
                    type="button"
                    className={
                      resumeStyle === "vaga"
                        ? "primary-button"
                        : "secondary-button"
                    }
                    onClick={() => switchStyle("vaga")}
                  >
                    {validCopy ? "Para esta vaga" : "Revisar no Radar"}
                  </button>
                )}
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    if (!confirm("Limpar o rascunho atual?")) return;
                    removePhoto();
                    undoRadar();
                    setJobText("");
                    resetDraft((v) => v + 1);
                    setTarget("");
                    setResume(emptyResume);
                    setNameLayout(defaultNameLayout);
                    setAutoObjective(false);
                    setAutoSkills(false);
                  }}
                >
                  Limpar
                </button>
                <button
                  type="button"
                  className="primary-button"
                  onClick={downloadPdf}
                >
                  {clean ? "Baixar PDF sem marca" : "Baixar PDF grátis"}
                </button>
              </div>
              <p className="privacy-note">
                Rascunho salvo neste aparelho.{" "}
                {!clean && "O PDF grátis contém marca-d’água."}
              </p>
            </form>
            <div
              className="builder-preview pd-preview"
              style={{ "--ink": models[model][1] } as CSSProperties}
            >
              <span className="preview-label">
                {model === 6 && resumeStyle === "ats"
                  ? "ATS • sem foto"
                  : resumeStyle === "vaga" && validCopy
                    ? "Adaptado à vaga"
                    : "Visual profissional"}
              </span>
              {resumeStyle === "vaga" && validCopy && (
                <p>
                  Prévia da adaptação ·{" "}
                  <button
                    onClick={undoRadar}
                  >
                    Desfazer
                  </button>
                </p>
              )}
              <ResumePreview generate={generate} />
            </div>
          </div>
        )}
      </section>

      <Workspace
        active={active}
        purchaseStatus={purchaseStatus}
        buy={startCheckout}
        busy={!!checkoutLoading}
        resume={displayedResume}
        restore={restore}
        kit={kit}
        letter={coverLetter}
        message={whatsappMessage}
      />
      {entitlement && (
        <section className="premium-delivery section" id="meus-produtos">
          <div className="section-heading">
            <span className="kicker">Compra liberada</span>
            <h2>Seus recursos ProntoDoc</h2>
            <p>
              Plano ativo:{" "}
              {
                {
                  pdf: "PDF Profissional",
                  versions: "3 versões",
                  kit: "Kit Candidatura",
                  interview: "Entrevista Completa",
                  vacancy: "Carreira Completa",
                  journey: "Jornada de Contratação",
                }[entitlement]
              }
              .
            </p>
          </div>

          {active.some((p) =>
            ["versions", "kit", "vacancy", "journey"].includes(p),
          ) && (
            <div className="delivery-card">
              <h3>Três versões do currículo</h3>
              <p>No editor, abra cada versão, adapte à vaga e baixe seu PDF. Os estilos abaixo mudam apenas a apresentação.</p>
              <div
                className="style-buttons"
                role="group"
                aria-label="Estilo do currículo"
              >
                {[
                  ["ats", "ATS sem foto"],
                  ["visual", "Visual com foto opcional"],
                  ["vaga", "Direcionado à vaga"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={
                      resumeStyle === value
                        ? "primary-button"
                        : "secondary-button"
                    }
                    onClick={() => switchStyle(value as ResumeStyle)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button className="primary-button" onClick={downloadPdf}>
                Baixar esta versão
              </button>
            </div>
          )}

          {kit && (
            <div className="delivery-grid">
              <article className="delivery-card">
                <h3>Carta de apresentação</h3>
                <textarea
                  readOnly
                  value={coverLetter}
                  aria-label="Carta de apresentação gerada"
                />
                <button
                  className="secondary-button"
                  onClick={() => copyText(coverLetter, "Carta")}
                >
                  Copiar carta
                </button>
              </article>
              <article className="delivery-card">
                <h3>Mensagem para WhatsApp</h3>
                <textarea
                  readOnly
                  value={whatsappMessage}
                  aria-label="Mensagem para WhatsApp gerada"
                />
                <button
                  className="secondary-button"
                  onClick={() => copyText(whatsappMessage, "Mensagem")}
                >
                  Copiar mensagem
                </button>
              </article>
            </div>
          )}
          {active.some((p) =>
            ["interview", "vacancy", "journey"].includes(p),
          ) && (
            <div className="delivery-card">
              <h3>Simulado completo liberado</h3>
              <p>
                Treine com 20 perguntas por novo simulado e receba seu relatório. Use texto ou a voz do navegador quando disponível.
              </p>
              <a className="primary-button compact-button" href="/entrevista">
                Abrir simulador de entrevista
              </a>
            </div>
          )}
        </section>
      )}

      <section className="knowledge-section section" id="guias">
        <div className="section-heading">
          <span className="kicker">
            Central do Currículo — Guias 100% gratuitos
          </span>
          <h2>Informação gratuita para conquistar emprego melhor</h2>
          <p>
            Guias completos feitos para dúvidas reais de candidatos em todo o
            Brasil —<strong>sem promessas falsas e sem complicação</strong>.
            Aprenda como fazer currículo profissional passo a passo.
          </p>
        </div>
        <div className="knowledge-grid">
          <Link href="/guias/curriculo-para-primeiro-emprego">
            <span>Primeiro emprego</span>
            <h3>O que colocar quando falta experiência?</h3>
            <p>
              Aprenda a valorizar formação, projetos e habilidades verdadeiras.
              Modelo de currículo pronto.
            </p>
          </Link>
          <Link href="/guias/curriculo-compativel-com-gupy-ats">
            <span>ATS e plataformas</span>
            <h3>Currículo compatível com Gupy e ATS</h3>
            <p>
              Use estrutura simples e palavras-chave relevantes sem repetições
              artificiais. Passe pelos filtros automáticos.
            </p>
          </Link>
          <Link href="/guias/curriculo-com-foto-ou-sem-foto">
            <span>Boas práticas</span>
            <h3>Currículo com foto ou sem foto?</h3>
            <p>
              Entenda quando usar e qual é o padrão profissional de cada área.
              Evite erros comuns.
            </p>
          </Link>
        </div>
        <div className="knowledge-action">
          <Link className="primary-button" href="/guias">
            Ver todos os guias gratuitos → Descubra mais
          </Link>
        </div>
      </section>

      <Prices
        buy={startCheckout}
        start={() => startNew()}
        busy={checkoutLoading}
      />
      <section className="faq section" id="duvidas">
        <div className="section-heading">
          <span className="kicker">Dúvidas frequentes</span>
          <h2>Informação clara antes de começar</h2>
        </div>
        <details>
          <summary>Preciso criar uma conta?</summary>
          <p>
            O PDF grátis com marca e o Radar dispensam cadastro. Para iniciar ou retomar o simulado, comprar ou recuperar compras, entre com uma conta gratuita em Conta e nuvem.
          </p>
        </details>
        <details>
          <summary>Funciona em celular Android?</summary>
          <p>
            Sim. O formulário, a prévia e os botões foram pensados primeiro para
            telas de celular.
          </p>
        </details>
        <details>
          <summary>Como salvo em PDF?</summary>
          <p>
            O botão Baixar PDF gera o arquivo diretamente. O gratuito inclui
            marca-d’água.
          </p>
        </details>
        <details>
          <summary>Quando recebo minha compra?</summary>
          <p>
            Após a confirmação do pagamento, entre com a mesma conta usada na compra e abra <a href="#documentos" onClick={() => window.dispatchEvent(new Event("pd-login"))}>Meus documentos</a> → Minhas compras, inclusive em outro aparelho. Se a compra não aparecer, <a href="/contato">fale com o suporte</a> antes de pagar de novo.
          </p>
        </details>
        <details>
          <summary>Posso treinar uma entrevista?</summary>
          <p>
            Cada conta tem um simulado gratuito de três perguntas. Novas compras da Entrevista Completa ou Carreira Completa incluem um simulado de 20 perguntas. A Jornada inclui três. Você pode retomar o treino em andamento. Concluído o treino, outro usa uma nova sessão disponível. Compras anteriores mantêm os direitos originais.
          </p>
        </details>
        <details>
          <summary>O que é ATS?</summary>
          <p>
            O modelo ATS usa uma coluna e texto simples para facilitar a leitura
            por sistemas de seleção.
          </p>
        </details>
      </section>

    </main>
  );
}
