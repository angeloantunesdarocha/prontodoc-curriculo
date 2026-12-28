import {summary,type Review} from "../lib/interview";
export async function interviewReportPDF(score:number,role:string,items:Review[],vacancy="",save=true){
 const {jsPDF}=await import("jspdf");
 const d=new jsPDF({unit:"mm",format:"a4"});
 const navy="#123054",green="#046D68",ink="#233D57",muted="#48617B";
 let y=0;
 function page(label:string){
 if(y)d.addPage();
 d.setFillColor(navy).rect(0,0,210,30,"F");
 d.setTextColor("#ffffff").setFont("helvetica","bold").setFontSize(17).text("ProntoDoc",17,19);
 d.setFontSize(10).text(label,193,18,{align:"right"});
 d.setFillColor("#49D5BF").rect(17,29,38,2,"F");y=43;
 }
 function room(h:number){if(y+h>274)page("ENTREVISTA   /   CONTINUAÇÃO")}
 function write(t:string,size=11,bold=false,color=ink){
 d.setFont("helvetica",bold?"bold":"normal").setFontSize(size);
 const lines=d.splitTextToSize(t,175);
 for(const l of lines){
 room(size*.46);
 d.setFont("helvetica",bold?"bold":"normal").setFontSize(size).setTextColor(color).text(l,17,y);
 y+=size*.46;
 }}
 function block(label:string,t:string){room(15);write(label,10,true,green);write(t);y+=2}
 const {metrics,plan,matches,level}=summary(items,vacancy);
 page("01    /    PREPARAÇÃO PARA A ENTREVISTA");
 write("Seu treino em resumo",20,true,navy);
 write(role,12);y+=5;room(28);
 d.setFillColor("#E7F6F4").roundedRect(17,y-5,176,23,3,3,"F");
 d.setFontSize(20).setTextColor(green).text(score+"/100",22,y+9);
 d.setFontSize(11).text("Índice de preparação   /   "+items.length+" respostas avaliadas",70,y+5);
 d.setFontSize(9).text("Média das notas arredondada. Estimativa baseada no texto.",70,y+11);
 y+=30;
 write("Indicadores do texto",14,true,navy);y+=4;
 for(const [label,v,detail] of metrics){
 room(13);d.setTextColor(ink).setFontSize(10).text(label,17,y).text(v===null?"Sem anúncio":v+"/"+items.length,118,y,{align:"right"}).text(detail,126,y);
 d.setFillColor("#DFE9F2").rect(17,y+2,101,1.6,"F");
 if(v)d.setFillColor(green).rect(17,y+2,101*v/items.length,1.6,"F");y+=11;
 }
 if(matches.length)write("Termos em comum · "+matches.join(", "),10,false,muted);
 y+=6;room(28);write("Plano de 7 dias   /   "+level,14,true,navy);y+=4;
 plan.forEach((s,i)=>{write("Dia "+(i+1)+"   "+s,10.5);y+=3});
 items.forEach((a,i)=>{
 page("RESPOSTA    /    "+(i+1)+" DE "+items.length);
 write("Pergunta "+(i+1)+"     ·     "+a.score+"/100",17,true,navy);
 write(a.question,13,true);y+=5;
 function panel(title:string,body:string,fill:string){
   d.setFont("helvetica","normal").setFontSize(11.5);
   const lines:string[]=d.splitTextToSize(body,163);
   while(lines.length){
     room(24);
     const part=lines.splice(0,Math.max(1,Math.floor((273-y-14)/5.45)));
     const h=14+part.length*5.45;
     d.setFillColor(fill).roundedRect(17,y-4,176,h,2,2,"F");
     d.setFont("helvetica","bold").setFontSize(10).setTextColor(navy).text(title,23,y+2);
     d.setFont("helvetica","normal").setFontSize(11.5).setTextColor(ink);
     part.forEach((line,j)=>d.text(line,23,y+9+j*5.45));
     y+=h+2;
   }
 }
 block("O que o recrutador procura",a.recruiter);
 panel("01    /    Transcrição original",a.answer,"#EEF3F9");
 if(a.revised!==a.answer&&a.revised!==a.suggestion)block("Com pontuação revisada",a.revised);
 panel(a.useStructure?"02    /    Base para completar":"02    /    Sugestão de resposta",a.suggestion,"#E5F6F2");
 block("Complete ou confirme apenas com fatos reais",a.completion);
 room(29);write("Como a nota foi calculada",14,true,navy);y+=3;
 for(const c of a.criteria){
   room(19);write(c.label+"    "+c.points+"/"+c.max,11,true,navy);
   d.setFillColor("#DEE7EE").rect(145,y-8,48,1.8,"F");
   if(c.points)d.setFillColor(green).rect(145,y-8,48*c.points/c.max,1.8,"F");
   write(c.reason,10.5,false,muted);y+=2;
 }
 block("Pontos fortes",a.criteria.filter(c=>c.points===c.max).map(c=>c.label).join("   /   ")||a.strengths[0]||"Releia a pergunta e comece pelo contexto.");
 block("Para melhorar",a.focus);
 panel("Próximo treino",a.practice,"#FFF4DF");
 for(const tip of a.tips.filter(t=>!t.startsWith("Ponto positivo")))block("Revisão complementar",tip);
 });
 const count=d.getNumberOfPages();
 for(let i=1;i<=count;i++){
 d.setPage(i).setDrawColor("#CDDCE7").line(17,279,193,279);
 d.setFont("helvetica","normal").setFontSize(9).setTextColor(muted).text("ProntoDoc    /    Treino de entrevista",17,286).text(i+" / "+count,193,286,{align:"right"});
 }
 if(save)d.save("ProntoDoc-Entrevista.pdf");
 return d.output("arraybuffer");
}
