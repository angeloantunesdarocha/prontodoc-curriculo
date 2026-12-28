const clean = (s:string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9%]+/g," ").trim();
const formats = [
  {match:/fale sobre voce|momento profissional/, help:"O que você faz ou estuda hoje? Em que direção quer seguir?", labels:["Momento atual","Próximo passo","Exemplo de prática"], advice:["Diga o que faz ou estuda hoje.","Indique a área ou função que busca.","Escolha uma tarefa real que mostre sua preparação."]},
  {match:/interessou|motiva|por que.*vaga/,help:"Qual atividade desta vaga chamou sua atenção? O que liga essa atividade à sua trajetória?",labels:["Motivação","Atividade de interesse","Ligação com sua trajetória"],advice:["Explique por que escolheu esta oportunidade.","Nomeie uma atividade específica do anúncio.","Ligue o interesse a um curso ou tarefa que você realmente fez."]},
  {match:/faria|resolveria|agiria|atenderia|mudaria|organizaria/,help:"Imagine essa situação. Qual seria seu primeiro passo, por quê e como verificaria se funcionou?",labels:["Ação proposta","Motivo","Verificação"],advice:["Descreva uma ação que tomaria.","Explique por que escolheria essa ação.","Diga como verificaria o efeito da decisão."]},
  {match:/.*/,help:"Escolha uma situação de estudo ou trabalho. O que você fez pessoalmente e o que mudou depois?",labels:["Contexto","Ação pessoal","Resultado observado"],advice:["Dê um contexto breve para seu exemplo.","Use um verbo de ação para dizer o que fez.","Mostre o que mudou depois da sua ação."]}
];
export function assessInterviewAnswer(question:string, answer:string, vacancy=""){
 const t=clean(answer), words=t.split(" ").filter(Boolean), unique=new Set(words);
 const k=formats.findIndex(f=>f.match.test(clean(question))), f=formats[k];
 const action=/\b(pediu|resolveu|pedi|organizei|resolvi|atendi|criei|fiz|implantei|revisei|comparei|preparei|expliquei|entreguei|reduzi|aumentei|desenvolvi|corrigi|montei|acompanhei|conferi|atualizei|treinei|ajudei|registrei|ouvi|aprendi)\b/;
 const doubt=/\b(nao (entendeu|entendi|compreendi|entendo|consigo entender)|como assim|pode (me )?(repetir|explicar|reformular)|nao sei o que responder|repita a pergunta)\b/;
 const story=/\b(cliente|pedido|problema|colega|equipe|tarefa)\b/.test(t)&&action.test(t.split(/nao entendi|nao compreendi/).pop()!);
 const needsClarification=doubt.test(t)&&(!story||/essa pergunta|nessa pergunta|pode repetir/.test(t));
 const retry=needsClarification?f.help:!t||clean(question)===t||unique.size<3||/^(nao sei responder|nao sei a resposta|sem ideia nenhuma)$/.test(t)|| (words.length>=8 && unique.size/words.length<0.32)||/^(nao sei|sem resposta|nao tenho ideia)$/.test(t)?"Tente novamente com uma ideia sua e um exemplo breve.":"";
 const tips:string[]=[];
 const revised=answer.trim().replace(/^bom no momento /i,"Bom, no momento, ").replace(/([^.!?]) sempre foi o meu desejo/i,"$1. Sempre foi o meu desejo").replace(/^\p{L}/u,c=>c.toUpperCase()).replace(/([^.!?…])$/u,"$1.");
 const terms=[...new Set(clean(vacancy).split(" ").filter(w=>w.length>=5&&!/^(sobre|nossa|trabalho|empresa|experiencia|requisitos|atividades|profissional)$/.test(w)))].filter(w=>unique.has(w));
 const recruiter=[
 "Quem entrevista quer entender sua direção profissional e como você já colocou algum conhecimento em prática.",
 "O recrutador procura uma ligação entre o que atrai você na função e uma situação real da sua trajetória.",
 "O recrutador quer acompanhar seu raciocínio, sua primeira decisão e a forma de conferir se ela funcionou.",
 "O recrutador procura uma situação concreta, sua contribuição individual e um efeito que você conseguiu observar."
 ][k];
 const positive=[
 ["Você situa o leitor no seu momento de estudo ou trabalho.","Você indica uma direção profissional.","Você traz uma tarefa que realizou."],
 ["Você expressa o que desperta seu interesse.","Você aponta uma atividade da função.","Você relaciona sua motivação a um aprendizado ou prática."],
 ["Você propõe uma ação.","Você apresenta um motivo para a decisão.","Você indica como faria a conferência."],
 ["Você situa o episódio em um contexto.","Você descreve sua iniciativa.","Você relata um desfecho."]
 ][k];
 const valid=t.replace(/\bnao (?:me )?(?!entendi|compreendi)\w+/g," ");
 const has=(re:RegExp)=>re.test(valid);
 const setting=has(/\b(cliente|clientes|equipe|curso|projeto|faculdade|empresa|estagio|trabalho|escola|escolar|feira|loja|pedido|setor|sistema|aula)\b/);
 const specific=has(/\b(pedi|organizei|atendi|criei|implantei|revisei|comparei|preparei|expliquei|entreguei|desenvolvi|corrigi|montei|acompanhei|conferi|atualizei|treinei|ajudei|registrei|ouvi|aprendi|separei|classifiquei|liguei|respondi|orientava|orientando|orientei|orientar|explicar|explicava|auxiliei|atendia|recebia|liderava|lidava|coordenava|supervisionei|planejei|executei|ajudava) (?:a |o |os |as |um |uma |ao |com )*[a-z]{4,}\b/);
 const method=has(/\b(por (data|ordem|categoria|tipo|prioridade|nome)|em (uma |um )?(planilha|pastas|grupos)|usando|utilizando|com base em|passo a passo|para evitar|para identificar)\b/);
 const outcome=has(/\b(confirmou|recebeu|passou|melhorou|diminuiu|reduzi|aumentei|evitei|caiu|conseguiu|encontrou|encontraram|concluiu|voltou|aprovou|economizei|terminou|entenderam|compreenderam|conseguiram|aprendeu|aprenderam) \w+|\b(?:ficou|ficaram|se tornou|se tornaram|foi|foram) (?:mais |menos |muito |bem )?(?:rapido|rapida|rapidos|rapidas|facil|faceis|claro|clara|claros|claras|organizado|organizada|organizados|organizadas|reduzido|reduzida|concluido|concluida)\b/);
 const detail=has(/\b(durante|quando|na escola|na empresa|no curso|no projeto|no estagio|no trabalho|na loja|no inicio|no comeco|da escola|cliente|na faculdade)\b/);
 const role=has(/\b(busco|quero|pretendo|procuro|objetivo|gostaria) (?:\w+ ){0,5}(como|na|no|de|em|para|trabalhar|atuar) \w+|\b(busco|quero|pretendo) (liderar|coordenar|supervisionar) \w+/);
 const task=has(/\b(atender|organizar|programar|controlar|apoiar|auxiliar|vender|analisar|conferir|desenvolver|resolver|coordenar|liderar|supervisionar) \w+|\b(atendimento|publico|visitantes|clientes|planilhas|programacao|suporte|vendas|estoque|logistica)\b/);
 const motive=has(/\b(porque|interessei|interessa|gosto|atraiu|motivou|chamou|interesse|quero|desejo|vontade) \w+/);
 const link=has(/\b(porque|pois|por isso|por esse motivo|por essa razao|isso me|assim posso) \w+/);
 const describedExperience=setting && specific && /\b(publico|visitantes|clientes|colegas|equipe|alunos|pessoas|pedidos)\b/.test(valid);
 const prompts=[
 ["O que faço ou estudo hoje?","Qual função pretendo exercer?","Que tarefa pratiquei e de que maneira?"],
 ["Por que isso me atrai?","Qual tarefa da vaga me interessa?","Quando coloquei esse interesse em prática?"],
 ["Por onde começaria?","Por que faria essa escolha?","Como saberia se deu certo?"],
 ["Qual era a situação?","Que passos executei pessoalmente?","Que mudança pude observar?"]
 ][k];
 const gaps=[
 ["Seu momento atual ainda não está claro.","Falta definir a direção profissional.","Falta um exemplo de aplicação prática."],
 ["O motivo da escolha ainda não ficou claro.","A resposta não identifica uma atividade específica.","Falta ligar esse interesse à sua trajetória."],
 ["Ainda falta indicar uma decisão.","A razão da escolha ficou em aberto.","A resposta não indica como verificar o efeito."],
 ["O cenário ainda ficou em aberto.","Faltou distinguir sua ação da ação de outras pessoas.","O efeito da ação ficou em aberto."]
 ][k];
 const partial=[
 ["A situação atual aparece sem detalhes.","A mudança aparece, mas o destino ainda está em aberto.","Você cita uma tarefa sem mostrar como a executou."],
 ["O interesse está claro, mas o motivo ainda é genérico.","A atividade aparece sem uma ligação explícita com a vaga.","Você cita uma vivência, mas falta mostrar como aplicou o aprendizado."],
 ["A ação precisa de mais detalhes.","O motivo ainda está genérico.","A verificação precisa de um exemplo mais claro."],
 ["Há um cenário, mas falta explicar o desafio.","A ação aparece sem os passos que você seguiu.","Você relata um desfecho sem mostrar como o verificou."]
 ][k];
 const scores=[
 [has(/\b(estudo|trabalho|curso|atuo|cursando|formei|sou|estou) (?!busco|organizei|quero|e )\w+/)?30:0,role?40:has(/\b(transicao de carreira|busco|pretendo|quero|procuro|objetivo)\b/)?20:0,specific?(method?30:15):0],
 [motive?(task&&(link||describedExperience)?30:15):0,task?(has(/\b(vaga|anuncio|funcao|oportunidade|cargo)\b/)&&link?40:20):0,specific&&setting?(describedExperience?30:15):0],
 [has(/\b(faria|pediria|organizaria|ligaria|buscaria|ouviria|perguntaria|analisaria|tentaria|atenderia|conversaria) \w+/)?30:0,link||has(/\bpara (evitar|entender|identificar|resolver) \w+/)?40:0,has(/\b(verificaria|confirmaria|mediria|avaliaria|acompanharia|conferiria) \w+/)?30:0],
 [setting?(detail?30:15):0,specific?(method||has(/\bpedi detalhes\b/)?40:20):0,outcome?30:has(/\b(resolvi|consegui|melhorou|corrigi|entreguei|resolveu)\b/)?15:0]
 ][k];
 const next=[
 ["Indique o que você estuda ou faz hoje.","Diga qual função ou área busca nessa mudança.","Explique como executou a tarefa, em uma frase."],
 ["Explique por que essa atividade atrai você.","Relacione a atividade a uma atribuição real da vaga.","Dê um exemplo de como aplicou esse aprendizado."],
 ["Descreva o primeiro passo.","Explique o motivo da escolha.","Escolha um sinal concreto de que funcionou."],
 ["Explique de onde surgiu a dificuldade.","Conte como executou a tarefa.","Explique o que mudou e como percebeu isso."]
 ][k];
 const maxima=[30,40,30];
 
 const brevityCap=scores.every((s,i)=>s===maxima[i]) && words.length<18;
 if(brevityCap) scores[2]=15;
 const criteria=scores.map((n,i)=>{
   const points=retry?0:n, max=maxima[i];
   const reason=brevityCap && i===2 ? "Há uma evidência, mas a resposta é breve. Desenvolva esse ponto com detalhes verdadeiros." : !points?gaps[i]:points===max?positive[i]:partial[i];
   return {label:f.labels[i],points,max,reason};
 });
 const score=criteria.reduce((s,c)=>s+c.points,0);
 const missing=criteria.map((c,i)=>({prompt:brevityCap && i===2?"Que detalhe verdadeiro posso acrescentar à evidência que já apresentei?":prompts[i],gap:c.max-c.points,step:brevityCap && i===2?"Desenvolva a evidência mencionada com detalhes verdadeiros.":c.points?next[i]:f.advice[i]})).filter(c=>c.gap).sort((a,b)=>b.gap-a.gap);
 const strengths=criteria.flatMap((c,i)=>c.points?[positive[i]]:[]);
 if(strengths.length) tips.push("Ponto positivo · "+strengths.join(" "));
 const focus=missing[0]?.step||"Ensaie outra versão e confira se as evidências continuam claras.";
 const practice=[
 "Grave uma apresentação de 40 segundos. Confira se o ouvinte consegue dizer qual função você procura e qual tarefa já realizou.",
 "Leia a descrição da vaga. Escolha uma tarefa e explique em 30 segundos por que ela combina com algo que já fez ou estudou.",
 "Simule a decisão em voz alta. Termine dizendo o que observaria para saber se a ação funcionou.",
 "Conte o episódio em três frases. Separe o problema, sua ação e o que observou depois. Use números apenas se forem reais."
 ][k];
 const draft=revised.replace(/^Bom, no momento, eu estudo /i,"Estudo ").replace(/ e estou em uma transição de carreira\.$/i,". Estou em transição de carreira.")
 .replace(/^Eu me interessei porque eu tenho vontade de trabalhar nesta área\. Sempre foi o meu desejo\.$/i,"Trabalhar nesta área sempre foi um desejo meu.")
 .replace(/^Não entendi (.+?) no começo, então pedi /i,"No começo, não entendi $1. Pedi ")
 .replace(/^Organizei (.+?) de um projeto da escola\.$/i,"Em um projeto escolar, organizei $1.")
 .replace(/^Gosto de (.+?) porque aprendi a (.+?) durante um projeto\.$/i,"Durante um projeto, aprendi a $2. É por isso que gosto de $1.")
 .replace(/^Estudo (.+?) e busco (.+?)\. Organizei (.+?) durante um curso\.$/i,"Estudo $1. Durante um curso, organizei $3. Hoje busco $2.");
 const reformulated=draft===revised?draft.replace(/^(?:Bom, |Então, |Na verdade, )/i,"").replace(/^eu (\p{Ll})/iu,(_,c:string)=>c.toUpperCase()).replace(/^(\p{Ll})/u,c=>c.toUpperCase()).replace(/, então (\p{Ll})/gu,(_,c:string)=>". Então, "+c):draft;
 const useStructure = reformulated === revised;
 const excerpts=answer.trim().split(/(?<=[.!?])\s+/).filter(Boolean).slice(0,3);
 const quoted=excerpts.map((x,i)=>["Situação mencionada", "Outra informação mencionada", "Detalhe mencionado"][i]+": “"+x+"”").join("\n");
 const suggestion=useStructure ? quoted+(missing.length?"\nPara construir sua resposta, complete com fatos verdadeiros: "+missing.slice(0,2).map(m=>m.prompt).join(" "):"\nConfira se o relato representa sua experiência real.") : reformulated;
 const completion=missing.slice(0,2).map(m=>m.prompt).join(" ")||"Confirme se cada detalhe corresponde ao que aconteceu.";
 return {score,needsClarification,retry,tips,criteria,revised,suggestion,useStructure,focus,terms,strengths,improvements:missing.map(c=>c.step),recruiter,practice,completion,kind:k};
}
export type Review=ReturnType<typeof assessInterviewAnswer>&{question:string;answer:string};
export function summary(items:Review[], vacancy:string){
 const ranked=items.slice().sort((a,b)=>a.score-b.score);
 const weakest=ranked[0], best=ranked[ranked.length-1];
 const matches=[...new Set(items.flatMap(a=>a.terms))];
 const metrics=[
 ["Clareza",items.filter(a=>a.criteria[0].points).length,"Contexto ou intenção"],
 ["Objetividade",items.filter(a=>a.answer.trim().split(/\s+/).length<=80).length,"Até 80 palavras"],
 ["Comunicação",items.filter(a=>a.criteria.filter(c=>c.points).length>=2).length,"Dois critérios presentes"],
 ["Critérios completos",items.filter(a=>a.score===100).length,"Todos os pontos"],
 ["Aderência à vaga",vacancy.trim()?items.filter(a=>a.terms.length).length:null,"Termos em comum"]
 ] as const;
 const avg=Math.round(items.reduce((a,b)=>a+b.score,0)/items.length);
 const advanced=avg>=70&&weakest.score>=50;
 const level=advanced?"Aperfeiçoamento":"Construção da base";
 const q=(a:Review)=>"Pergunta "+(items.indexOf(a)+1)+" · ";
 const second=ranked[1]||weakest;
 const plan=advanced?[
 q(weakest)+weakest.focus,
 weakest.improvements[1]||weakest.practice,
 q(second)+second.focus,
 q(best)+best.practice,
 vacancy.trim()?"Compare um requisito do anúncio com seu exemplo mais forte. Retire o que não conseguir demonstrar.":"Escolha uma vaga real e relacione uma tarefa a um exemplo que você já contou.",
 "Peça que alguém questione um detalhe da resposta "+(items.indexOf(weakest)+1)+". Responda sem acrescentar fatos incertos.",
 "Repita o treino. Compare a precisão dos exemplos e confira se a resposta de menor nota evoluiu."
 ]:[
 vacancy.trim()?"Sublinhe uma tarefa do anúncio que gostaria de executar.":"Escolha um anúncio real e marque uma atividade que gostaria de realizar.",
 q(weakest)+weakest.focus,
 weakest.improvements[1]||weakest.practice,
 q(second)+second.focus,
 q(best)+(best.improvements[0]||best.practice),
 "Grave uma nova tentativa da pergunta "+(items.indexOf(weakest)+1)+". Verifique se respondeu com uma ideia e um exemplo real.",
 "Refaça o treino sem ler. Compare com a primeira tentativa e anote o que ainda ficou sem exemplo."
 ];
 return {metrics,plan,matches,level};
}
