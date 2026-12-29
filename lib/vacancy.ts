import type { Resume } from "./career";
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
export const groups = [
  "Requisitos obrigatórios",
  "Responsabilidades",
  "Diferenciais",
];
export const weights = [3, 2, 1];
type Rule = [string, RegExp, RegExp?];
const catalog: Rule[] = [
  ["Atendimento presencial", /\batendimento\b.{0,35}\bpresencial\b/],
  [
    "Atendimento telefônico",
    /\batendimento\b.{0,45}\b(telefonico|por telefone|via telefone)\b/,
  ],
  [
    "Atendimento ao cliente",
    /\batendimento (?:ao |a |aos |de )?(?:clientes?|publico)\b/,
  ],
  [
    "Organização de documentos",
    /\borganiz(?:acao|ei|ar|ava) (?:e arquivamento )?(?:de |dos )?documentos\b/,
  ],
  [
    "Arquivamento de documentos",
    /\barquiv(?:amento|ar|ei|ava) (?:de |dos )?documentos\b/,
  ],
  [
    "Controle de estoque",
    /\b(?:controle|gestao|controlei|controlar) (?:do |de )?estoques?\b/,
  ],
  [
    "Elaboração de planilhas",
    /\b(?:elaboracao|criacao|elaborei|criei|elaborar) (?:de )?planilhas\b/,
  ],
  ["Relatórios gerenciais", /\brelatorios? (?:gerencial|gerenciais)\b/],
  [
    "Apoio ao departamento financeiro",
    /\b(?:apoio|suporte|auxilio) (?:ao |a )?(?:departamento |setor |area )?financeir[oa]\b/,
  ],
  [
    "Acompanhamento de pedidos",
    /\bacompanh(?:amento|ar|ei) (?:de |dos )?pedidos\b/,
  ],
  [
    "Acompanhamento de fornecedores",
    /\bacompanh(?:amento|ar|ei) (?:de |dos )?(?:pedidos e )?fornecedores\b/,
  ],
  [
    "Emissão de notas fiscais",
    /\b(?:emissao|emitir|emiti) (?:de )?(?:notas? fisca(?:is|l)|nf-?e)\b/,
  ],
  ["Ensino médio completo", /\bensino medio (completo|concluido)\b/],
  ["Ensino superior completo", /\b(?:ensino )?superior (completo|concluido)\b/],

  ["Comunicação", /\bcomunicacao\b/],
  ["Organização", /\borganizacao\b(?! (?:e arquivamento|d[aeo]s? |do |de ))/],
  ["Trabalho em equipe", /\b(?:trabalh[oa]r?|colaboracao) em equipe\b/],
  ["Sistemas ERP", /\berp\b/],
  ["Power BI", /\bpower\s*bi\b/],
  ["SAP", /\bsap\b/],
  [
    "Criação de dashboards",
    /\b(?:criacao|elaboracao|desenvolvimento) de dashboards?\b/,
  ],
  ["Pacote Office", /\b(?:pacote |microsoft )office\b/],
  ["Direção defensiva", /\bdirecao defensiva\b/],
  ["Planejamento de rotas", /\b(?:planejamento de rotas|roteirizacao)\b/],
  ["Operação de empilhadeira", /\b(?:operacao de |operador de )empilhadeira\b/],
  ["Gestão de equipes", /\b(?:gestao|lideranca) de equipes?\b/],
  ["Contas a pagar", /\bcontas a pagar\b/],
  ["Contas a receber", /\bcontas a receber\b/],
  ...[
    "Python",
    "SQL",
    "MySQL",
    "JavaScript",
    "TypeScript",
    "Git",
    "GitHub",
    "React",
    "Java",
    "HTML",
    "CSS",
    "AWS",
    "Docker",
    "Figma",
    "CRM",
    "Word",
    "PowerPoint",
    "AutoCAD",
  ].map((s): Rule => [s, new RegExp("\\b" + s.toLowerCase() + "\\b")]),
];
function rules(line: string) {
  const result = catalog.filter(([, test]) => test.test(line));
  for (const term of ["Excel", "Inglês", "Espanhol", "Francês"]) {
    const key = normalize(term);
    const level = line.match(
      new RegExp(
        "\\b" +
          key +
          "\\b(?: (?:nivel )?(basico|intermediario|avancado|fluente))?",
      ),
    );
    if (!level) continue;
    const levels = ["basico", "intermediario", "avancado", "fluente", "nativo"];
    const i = levels.indexOf(level[1]);
    const label =
      term +
      (i < 0
        ? ""
        : " " + ["básico", "intermediário", "avançado", "fluente"][i]) +
      (i === 1 && level[0] && line.includes(level[0] + " ou avancado")
        ? " ou avançado"
        : "");
    const test =
      i < 0
        ? new RegExp("\\b" + key + "\\b")
        : new RegExp(
            "\\b" +
              key +
              "\\b[ :–—-]+(?:nivel )?(" +
              levels.slice(i).join("|") +
              ")\\b",
          );
    result.push([label, test]);
  }
  const duration = line.match(
    /\b(\d{1,2}|um|dois|tres|quatro|cinco|seis) (anos?|mes(?:es)?) (?:de experiencia )?(?:na |em |com )?(?:area )?([a-z]+(?: de [a-z]+)?)\b/,
  );
  if (duration) {
    const amount =
      Number(duration[1]) ||
      ["", "um", "dois", "tres", "quatro", "cinco", "seis"].indexOf(
        duration[1],
      );
    const unit = duration[2];
    const area = duration[3];
    const phrase = duration[0];
    result.push([
      "Experiência mínima de " +
        amount +
        " " +
        unit +
        " · " +
        (area === "administrativa" ? "área administrativa" : area),
      new RegExp("\\b" + phrase + "\\b"),
    ]);
  }
  const c = line.match(/\bcnh (?:categoria )?([a-e]{1,2})\b/);
  if (c)
    result.push([
      "CNH categoria " + c[1].toUpperCase(),
      new RegExp("\\bcnh (?:categoria )?" + c[1] + "\\b"),
    ]);
  return result;
}
// Count only an explicit, completed date range tied to a matching role.
function tenure(label: string, experience: string) {
  const target = normalize(label).match(
    /^experiencia minima de (\d+) (anos?|mes(?:es)?) · (?:area )?(.+)$/,
  );
  if (!target) return "";
  const months = [
    "janeiro",
    "fevereiro",
    "marco",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ];
  const rows = experience.split(/\r?\n/);
  for (let i = 1; i < rows.length; i++) {
    const dates = normalize(rows[i]).match(
      /^([a-z]+) de (\d{4}) (?:a|ate|–|-) ([a-z]+) de (\d{4})$/,
    );
    const title = normalize(rows[i - 1]).split(/ [–—|-] /)[0];
    if (
      !dates ||
      negative.test(title) ||
      !(target[3] === "administrativa"
        ? /\badministrativ[oa]\b/.test(title)
        : new RegExp("\\b" + target[3] + "\\b").test(title))
    )
      continue;
    const start = months.indexOf(dates[1]),
      end = months.indexOf(dates[3]);
    if (
      start < 0 ||
      end < 0 ||
      +dates[4] * 12 + end >
        new Date().getFullYear() * 12 + new Date().getMonth()
    )
      continue;
    if (
      (+dates[4] - +dates[2]) * 12 + end - start >=
      +target[1] * (target[2].startsWith("ano") ? 12 : 1)
    )
      return rows[i - 1] + " · " + rows[i];
  }
  return "";
}
const negative =
  /\b(nao|sem|nunca|nenhum|desconheco|pretendo|quero aprender|desejo aprender|interesse em)\b/;
