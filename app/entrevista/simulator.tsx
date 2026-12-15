"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { documentPDF } from "../files";
type PlanId = "pdf" | "versions" | "kit" | "interview" | "vacancy" | "journey";
type Mode =
  | "primeiro"
  | "atendimento"
  | "administrativo"
  | "vendas"
  | "operacional"
  | "lideranca";
type VoiceState = "idle" | "loading" | "speaking" | "fallback";
type RecognitionResult = { results: ArrayLike<{ 0: { transcript: string } }> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((event: RecognitionResult) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

const baseQuestions = [
  "Fale sobre você e sobre o momento profissional que está vivendo.",
  "Por que você se interessou por esta vaga?",
  "Qual experiência, projeto ou atividade mais prepara você para este trabalho?",
  "Conte uma situação em que precisou resolver um problema.",
  "Como você organiza prioridades quando há várias tarefas?",
  "Qual é um ponto forte seu? Dê um exemplo verdadeiro.",
  "Que habilidade você ainda está desenvolvendo e o que faz para melhorar?",
  "Conte uma situação em que precisou trabalhar em equipe.",
  "Como você atenderia uma pessoa insatisfeita?",
  "Por que a empresa deveria contratar você?",
  "Onde você pretende estar profissionalmente nos próximos anos?",
  "Que pergunta você faria ao recrutador antes de encerrar?",
];

const modeQuestions: Record<Mode, string[]> = {
  primeiro: [
    "Mesmo sem experiência formal, que atividade demonstra sua responsabilidade?",
    "O que você espera aprender no primeiro emprego?",
  ],
  atendimento: [
    "Como você agiria com um cliente irritado sem prometer o que não pode cumprir?",
    "Conte uma situação em que ouviu alguém com atenção e encontrou uma solução.",
  ],
  administrativo: [
    "Como você evita erros ao organizar documentos, prazos e informações?",
    "Que ferramentas de escritório você já utilizou de verdade?",
  ],
  vendas: [
    "Como você descobriria a necessidade do cliente antes de oferecer um produto?",
    "Como reage quando não alcança uma meta?",
  ],
  operacional: [
    "Como você mantém segurança, qualidade e pontualidade em uma rotina repetitiva?",
    "Conte como aprendeu um procedimento novo.",
  ],
  lideranca: [
    "Como você oferece uma orientação difícil a alguém da equipe?",
    "Conte uma decisão que tomou com informação incompleta.",
  ],
};

const labels: Record<Mode, string> = {
  primeiro: "Primeiro emprego / Jovem Aprendiz",
  atendimento: "Atendimento / Recepção / Caixa",
  administrativo: "Administrativo / RH",
  vendas: "Vendas / Comércio",
  operacional: "Motorista / Serviços / Operação",
  lideranca: "Liderança / Supervisão",
};

function normalize(text: string) {
  return text
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function evaluate(answer: string, vacancy: string) {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const normalized = normalize(answer);
  const vacancyWords = [
    ...new Set(normalize(vacancy).match(/[a-z]{5,}/g) || []),
  ].slice(0, 20);
  const matched = vacancyWords
    .filter((word) => normalized.includes(word))
    .slice(0, 5);
  const evidence =
    /\b(resultado|consegui|aumentei|reduzi|organizei|resolvi|atendi|entreguei|aprendi|melhorei|%|clientes?|dias?|meses?)\b/.test(
      normalized,
    );
  const structure =
    /\b(situacao|tarefa|acao|resultado|primeiro|depois|por isso)\b/.test(
      normalized,
    );
  const fillers = (
    normalized.match(/\b(tipo|ne|assim|entao|meio que)\b/g) || []
  ).length;
  let score = Math.min(45, words.length * 1.15);
  if (evidence) score += 24;
  if (structure) score += 15;
  score += Math.min(12, matched.length * 4);
  score -= Math.min(15, fillers * 4);
  score = Math.max(18, Math.min(96, Math.round(score)));
  const tips = [];
  if (words.length < 35)
    tips.push("Acrescente contexto, sua ação e o resultado.");
  if (!evidence) tips.push("Inclua um exemplo real ou resultado observável.");
  if (!structure) tips.push("Organize em situação, ação e resultado.");
  if (fillers)
    tips.push(
      `Reduza palavras de apoio como “tipo”, “né” e “assim” (${fillers} detectada${fillers > 1 ? "s" : ""}).`,
    );
  if (vacancy && !matched.length)
    tips.push("Conecte sua resposta a uma exigência verdadeira da vaga.");
  if (!tips.length)
    tips.push("Resposta clara: mantenha esse nível de objetividade.");
  return { score, words: words.length, matched, tips };
}

function browserMaleVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const portugueseVoices = voices.filter((voice) =>
    /^pt(-|_)/i.test(voice.lang),
  );
  const maleName =
    /(antonio|antônio|daniel|felipe|ricardo|paulo|male|masculino)/i;
  return (
    portugueseVoices.find((voice) => maleName.test(voice.name)) ||
    portugueseVoices.find((voice) => /pt-BR/i.test(voice.lang)) ||
    portugueseVoices[0] ||
    null
  );
}

const reasons: Record<string, string> = {
  card_required:
    "A Vercel exige verificação com cartão para liberar esta IA. A compra de perguntas não resolve esse bloqueio.",
  personal: "Retire e-mails, telefones e documentos da resposta fictícia.",
  gateway_401: "A credencial da IA não foi aceita.",
  gateway_403: "O provedor recusou o acesso ao modelo.",
  gateway_402: "O provedor não liberou o uso gratuito.",
  gateway_429: "O provedor atingiu o limite de uso.",
  limit: "Limite de revisões por hora atingido.",
  timeout: "A IA demorou demais para responder.",
  catalog: "Não foi possível confirmar o preço zero.",
  length: "A resposta da IA foi interrompida.",
  format: "A IA respondeu em formato inesperado.",
  origin: "A origem da prévia não foi reconhecida.",
  authentication: "A credencial do serviço está indisponível.",
};
function trialError(reason: string) {
  return (reasons[reason] || "IA indisponível.") + " (" + reason + ")";
}
export default function InterviewSimulator() {
  const [mode, setMode] = useState<Mode>("primeiro");
  const [role, setRole] = useState("");
  const [vacancy, setVacancy] = useState("");
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState<
    { question: string; answer: string; score: number; tips: string[] }[]
  >([]);
  const [recording, setRecording] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [notice, setNotice] = useState("");
  const [entitlement, setEntitlement] = useState<PlanId | null>(null);
  const [level, difficulty] = useState("Básico");
  const [tone, changeTone] = useState("Direto");
  const [kind, changeKind] = useState("RH");
  const [profile, profileSet] = useState("");
  const [demo, setDemo] = useState("");
  async function tryDemo() {
    setDemo("Analisando…");
    try {
      const r = await fetch("/api/coach/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Como você lidou com uma reclamação?",
          answer:
            "Ouvi o cliente, conferi o prazo do pedido e combinei uma nova entrega. Depois confirmei que ele recebeu o produto.",
          consent: true,
        }),
      });
      const data = await r.json();
      setDemo(
        r.ok
          ? "IA · " +
              data.feedback +
              " Exemplo · " +
              data.exemplo +
              " Pergunta · " +
              data.pergunta
          : trialError(data.reason || "http_" + r.status),
      );
    } catch {
      setDemo("Falha de conexão com o simulador.");
    }
  }
  const [trial, selectTrial] = useState(false);
  const [availability, setAvailability] = useState({
    preview: false,
    available: false,
    premiumAI: false,
    google: false,
  });
  useEffect(() => {
    fetch("/api/coach/trial")
      .then((r) => r.json())
      .then(setAvailability)
      .catch(() => {});
  }, []);
  const [ai, enable] = useState(false);
  const [busy, wait] = useState(false);
  const [follow, replace] = useState<Record<number, string>>({});
  const [checkoutLoading, setCheckoutLoading] = useState<PlanId | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const voiceRequestRef = useRef<AbortController | null>(null);
  const apiVoiceAvailableRef = useRef(true);

  useEffect(() => {
    fetch("/api/access", { cache: "no-store" })
      .then((r) => r.json())
      .then(({ plans }) =>
        setEntitlement(
          plans.find((p: string) =>
            ["interview", "vacancy", "journey"].includes(p),
          ) || null,
        ),
      )
      .catch(() => {});

    const cachedAudio = audioCacheRef.current;
    return () => {
      voiceRequestRef.current?.abort();
      recognitionRef.current?.stop();
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      cachedAudio.forEach((url) => URL.revokeObjectURL(url));
      cachedAudio.clear();
    };
  }, []);

  const premium =
    entitlement === "interview" ||
    entitlement === "vacancy" ||
    entitlement === "journey";
  const questionLimit = premium ? 12 : 3;
  const questions = useMemo(() => {
    const roleQuestion = role.trim()
      ? `O que faz de você uma boa escolha para trabalhar como ${role.trim()}?`
      : baseQuestions[9];
    const opening =
      kind === "Técnica"
        ? "Descreva como resolveria um problema prático em " +
          (role || "sua área") +
          "."
        : baseQuestions[0];
    const prompt =
      tone === "Acolhedor"
        ? "Fique à vontade. "
        : tone === "Exigente"
          ? "Responda com precisão. "
          : "";
    const depth =
      level === "Avançado"
        ? " Compare alternativas e explique os riscos."
        : level === "Intermediário"
          ? " Dê um exemplo concreto."
          : "";
    return [
      opening,
      profile
        ? "Qual exemplo do seu currículo demonstra sua preparação para o cargo?"
        : baseQuestions[1],
      roleQuestion,
      ...modeQuestions[mode],
      ...baseQuestions.slice(3),
    ]
      .slice(0, 12)
      .map((q, i) => prompt + (follow[i] || q) + depth);
  }, [mode, role, level, tone, kind, follow, profile]);
  const complete =
    started && (index >= questionLimit || index >= questions.length);
  const average = answers.length
    ? Math.round(
        answers.reduce((sum, item) => sum + item.score, 0) / answers.length,
      )
    : 0;

  function stopSpeaking() {
    voiceRequestRef.current?.abort();
    voiceRequestRef.current = null;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceState("idle");
  }

  function speakWithBrowser(text: string) {
    if (!("speechSynthesis" in window)) {
      setVoiceState("idle");
      setNotice(
        "Não foi possível reproduzir a pergunta. Leia o texto exibido na tela.",
      );
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const preferredVoice = browserMaleVoice();
    utterance.lang = "pt-BR";
    utterance.rate = 0.93;
    utterance.pitch = 0.82;
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.onstart = () => setVoiceState("fallback");
    utterance.onend = () => setVoiceState("idle");
    utterance.onerror = () => setVoiceState("idle");
    window.speechSynthesis.speak(utterance);
  }

  async function playAudio(url: string) {
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.pause();
    audio.src = url;
    audio.currentTime = 0;
    audio.onplay = () => setVoiceState("speaking");
    audio.onended = () => setVoiceState("idle");
    audio.onerror = () => {
      setVoiceState("idle");
      setNotice(
        "A voz principal falhou. Use o botão Ouvir para tentar novamente.",
      );
    };
    await audio.play();
  }

  async function speak(text: string) {
    stopSpeaking();
    setNotice("");

    const cachedUrl = audioCacheRef.current.get(text);
    if (cachedUrl) {
      try {
        await playAudio(cachedUrl);
        return;
      } catch {
        audioCacheRef.current.delete(text);
        URL.revokeObjectURL(cachedUrl);
      }
    }

    if (!ai || !premium || !apiVoiceAvailableRef.current) {
      speakWithBrowser(text);
      return;
    }

    const controller = new AbortController();
    voiceRequestRef.current = controller;
    setVoiceState("loading");

    try {
      const response = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status === 503) apiVoiceAvailableRef.current = false;
        throw new Error("Voz principal indisponível");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      audioCacheRef.current.set(text, url);
      await playAudio(url);
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      speakWithBrowser(text);
    } finally {
      if (voiceRequestRef.current === controller)
        voiceRequestRef.current = null;
    }
  }

  function startInterview() {
    replace({});
    setAnswers([]);
    setIndex(0);
    setStarted(true);
    setAnswer("");
    setNotice("");
    document
      .querySelector("#simulador")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    void speak(questions[0]);
  }

  function startVoice() {
    stopSpeaking();
    const speechWindow = window as typeof window & {
      SpeechRecognition?: new () => Recognition;
      webkitSpeechRecognition?: new () => Recognition;
    };
    const Constructor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Constructor) {
      setNotice(
        "Seu navegador não liberou a transcrição. Digite a resposta ou abra no Chrome do Android.",
      );
      return;
    }
    const recognition = new Constructor();
    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ");
      setAnswer((current) => `${current} ${text}`.trim());
    };
    recognition.onend = () => setRecording(false);
    recognition.onerror = () => {
      setRecording(false);
      setNotice(
        "Não consegui acessar o microfone. Autorize o Chrome ou use a resposta digitada.",
      );
    };
    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
    setNotice("");
  }

  function stopVoice() {
    recognitionRef.current?.stop();
    setRecording(false);
  }

  async function submitAnswer() {
    if (busy) return;
    if (answer.trim().split(/\s+/).length < 4) {
      setNotice("Conte um pouco mais para que a avaliação seja útil.");
      return;
    }
    stopVoice();
    stopSpeaking();
    const result = evaluate(answer, [vacancy, profile].join(" ").trim());
    let nextQ = questions[index + 1];
    const n = index + 1;
    if (n === 2 || n === 6) {
      nextQ =
        result.score < 60
          ? "Que ação foi sua e que resultado você observou?"
          : "Qual decisão você mudaria se repetisse essa experiência?";
    }
    if ((trial && mode !== "primeiro") || (ai && premium)) {
      wait(true);
      try {
        const response = await fetch(
          trial ? "/api/coach/trial" : "/api/coach",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              trial
                ? {
                    consent: true,
                    question: questions[index].slice(0, 1000),
                    answer: answer.slice(0, 1800),
                  }
                : {
                    consent: true,
                    question: questions[index],
                    answer: answer.slice(0, 1800),
                    vacancy: vacancy.slice(0, 1200),
                    profile: profile.slice(0, 1000),
                    level,
                    kind,
                    tone,
                  },
            ),
          },
        );
        const coach = await response.json();
        if (!response.ok)
          throw new Error(
            trial
              ? trialError(coach.reason || "http_" + response.status)
              : "IA indisponível.",
          );
        result.tips.push(
          "IA · " + coach.feedback,
          "Sugestão para revisar · " + coach.exemplo,
        );
        if (n % 2 === 0) nextQ = coach.pergunta;
      } catch (e) {
        result.tips.push(
          (e instanceof Error && e.message.endsWith(")")
            ? e.message
            : "IA indisponível.") + " Revisão local aplicada.",
        );
      } finally {
        wait(false);
      }
    } else
      result.tips.push(
        "Modelo para completar com fatos reais · Em [situação], eu [ação]. Com isso, [resultado].",
      );
    const all = [
      ...answers,
      {
        question: questions[index],
        answer: answer.trim(),
        score: result.score,
        tips: result.tips,
      },
    ];
    setAnswers(all);
    setAnswer("");
    setNotice("");
    setIndex(n);
    if (n < questionLimit) {
      replace((prev) => ({ ...prev, [n]: nextQ }));
      void speak(nextQ);
    } else {
      try {
        const past = JSON.parse(localStorage.getItem("pd-history") || "[]");
        const score = Math.round(
          all.reduce((sum, a) => sum + a.score, 0) / all.length,
        );
        localStorage.setItem(
          "pd-history",
          JSON.stringify(
            [
              {
                role: role || kind,
                date: new Date().toLocaleDateString("pt-BR"),
                score,
              },
              ...past,
            ].slice(0, 100),
          ),
        );
      } catch {
        setNotice("O histórico não pôde ser salvo.");
      }
    }
  }

  async function checkout(plan: PlanId) {
    setCheckoutLoading(plan);
    setNotice("");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const result = (await response.json()) as {
        checkoutUrl?: string;
        error?: string;
      };
      if (!response.ok || !result.checkoutUrl)
        throw new Error(result.error || "Pagamento indisponível.");
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Não foi possível abrir o pagamento.",
      );
      setCheckoutLoading(null);
    }
  }

  const voiceButtonLabel =
    voiceState === "loading"
      ? "Preparando voz…"
      : voiceState === "speaking" || voiceState === "fallback"
        ? "■ Parar voz"
        : "🔊 Ouvir";

  return (
    <main className="interview-site">
      <nav className="topbar" aria-label="Navegação principal">
        <Link className="brand" href="/">
          <span className="brand-mark">▤</span>ProntoDoc
        </Link>
        <div className="nav-links">
          <Link href="/">Criar currículo</Link>
          <Link href="/guias">Guias gratuitos</Link>
          <a href="#planos">Planos</a>
        </div>
        <Link className="outline-button compact-button" href="/">
          Meu currículo
        </Link>
      </nav>

      <section className="interview-hero">
        <div>
          <span className="eyebrow">🎙️ Entrevista ProntoDoc</span>
          <h1>Treine em voz alta antes de falar com o recrutador</h1>
          <p>
            A Voz ProntoDoc conduz a entrevista, ouve sua resposta e mostra como
            deixá-la mais clara — adaptada ao cargo e à vaga, sem inventar
            experiências.
          </p>
          <div className="trust-row">
            <span>✓ Voz do navegador</span>
            <span>✓ Funciona no Android</span>
            <span>✓ Sua resposta de áudio não é enviada</span>
          </div>
        </div>
        {!started && (
          <button
            className="voice-orb voice-orb-button"
            onClick={startInterview}
            aria-label="Começar teste gratuito com três perguntas"
          >
            <span className="voice-orb-icon" aria-hidden="true">
              🎤
            </span>
            <strong>Começar teste grátis</strong>
            <small>3 perguntas • cerca de 2 minutos</small>
            <i aria-hidden="true" />
            <i aria-hidden="true" />
            <i aria-hidden="true" />
          </button>
        )}
      </section>

      <section className="interview-workspace" id="simulador">
        {!started ? (
          <div className="interview-setup">
            <span className="kicker">Personalização opcional</span>
            <h2>Comece agora ou adapte o treino à sua vaga</h2>
            <p className="setup-intro">
              Você não precisa preencher nada para experimentar. Toque no botão
              azul e a Voz ProntoDoc fará imediatamente a primeira pergunta.
            </p>
            {availability.preview && (
              <div className="pd-stack" style={{ marginBottom: 18 }}>
                <strong>
                  Teste de IA gratuita ·{" "}
                  {availability.google ? "Google Gemini" : "NVIDIA Nemotron"}
                </strong>
                {availability.available && mode === "primeiro" ? (
                  <>
                    <p>
                      Primeiro emprego e Jovem Aprendiz usam a avaliação local.
                      O teste com IA é exclusivo para adultos e exemplos
                      fictícios.
                    </p>
                    <button
                      className="secondary-button"
                      onClick={() => setMode("atendimento")}
                    >
                      Mudar para atendimento e testar IA
                    </button>
                  </>
                ) : availability.available ? (
                  <label>
                    <input
                      type="checkbox"
                      style={{ width: 20, height: 20, verticalAlign: "middle" }}
                      checked={trial}
                      onChange={(e) => selectTrial(e.target.checked)}
                    />{" "}
                    Ativar revisão por IA nesta entrevista. Confirmo que tenho
                    18 anos ou mais e usarei somente dados fictícios. Autorizo o
                    envio de cada pergunta e resposta em texto à Vercel e ao
                    provedor do modelo. O provedor pode guardar esses textos
                    para melhorar a IA. Use apenas exemplos fictícios, sem dados
                    pessoais.
                  </label>
                ) : (
                  <p>
                    IA gratuita indisponível. Você pode treinar com a avaliação
                    local.
                  </p>
                )}
                {availability.available && trial && mode !== "primeiro" && (
                  <>
                    <button
                      disabled={demo === "Analisando…"}
                      className="secondary-button"
                      onClick={tryDemo}
                    >
                      Testar IA com resposta fictícia
                    </button>
                    <p role="status">{demo}</p>
                  </>
                )}
                <small>
                  Veja a revisão no relatório final. Se o serviço falhar, o
                  treino continua sem usar IA paga.
                </small>
              </div>
            )}
            <button
              className="primary-button instant-start-button"
              onClick={startInterview}
            >
              🎤 Começar entrevista agora
              <small>3 perguntas grátis • aproximadamente 2 minutos</small>
            </button>
            <details className="customize-interview">
              <summary>Quero personalizar para um cargo ou vaga</summary>
              <div className="customize-fields">
                <label>
                  Entrevistador
                  <select
                    value={kind}
                    onChange={(e) => changeKind(e.target.value)}
                  >
                    <option>RH</option>
                    <option>Técnica</option>
                  </select>
                </label>
                <label>
                  Dificuldade
                  <select
                    value={level}
                    onChange={(e) => difficulty(e.target.value)}
                  >
                    <option>Básico</option>
                    <option>Intermediário</option>
                    <option>Avançado</option>
                  </select>
                </label>
                <label>
                  Tom
                  <select
                    value={tone}
                    onChange={(e) => changeTone(e.target.value)}
                  >
                    <option>Direto</option>
                    <option>Acolhedor</option>
                    <option>Exigente</option>
                  </select>
                </label>
                <button
                  className="secondary-button"
                  onClick={() => {
                    const cv = JSON.parse(
                      localStorage.getItem("prontodoc-resume") || "{}",
                    );
                    if (!cv.role) {
                      setNotice("Informe o cargo no currículo primeiro.");
                      return;
                    }
                    setRole(cv.role);
                    profileSet(
                      [cv.experience, cv.skills].join(" ").slice(0, 1000),
                    );
                  }}
                >
                  Usar cargo e experiência do currículo
                </button>
                {profile && (
                  <label>
                    Experiência para o treino
                    <textarea
                      value={profile}
                      onChange={(e) => profileSet(e.target.value)}
                    />
                  </label>
                )}
                {premium && availability.premiumAI && (
                  <label>
                    <input
                      type="checkbox"
                      checked={ai}
                      onChange={(e) => enable(e.target.checked)}
                    />{" "}
                    Aceito enviar perguntas, respostas, vaga e experiência à
                    OpenAI para revisão e leitura das perguntas em voz alta.
                    Evite dados pessoais.
                  </label>
                )}
                <label>
                  Área da vaga
                  <select
                    value={mode}
                    onChange={(event) => {
                      selectTrial(false);
                      setMode(event.target.value as Mode);
                    }}
                  >
                    {Object.entries(labels).map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Cargo desejado
                  <input
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    placeholder="Ex.: Auxiliar administrativo"
                  />
                </label>
                <label>
                  Descrição da vaga{" "}
                  <small>(opcional, mas melhora a preparação)</small>
                  <textarea
                    value={vacancy}
                    onChange={(event) => setVacancy(event.target.value)}
                    placeholder="Cole aqui o anúncio da vaga…"
                  />
                </label>
                <button className="secondary-button" onClick={startInterview}>
                  Começar treino personalizado →
                </button>
              </div>
            </details>
            <p className="privacy-note">
              A leitura usa a voz disponível no navegador ou voz sintética com
              IA quando ativada. Sua resposta falada é transformada em texto
              pelo navegador e não é enviada ao serviço que produz a voz do
              entrevistador.
            </p>
          </div>
        ) : complete ? (
          <div className="interview-report">
            <span className="kicker">Seu diagnóstico</span>
            <h2>
              {premium
                ? "Relatório completo da entrevista"
                : "Primeiro treino concluído"}
            </h2>
            <button
              className="secondary-button"
              onClick={() =>
                documentPDF(
                  "Relatório de entrevista",
                  (role || kind) + " | " + average + "/100",
                  answers.map((a, i) => [
                    "Pergunta " + (i + 1) + " - " + a.score + "/100",
                    [a.question, a.answer, ...a.tips].join("\n"),
                  ]),
                )
              }
            >
              Baixar relatório em PDF
            </button>
            <Link href="/#documentos"> Ver evolução</Link>
            <div className="report-score">
              <strong>{average}</strong>
              <span>/100</span>
              <p>Índice de preparação</p>
            </div>
            <div className="report-grid">
              <article>
                <b>Clareza</b>
                <span>
                  {average >= 72 ? "Boa base" : "Precisa de exemplos"}
                </span>
                <p>Respostas objetivas, organizadas e fáceis de acompanhar.</p>
              </article>
              <article>
                <b>Confiança</b>
                <span>
                  {average >= 65 ? "Em evolução" : "Treine em voz alta"}
                </span>
                <p>Use pausas e comece pela ideia principal.</p>
              </article>
              <article>
                <b>Aderência à vaga</b>
                <span>{vacancy ? "Analisada" : "Sem anúncio informado"}</span>
                <p>
                  Relacione requisitos apenas a experiências que você realmente
                  possui.
                </p>
              </article>
            </div>
            <div className="answer-review">
              {answers.map((item, answerIndex) => (
                <details
                  key={`${item.question}-${answerIndex}`}
                  open={answerIndex === 0}
                >
                  <summary>
                    {answerIndex + 1}. {item.question}{" "}
                    <span>{item.score}/100</span>
                  </summary>
                  <p>
                    <b>Sua resposta:</b> {item.answer}
                  </p>
                  <ul>
                    {item.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
            {!premium && (
              <div className="unlock-card">
                <span>Você experimentou 3 perguntas</span>
                <h3>Continue até 12 perguntas e receba o relatório completo</h3>
                <p>
                  Inclui análise das respostas, hábitos de linguagem, aderência
                  à vaga e plano de estudo.
                </p>
                <button
                  className="primary-button"
                  onClick={() => checkout("interview")}
                  disabled={checkoutLoading !== null}
                >
                  {checkoutLoading
                    ? "Abrindo Mercado Pago…"
                    : "Liberar por R$ 9,90"}
                </button>
              </div>
            )}
            <button className="secondary-button" onClick={startInterview}>
              Treinar novamente
            </button>
          </div>
        ) : (
          <div className="interview-session">
            <div className="session-top">
              <span>
                Pergunta {index + 1} de {questionLimit}
              </span>
              <div className="progress-track">
                <span
                  style={{ width: `${((index + 1) / questionLimit) * 100}%` }}
                />
              </div>
            </div>
            <div className="interviewer-card">
              <span className="interviewer-avatar">P</span>
              <div>
                <small>ENTREVISTADOR PRONTODOC</small>
                <p
                  aria-live="polite"
                  style={{
                    color: "#426087",
                    fontSize: "12px",
                    fontWeight: 700,
                    lineHeight: 1.4,
                    margin: "6px 0 0",
                  }}
                >
                  {voiceState === "fallback"
                    ? "Voz masculina de reserva do aparelho"
                    : voiceState === "loading"
                      ? "Preparando a Voz ProntoDoc…"
                      : "Voz ProntoDoc • masculina • gerada por IA"}
                </p>
                <h2>{questions[index]}</h2>
              </div>
              <button
                className="listen-button"
                onClick={() =>
                  voiceState === "idle"
                    ? void speak(questions[index])
                    : stopSpeaking()
                }
                aria-label={
                  voiceState === "idle"
                    ? "Ouvir pergunta novamente"
                    : "Parar reprodução da pergunta"
                }
                disabled={voiceState === "loading"}
              >
                {voiceButtonLabel}
              </button>
            </div>
            <label className="answer-field">
              Sua resposta
              <textarea
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Toque no microfone e responda, ou digite aqui…"
              />
            </label>
            <div className="interview-actions">
              <button
                className={recording ? "danger-button" : "voice-button"}
                onClick={recording ? stopVoice : startVoice}
              >
                {recording ? "■ Parar" : "🎤 Responder por voz"}
              </button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={submitAnswer}
              >
                {busy ? "Analisando…" : "Avaliar resposta →"}
              </button>
            </div>
            {notice && (
              <p className="site-notice" role="status">
                {notice}
              </p>
            )}
            <p className="privacy-note">
              {recording
                ? "Ouvindo… fale naturalmente e toque em Parar quando terminar."
                : "Você também pode digitar. Não buscamos sotaque perfeito; avaliamos clareza e exemplos."}
            </p>
          </div>
        )}
        {notice && !started && (
          <p className="site-notice" role="status">
            {notice}
          </p>
        )}
      </section>

      <section className="journey-section section">
        <div className="section-heading">
          <span className="kicker">Um produto brasileiro de ponta a ponta</span>
          <h2>Do anúncio da vaga à entrevista</h2>
          <p>
            O diferencial não é só gerar texto: é treinar a pessoa para explicar
            sua história com verdade.
          </p>
        </div>
        <div className="step-grid">
          <article className="step-card">
            <span>1</span>
            <h3>Leitura da vaga</h3>
            <p>
              Identifica os temas que merecem preparação, sem inserir
              habilidades inexistentes.
            </p>
          </article>
          <article className="step-card">
            <span>2</span>
            <h3>Currículo alinhado</h3>
            <p>Conecta o que você já fez às exigências reais do anúncio.</p>
          </article>
          <article className="step-card">
            <span>3</span>
            <h3>Ensaio falado</h3>
            <p>Treina respostas no celular e entrega correções acionáveis.</p>
          </article>
        </div>
      </section>

      <section className="interview-pricing section" id="planos">
        <div className="section-heading">
          <span className="kicker">Pagamento único</span>
          <h2>Escolha o nível de preparação</h2>
          <p>Sem assinatura e sem cobrança escondida.</p>
        </div>
        <div className="interview-price-grid">
          {[
            {
              id: "",
              name: "Treino grátis",
              price: "R$ 0",
              text: "3 perguntas e diagnóstico básico",
              button: "Começar agora",
            },
            {
              id: "interview",
              name: "Entrevista completa",
              price: "R$ 9,90",
              text: "Até 12 perguntas e relatório detalhado",
              button: "Liberar entrevista",
            },
            {
              id: "vacancy",
              name: "Carreira Completa",
              price: "R$ 19,90",
              text: "Currículo, carta, mensagens, entrevista e relatório",
              button: "Preparar para a vaga",
            },
            {
              id: "journey",
              name: "Jornada de contratação",
              price: "R$ 29,90",
              text: "3 entrevistas + currículo + carta + WhatsApp",
              button: "Comprar jornada",
            },
          ].map((plan, planIndex) => (
            <article
              className={`price-card ${planIndex === 2 ? "featured" : ""}`}
              key={plan.name}
            >
              {planIndex === 2 && (
                <span className="popular">Mais completo</span>
              )}
              <h3>{plan.name}</h3>
              <strong>{plan.price}</strong>
              <p>{plan.text}</p>
              <button
                className={plan.id ? "primary-button" : "secondary-button"}
                onClick={() =>
                  plan.id ? checkout(plan.id as PlanId) : startInterview()
                }
                disabled={checkoutLoading !== null}
              >
                {checkoutLoading === plan.id
                  ? "Abrindo Mercado Pago…"
                  : plan.button}
              </button>
            </article>
          ))}
        </div>
        <div className="payment-help">
          <strong>Pagamento realizado?</strong>
          <p>
            Volte pelo navegador da compra após pagar. Para compras antigas ou
            pendentes, fale com o suporte.
          </p>
          <a
            className="secondary-button"
            href="mailto:angeloantunesdarocha@gmail.com?subject=Comprovante%20Entrevista%20ProntoDoc&body=Ol%C3%A1%2C%20segue%20meu%20comprovante.%0A%0APlano%20comprado%3A%0AE-mail%20usado%20no%20Mercado%20Pago%3A%0AN%C3%BAmero%20da%20opera%C3%A7%C3%A3o%3A"
          >
            Enviar comprovante por e-mail
          </a>
        </div>
      </section>

      <section className="faq section">
        <div className="section-heading">
          <span className="kicker">Uso responsável</span>
          <h2>O que o simulador faz — e o que não faz</h2>
        </div>
        <details>
          <summary>A Voz ProntoDoc é uma pessoa real?</summary>
          <p>
            Não. É uma voz masculina sintética, gerada por inteligência
            artificial e identificada dessa forma durante a entrevista.
          </p>
        </details>
        <details>
          <summary>O ProntoDoc inventa uma resposta por mim?</summary>
          <p>
            Não. Ele ajuda a organizar experiências verdadeiras e sinaliza
            quando faltam exemplos. Nunca recomendamos inventar empregos, cursos
            ou resultados.
          </p>
        </details>
        <details>
          <summary>Meu áudio é armazenado?</summary>
          <p>
            Não pelo ProntoDoc. O navegador transforma sua fala em texto e a
            análise é local, salvo se você optar pela revisão com IA. Somente o
            texto da pergunta é enviado ao serviço de voz do entrevistador.
          </p>
        </details>
        <details>
          <summary>Funciona sem microfone?</summary>
          <p>
            Sim. Todas as respostas podem ser digitadas; a avaliação e o
            relatório funcionam da mesma maneira.
          </p>
        </details>
      </section>
      {!started && (
        <button className="mobile-start-bar" onClick={startInterview}>
          <span aria-hidden="true">🎤</span>
          <strong>Começar entrevista grátis</strong>
          <small>3 perguntas • 2 min</small>
        </button>
      )}
      <footer>
        <Link className="brand" href="/">
          <span className="brand-mark">▤</span>ProntoDoc
        </Link>
        <p>Currículo e entrevista para oportunidades reais.</p>
        <span>© 2026 ProntoDoc</span>
      </footer>
    </main>
  );
}
