export function assessInterviewAnswer(question: string, answer: string, vacancy = "") {
  const clean = (s: string) => s.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const text = clean(answer);
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const misunderstanding = /(?:nao entendi|nao compreendi|como assim|pode repetir|pode explicar|qual e a pergunta|nao sei o que responder)/.test(text) && !/(?:eu fiz|eu organizei|eu atendi|eu resolvi|eu consegui|por exemplo)/.test(text);
  if (misunderstanding) return { score: 0, needsClarification: true, tips: ["Você pediu esclarecimento. A pergunta será explicada e você poderá responder novamente."], strengths: [], improvements: [] };
  const evidence = /\b(resultado|consegui|aumentei|reduzi|organizei|resolvi|atendi|entreguei|aprendi|melhorei|clientes?|dias?|meses?)\b/.test(text);
  const action = /\b(eu|minha|meu|fiz|criei|implantei|organizei|resolvi|atendi)\b/.test(text);
  const outcome = /\b(resultado|assim|com isso|por isso|melhorou|reduziu|aumentou|consegui|entreguei)\b/.test(text);
  const specific = /\b(projeto|empresa|equipe|cliente|sistema|documento|processo|curso|faculdade|trabalho|vigilante)\b/.test(text);
  const questionIsMotivation = /interessou|esta vaga|por que/.test(clean(question));
  const vacancyWords = [...new Set(clean(vacancy).match(/[a-z]{5,}/g) || [])].slice(0, 20);
  const matched = vacancyWords.filter(word => text.includes(word));
  const fillerCount = (text.match(/\b(tipo|ne|assim|entao|meio que)\b/g) || []).length;
  const score = Math.max(15, Math.min(95, Math.round(Math.min(40, words.length * 1.4) + (action ? 12 : 0) + (specific ? 10 : 0) + (evidence ? 10 : 0) + (outcome ? 15 : 0) + Math.min(8, matched.length * 2) - Math.min(12, fillerCount * 3))));
  const strengths: string[] = [];
  const improvements: string[] = [];
  if (specific) strengths.push("Você trouxe um dado concreto sobre sua trajetória.");
  if (action) strengths.push("Sua participação na situação ficou identificável.");
  if (!strengths.length) strengths.push("Você respondeu ao tema da pergunta e já tem um ponto de partida.");
  if (questionIsMotivation && !vacancy) improvements.push("Pesquise a vaga e explique o que nela combina com suas habilidades reais.");
  if (words.length < 35) improvements.push("Acrescente uma situação concreta em duas ou três frases.");
  if (!action) improvements.push("Diga qual foi a sua ação pessoal naquela situação.");
  if (!outcome) improvements.push("Conte o resultado observado, mesmo que não tenha um número.");
  if (fillerCount) improvements.push("Revise palavras de apoio para deixar sua ideia mais direta.");
  if (!improvements.length) improvements.push("Mantenha o exemplo e explique como ele se relaciona com a oportunidade.");
  const tips = [...strengths.map(s => "Ponto positivo · " + s), ...improvements.map(s => "Para melhorar · " + s)];
  return { score, needsClarification: false, tips, strengths, improvements };
}