// Only explicit relationships qualify for review. Never use these as proof.
function relatedRule(label: string): [RegExp, string] | undefined {
  const term = label.match(/^(Excel|Inglês|Espanhol|Francês) /)?.[1];
  if (term)
    return [
      new RegExp("\\b" + normalize(term) + "\\b"),
      "Confira se o nível mencionado atende ao pedido. Detalhe o nível real no currículo.",
    ];
  switch (label) {
    case "Relatórios gerenciais":
      return [
        /\brelatorios? (?:financeiros?|operacionais|de vendas|de desempenho)\b/,
        "O tipo de relatório é diferente. Se também elaborou relatórios gerenciais, descreva essa atividade na experiência.",
      ];
    case "Arquivamento de documentos":
      return [
        /\borganizacao de documentos e arquivos\b/,
        "Organizar arquivos pode envolver arquivamento. Especifique essa tarefa apenas se a realizou.",
      ];
    case "Emissão de notas fiscais":
      return [
        /\b(?:conferencia|lancamento) de notas fiscais\b/,
        "Confira se sua atuação também incluía emitir notas fiscais.",
      ];
    case "Atendimento telefônico":
    case "Atendimento presencial":
      return [
        /\batendimento (?:ao cliente|ao publico|a clientes)\b/,
        "O canal de atendimento precisa ser confirmado. Informe os canais que realmente utilizou.",
      ];
    case "Sistemas ERP":
      return [
        /\b(?:sap|totvs|protheus)\b/,
        "Confira se o sistema e o módulo usados eram de gestão empresarial (ERP).",
      ];
  }
}
export function compare(job: string, r: Resume) {
  const evidence = [
    r.experience,
    r.skills,
    r.education,
    r.courses,
    r.certificates,
    r.projects,
    r.languages,
    r.license ? "CNH " + r.license : "",
  ]
    .flatMap((s) => (s || "").split(/[\n;]+/))
    .map((raw) => ({ raw: raw.trim(), key: normalize(raw) }))
    .filter((e) => e.key && !negative.test(e.key));
  const map = new Map<
    string,
    {
      label: string;
      group: number;
      proof: string;
      related: string;
      hint: string;
      test: RegExp;
    }
  >();
  let section = 0;
  const manual = new Set<string>();
  const sections=job.slice(0,20000)
    .replace(/(?:^|[\s.,;])((?:requisitos(?: obrigatórios| mínimos| desejáveis)?|qualificações|responsabilidades|atribuições|atividades|diferenciais|benefícios)\s*:)/gi,"\n$1")
    .replace(/[.!?]\s+|,\s+(?=[^0-9])/g,"\n");
  for (const part of sections.split(/[\n•;]+/)) {
    let raw = part.trim().replace(/^[-*]\s*/, "");
    let line = normalize(raw);
    if (
      !line ||
      /^(?:vaga|empresa|grupo|local(?:izacao)?|cidade|salario|cargo|horario|modalidade|sobre nos)\s*[:–-]/.test(
        line,
      )
    )
      continue;
    if (
      /^(beneficios|oferecemos|como se candidatar|sobre a empresa|remuneracao)\b/.test(
        line,
      )
    ) {
      section = -1;
      continue;
    }
    const head = line.match(
      /^(requisitos(?: obrigatorios| minimos| desejaveis)?|obrigatorios?|qualificacoes|responsabilidades|atribuicoes|atividades|diferencia(?:l|is)|desejave(?:l|is))\s*(?::|$)/,
    );
    if (head) {
      section = /diferencia|desej/.test(head[1])
        ? 2
        : /respons|atribu|ativid/.test(head[1])
          ? 1
          : 0;
      raw = raw.replace(/^[^:]*:?\s*/, "");
      line = normalize(raw);
    }
    if (
      !line ||
      section < 0 ||
      /\b(?:nao (?:e |sera )?(?:necessario|exigido|obrigatorio|precisa)|nao exigimos|sem necessidade)\b/.test(
        line,
      )
    )
      continue;
    const group = /\b(diferencial|desejavel|preferencialmente)\b/.test(line)
      ? 2
      : /\bobrigatori[oa]\b/.test(line)
        ? 0
        : section;
    const found = rules(line);
    if (
      !found.length &&
      raw.length > 1 &&
      !/^(empresa |local |grupo |vaga )/i.test(raw)
    )
      manual.add(raw);
    for (const [label, match, test = match] of found) {
      const prior = map.get(label);
      if (prior && prior.group <= group) continue;
      const proof =
        tenure(label, r.experience) ||
        evidence.find((e) => test.test(e.key))?.raw ||
        "";
      const rule = proof ? undefined : relatedRule(label);
      const related = rule
        ? evidence.find((e) => rule[0].test(e.key))?.raw || ""
        : "";
      map.set(label, {
        label,
        group,
        proof,
        test,
        related,
        hint: related && rule ? rule[1] : "",
      });
    }
  }
  const items = Array.from(map.values()).sort((a, b) => a.group - b.group);
  const total = items.reduce((sum, i) => sum + weights[i.group], 0);
  const points = items.reduce(
    (sum, i) => sum + (i.proof ? weights[i.group] : 0),
    0,
  );
  const partial = items.filter((i) => i.related);
  const potentialPoints = partial.reduce(
    (sum, i) => sum + weights[i.group],
    points,
  );
  return {
    partial: partial.map((i) => i.label),
    potentialPoints,
    potential: total ? Math.round((100 * potentialPoints) / total) : 0,
    prioritize: (text: string, kind: "courses" | "skills") => {
      // Keep negations and multi-line qualifications together.
      if (negative.test(normalize(text)) || !items.some((i) => i.proof))
        return text;
      const parts = text.split(kind === "skills" ? /[,;\n]/ : /\n/);
      const ordered = parts
        .map((value, index) => {
          const key = normalize(value);
          const rank = items.reduce(
            (n, i) => n + (i.proof && i.test.test(key) ? weights[i.group] : 0),
            0,
          );
          return { value, index, rank };
        })
        .sort((a, b) => b.rank - a.rank);
      if (ordered.every((item, index) => item.index === index)) return text;
      return ordered
        .map((item) => item.value.trim())
        .filter(Boolean)
        .join(kind === "skills" ? ", " : "\n");
    },
    items,
    total,
    points,
    manual: [...manual],
    score: total ? Math.round((100 * points) / total) : 0,
    matched: items.filter((i) => i.proof).map((i) => i.label),
    missing: items.filter((i) => !i.proof && !i.related).map((i) => i.label),
  };
}

// Only catalog labels can become interview questions, never free-form advert text.
export function radarTopic(value:unknown){
  return typeof value==="string" && value.length<=90 &&
    rules(normalize(value)).some(([label])=>label===value);
}
