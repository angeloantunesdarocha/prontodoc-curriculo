"use client";
import { SITE_EMAIL } from "../site";
import { accountFetch } from "../account";

import Link from "next/link";
import { practiceQuestions, type Practice } from "../../lib/practice";
import { radarTopic } from "../../lib/vacancy";
import { useEffect, useMemo, useRef, useState } from "react";
import { interviewReportPDF } from "../files";
import { combineSpeechResults } from "../../lib/speech";
import { assessInterviewAnswer, summary, type Review } from "../../lib/interview";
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
  const [answers, setAnswers] = useState<Review[]>([]);
  const [hint, setHint] = useState("");
  const report = answers.length ? summary(answers,vacancy) : null;
  const [recording, setRecording] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [notice, setNotice] = useState("");
  const [checked, setChecked] = useState(false);
  const claiming = useRef(false);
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
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setCheckoutLoading(null); };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const recognitionRef = useRef<Recognition | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const voiceRequestRef = useRef<AbortController | null>(null);
  const apiVoiceAvailableRef = useRef(true);

  useEffect(() => {
    accountFetch("/api/access", { cache: "no-store" })
      .then((r) => r.json())
      .then(({ plans }) =>
        setEntitlement(
          plans.find((p: string) =>
            ["interview", "vacancy", "journey"].includes(p),
          ) || null,
        ),
      )
      .catch(() => {})
      .finally(()=>setChecked(true));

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
  const [topics, setTopics] = useState<{label:string;found:boolean}[]>([]);
  const [practice,setPractice]=useState<Practice|null>(null);
  const radar=useMemo(()=>practiceQuestions(topics).slice(0,topics.length),[topics]);
  async function practiceStep(data:object):Promise<Practice|null>{
    try {
      const response=await accountFetch(premium?"/api/paid-practice":"/api/practice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),signal:AbortSignal.timeout(13000)});
      if(response.ok) return await response.json();
      if(response.status===401) setNotice("Entre gratuitamente na sua conta e volte a esta aba para começar ou continuar.");
      else if(response.status===410) setNotice(premium?"Você concluiu todos os simulados deste plano.":"Você já concluiu o simulado gratuito desta conta. Consulte os planos para treinar novamente.");
      else if(response.status===409) setNotice("Progresso alterado ou conta diferente. Recarregue para continuar com a conta correta.");
      else throw Error();
    }catch{setNotice("Não foi possível confirmar seu progresso agora. Recarregue para retomar sem perder a tentativa.");}
    return null;
  }
  useEffect(() => {
    const hash = location.hash;
    if (!hash.startsWith("#radar=") || hash.length > 2000) return;
    try {
      const topics = JSON.parse(decodeURIComponent(hash.slice(7)));
      if (!Array.isArray(topics) || topics.length > 3) return;
      const safe = topics.filter(t => radarTopic(t?.label) && typeof t.found === "boolean");
      queueMicrotask(() => setTopics(safe));
    } catch { /* Invalid fragment: retain standard interview. */ }
  }, []);
  const questionLimit = premium ? (practice?.questions.length ?? 20) : 3;
  const questions = useMemo(() => {
    if (practice) return practice.questions;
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
      ...radar,
      opening,
      profile
        ? "Qual exemplo do seu currículo demonstra sua preparação para o cargo?"
        : baseQuestions[1],
      roleQuestion,
      ...modeQuestions[mode],
      ...baseQuestions.slice(3, 8),
      "Como você reage quando recebe um feedback com o qual não concorda?",
      "Descreva uma ocasião em que reconheceu um erro e corrigiu o impacto.",
      "Como aprenderia uma ferramenta desconhecida na primeira semana?",
      "Que indicador usaria para saber se está fazendo um bom trabalho?",
      "Se faltassem instruções para uma tarefa urgente, como você começaria?",
      "Como protegeria informações confidenciais durante a rotina?",
      "Dê um exemplo de como explicaria um assunto complexo a quem está começando.",
      "Que melhoria proporia para um processo que costuma gerar retrabalho?",
      "Como faria a passagem de uma tarefa em andamento para outra pessoa?",
      ...baseQuestions.slice(10),
    ]
      .filter((q, i, all) => all.indexOf(q) === i)
      .slice(0, 19)
      .concat(baseQuestions[11])
      .map((q, i) => prompt + (follow[i] || q) + depth);
  }, [mode, role, level, tone, kind, follow, profile, radar, practice]);
  const complete =
    started && (index >= questionLimit || index >= questions.length);
  const average = practice?.scores.length ? Math.round(practice.scores.reduce((a,b)=>a+b,0)/practice.scores.length) : answers.length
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
    audioRef.current?.pause();
    const audio = new Audio();
    audioRef.current = audio;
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
      const response = await accountFetch("/api/voice", {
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

  async function startInterview() {
    if (!checked) return setNotice("Verificando seu plano. Tente novamente em instantes.");
    let saved:Practice|null=null;
    {
      if (claiming.current || (started && !premium)) return;
      claiming.current=true;
      saved=await practiceStep(premium?{action:"start",questions}:{action:"start",topics});
      claiming.current=false;
      if(!saved){document.querySelector(".site-notice")?.scrollIntoView();return;}
      if(saved.legacy)saved=null;
      setPractice(saved);
    }
    replace({});
    setAnswers([]); setHint("");
    setIndex(saved?.scores.length??0);
    setStarted(true);
    setAnswer("");
    setNotice("");
    document
      .querySelector("#simulador")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    void speak(saved?saved.questions[saved.scores.length]:questions[0]);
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
    const beforeRecording = hint ? "" : answer;
    recognition.onresult = (event) => {
      if(recognitionRef.current === recognition) { const next=combineSpeechResults(beforeRecording, event.results); if(next.trim()){setHint("");setAnswer(next)} }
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
    stopVoice();
    stopSpeaking();
    recognitionRef.current = null;
    const result = assessInterviewAnswer(questions[index], answer, vacancy);
    if (result.retry) {
      setHint(result.retry);
      if(result.needsClarification) void speak(result.retry);
      return;
    }
    setHint("");
    let nextQ = questions[index + 1];
    const n = index + 1;
    if (practice || !premium) {
      if (!practice || claiming.current) return;
      claiming.current=true;
      wait(true);
      const updated=await practiceStep({action:"answer",id:practice.id,index,score:result.score});
      claiming.current=false;
      wait(false);
      if(!updated)return;
      setPractice(updated);
    }
    if (!practice && premium && n >= radar.length && (n === 2 || n === 6))
      nextQ = "Conte uma situação de estudo ou trabalho. Que ação foi sua e que resultado você observou?";
    if ((trial && mode !== "primeiro") || (ai && premium)) {
      wait(true);
      try {
        const response = await accountFetch(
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
        if (!practice && premium && n % 2 === 0) nextQ = coach.pergunta;
      } catch (e) {
        result.tips.push(
          (e instanceof Error && e.message.endsWith(")")
            ? e.message
            : "IA indisponível.") + " Revisão local aplicada.",
        );
      } finally {
        wait(false);
      }
    }
    const all = [
      ...answers,
      {
        question: questions[index],
        answer, ...result,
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
        const score = practice ? Math.round((practice.scores.reduce((a,b)=>a+b,0)+result.score)/questionLimit) : Math.round(all.reduce((sum, a) => sum + a.score, 0) / all.length);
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
      const response = await accountFetch("/api/checkout", {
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
            O navegador lê as perguntas em voz alta. A avaliação local mostra como
            deixá-la mais clara — adaptada ao cargo e à vaga, sem inventar
            experiências.
          </p>
          <div className="trust-row">
            <span>✓ Voz do navegador</span>
            <span>✓ Funciona no Android</span>
            <span>✓ Sua resposta de áudio não é enviada</span>
          </div>
        </div>
        {!started && !premium && (
          <button
            className="voice-orb voice-orb-button"
            onClick={startInterview}
            aria-label="Começar teste gratuito com três perguntas"
          >
            <span className="voice-orb-icon" aria-hidden="true">
              🎤
            </span>
            <strong>Começar teste grátis</strong>
            <small>Um treino de 3 perguntas por conta. Você pode retomar.</small>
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
            {radar.length > 0 && <p>Treino do Radar · {radar.length} perguntas adaptadas. <button type="button" onClick={()=>setTopics([])}>Usar treino padrão</button></p>}
            <h2>Comece agora ou adapte o treino à sua vaga</h2>
            <p className="setup-intro">
              Você não precisa preencher nada para experimentar. Toque no botão
              azul para iniciar ou retomar após entrar na conta.
            </p>
            {availability.preview && availability.available && (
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
            {premium && <p>Salvamos as 20 perguntas e as notas para retomar. Não informe dados pessoais no cargo. As respostas e a revisão detalhada ficam nesta aba. Compras anteriores mantêm os direitos originais.</p>}
            {!premium && <p>Entre para começar ou retomar o único treino grátis de três perguntas. Salvamos os temas, notas e progresso na conta. A revisão das respostas fica nesta aba. <a href="/?conta=1#documentos" target="_blank" rel="noopener">Entrar gratuitamente ↗</a>. Volte aqui após entrar.</p>}
            <button
              className="primary-button instant-start-button"
              onClick={startInterview}
            >
              🎤 Começar ou continuar entrevista
              <small>{premium?"20 perguntas por simulado. Retome o treino em andamento.":"Um simulado por conta. Continue da última resposta confirmada."}</small>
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
              {availability.premiumAI?"Voz do navegador ou IA premium mediante consentimento.":"Voz do navegador e avaliação local. Voz e revisão por IA premium indisponíveis."} Sua resposta falada é transformada em texto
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
            {premium && <button
              className="secondary-button"
              onClick={() => interviewReportPDF(average, role || kind, answers, vacancy)}
            >
              Baixar relatório em PDF
            </button>}
            {practice && answers.length<questionLimit && <p>A média inclui todas as notas. Detalhes disponíveis apenas para respostas desta aba.</p>}
            <Link href="/#documentos"> Ver evolução</Link>
            <div className="report-score">
              <strong>{average}</strong>
              <span>/100</span>
              <p>Índice de preparação</p>
            </div>
            <p>Estimativa pelo texto. Cada nota soma três critérios. A média usa somente respostas avaliadas. Confira os indícios e ajuste o texto se necessário.</p>
            <div className="report-grid">
              {report?.metrics.map(([label,value,detail])=><article key={label}><b>{label}</b><span>{value===null?"Sem anúncio":value+"/"+answers.length}</span>{value!==null&&<progress value={value} max={answers.length} style={{maxWidth:"100%"}}/>}<p>{detail}</p></article>)}
            </div>
            {report?.matches.length ? <p>Termos em comum com a vaga · {report.matches.join(", ")}</p>:null}
            <h3>Seu plano de sete dias · {report?.level}</h3><ol>{report?.plan.map(step=><li key={step}>{step}</li>)}</ol>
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
                    <b>Transcrição original</b> <span style={{whiteSpace:"pre-wrap"}}>{item.answer}</span>
                  </p>
                  <p><b>O que o recrutador procura</b> {item.recruiter}</p><p><b>Texto revisado</b> {item.revised}</p>
                  {item.criteria.map(c=><p key={c.label}><b>{c.label} · {c.points}/{c.max}</b> {c.reason}</p>)}
                  <p><b>Para completar ou confirmar</b> {item.completion}</p><p><b>Próximo treino</b> {item.practice}</p>
                  <p><b>{item.useStructure?"Base para completar":"Sugestão de resposta"}</b> {item.suggestion}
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
                <h3>Inicie um simulado de 20 perguntas e receba o relatório completo</h3>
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
            {premium && (practice?.remaining===0?<p>Todos os simulados deste plano foram concluídos.</p>:<button className="secondary-button" onClick={()=>{setPractice(null);replace({});setStarted(false);setIndex(0);setAnswers([])}}>
              {practice?"Preparar próximo simulado · "+practice.remaining+" restante(s)":"Treinar novamente"}
            </button>)}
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
                    ? "Voz do aparelho"
                    : voiceState === "loading"
                      ? "Preparando a Voz ProntoDoc…"
                      : voiceState === "speaking"
                        ? (ai && availability.premiumAI ? "Leitura por IA" : "Voz do navegador")
                        : "Leia a pergunta ou toque em Ouvir."}
                </p>
                <h2>{questions[index]}</h2>
                {hint && <div role="status"><strong>Mesma pergunta · sem nota</strong><p>{hint}</p><button className="secondary-button" onClick={()=>{setAnswer("");setHint("")}}>Responder novamente</button></div>}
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
                onChange={(event) => {setHint("");setAnswer(event.target.value)}}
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
              text: "Um simulado de 3 perguntas e diagnóstico básico",
              button: "Começar agora",
            },
            {
              id: "interview",
              name: "Entrevista completa",
              price: "R$ 9,90",
              text: "1 simulado de 20 perguntas com retomada e relatório",
              button: "Liberar entrevista",
            },
            {
              id: "vacancy",
              name: "Carreira Completa",
              price: "R$ 19,90",
              text: "Kit Candidatura + 1 simulado de 20 perguntas e relatório",
              button: "Preparar para a vaga",
            },
            {
              id: "journey",
              name: "Jornada de contratação",
              price: "R$ 29,90",
              text: "Kit Candidatura + 3 simulados de 20 perguntas com retomada e evolução local",
              button: "Comprar jornada",
            },
          ].map((plan, planIndex) => (
            <article
              className={`price-card ${planIndex === 3 ? "featured" : ""}`}
              key={plan.name}
            >
              {planIndex === 3 && (
                <span className="popular">Mais completo</span>
              )}
              <h3>{plan.name}</h3>
              <strong>{plan.price}</strong>
              <p>{plan.text}</p>
              <button
                className={checkoutLoading === plan.id ? "primary-button" : "secondary-button"}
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
            href={`mailto:${SITE_EMAIL}?subject=Comprovante%20Entrevista%20ProntoDoc&body=Ol%C3%A1%2C%20segue%20meu%20comprovante.%0A%0APlano%20comprado%3A%0AE-mail%20usado%20no%20Mercado%20Pago%3A%0AN%C3%BAmero%20da%20opera%C3%A7%C3%A3o%3A`}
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
          <strong>{premium?"Continuar entrevista":"Começar entrevista grátis"}</strong>
          <small>{premium?"20 perguntas":"3 perguntas • 2 min"}</small>
        </button>
      )}
    </main>
  );
}
