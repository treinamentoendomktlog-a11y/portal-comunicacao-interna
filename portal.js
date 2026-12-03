/* Portal de Comunicação — fluxos de evidências, ações e aprovação */
(function(){
"use strict";
const ctx=window.portalSession;
if(!ctx)return;
const {supabase:db,user,profile}=ctx;
const admin=profile.role==="admin";
const sections=[
["dashboard","▦","Dashboard regional"],
["murais","▤","Atualização de murais"],
["calendario","▦","Calendário de ações"],
["profissionais","★","Dia do Profissional"],
["tempo","◆","Tempo de Casa"],
["acoes","✦","Outras ações internas"],
["evidencias","▧","Galeria de evidências"],
["relatorios","▥","Relatórios"],
...(admin?[["gestao","▣","Gestão regional"],["reunioes","☷","Reuniões mensais"]]:[])
];
const nav=document.getElementById("nav"), main=document.getElementById("content"), title=document.getElementById("pageTitle");
let units=[],records=[],actions=[],cycles=[],myUnitIds=[],route="dashboard",selectedCampaignId=null;
let teamTimer=null, professionalTimer=null;
let regionalProfiles=[],regionalAssignments=[],unitCancellations=[],meetings=[],attendance=[],managementReady=false,managementError="";
let managementActionId="",meetingSelectedId="",editingMeetingId=null;
let upcomingMeetings=[];
const teamNames=["Luciana","Aline","Lilibete","Yasmin","Gustavo","Ana","Larissa","Kerolainy","Natanael","Karla","Anne","Lívia"];
const months=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const readableDate=d=>d?d.split("-").reverse().join("/"):"Data a definir";
const currentYear=2027;
const enc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const card=x=>'<div class="card">'+x+'</div>';
const statusText={pendente:"Pendente de aprovação",aprovado:"Aprovado",correcao:"Correção solicitada"};
const pill=s=>'<span class="pill '+(s==="aprovado"?"":s==="pendente"?"gold":"red")+'">'+enc(statusText[s]||s)+'</span>';
const byId=id=>document.getElementById(id);
const unitName=id=>units.find(u=>u.id===id)?.code||"Unidade";
const today=()=>new Date().toLocaleDateString("en-CA");
function notice(message,good=false){const n=byId("portalAlert");if(n){n.textContent=message;n.className="notice "+(good?"good":"");n.scrollIntoView({block:"nearest",behavior:"smooth"});}}
function panel(html){main.innerHTML='<div id="portalAlert" aria-live="polite"></div>'+html;}
function unitSelect(){return '<label for="unit">Unidade</label><select id="unit" required><option value="">Selecione a unidade</option>'+units.filter(u=>admin||myUnitIds.includes(u.id)).map(u=>'<option value="'+enc(u.id)+'">'+enc(u.code)+'</option>').join("")+'</select>';}
const field=(name,id,type="text",extra="")=>'<label for="'+id+'">'+name+'</label><input id="'+id+'" type="'+type+'" '+extra+'>';
function top(){const opts=sections.map(s=>{let b=document.createElement("button");b.dataset.page=s[0];b.innerHTML='<span class="nav-icon">'+s[1]+'</span>'+enc(s[2]);b.addEventListener("click",()=>open(s[0]));nav.append(b);});}
async function refresh(){
const [u,aInitial,eInitial,p,c]=await Promise.all([
db.from("units").select("id,code").order("code"),
db.from("actions").select("id,title,category,begins_on,ends_on,deadline,scheduled_year,scheduled_month,cancelled_at,cancellation_reason").order("scheduled_month",{ascending:true}),
db.from("evidence").select("id,action_id,unit_id,author_id,kind,performed_on,reference_month,fortnight,professional_category,recognized_years,participants,notes,status,review_reason,created_at").order("created_at",{ascending:false}).limit(500),
db.from("profile_units").select("unit_id").eq("user_id",user.id),
db.from("mural_cycles").select("id,reference_month,fortnight,published_on,deadline,note").order("reference_month",{ascending:false})
]);
let a=aInitial;
if(a.error&&/cancelled_at|cancellation_reason/i.test(a.error.message||"")){
 a=await db.from("actions").select("id,title,category,begins_on,ends_on,deadline,scheduled_year,scheduled_month").order("scheduled_month",{ascending:true});
}
let e=eInitial;
if(e.error&&/review_reason/i.test(e.error.message||"")){
 e=await db.from("evidence").select("id,action_id,unit_id,author_id,kind,performed_on,reference_month,fortnight,professional_category,recognized_years,participants,notes,status,created_at").order("created_at",{ascending:false}).limit(500);
}
if(u.error||a.error||e.error||p.error||c.error)throw new Error("Não foi possível carregar os dados do portal. Verifique a conexão e a configuração do Supabase.");
units=u.data||[];actions=a.data||[];records=e.data||[];cycles=c.data||[];myUnitIds=(p.data||[]).map(x=>x.unit_id);
if(route==="dashboard"){
 const upcoming=await db.from("team_meetings").select("id,title,meeting_date,meeting_time,cancelled_at").is("cancelled_at",null).gte("meeting_date",today()).order("meeting_date",{ascending:true}).limit(3);
 upcomingMeetings=upcoming.error?[]:(upcoming.data||[]);
}
if(["calendario","profissionais","acoes"].includes(route)){
 const cancelled=await db.from("action_unit_cancellations").select("action_id,unit_id,reason");
 if(!cancelled.error)unitCancellations=cancelled.data||[];
}
if(admin&&["gestao","reunioes"].includes(route)){
 const [profiles,assignments,cancelled,meetingRows,attendanceRows]=await Promise.all([
 db.from("profiles").select("user_id,full_name,role").order("full_name"),
 db.from("profile_units").select("user_id,unit_id"),
 db.from("action_unit_cancellations").select("action_id,unit_id,reason,cancelled_at"),
 db.from("team_meetings").select("id,title,meeting_date,meeting_time,notes,created_at,cancelled_at,cancellation_reason").order("meeting_date",{ascending:false}),
 db.from("meeting_attendance").select("meeting_id,user_id,status,notes")
 ]);
 const fails=[profiles,assignments,cancelled,meetingRows,attendanceRows].filter(x=>x.error);
 managementReady=fails.length===0;managementError=fails.map(x=>x.error.message).join(" | ");
 if(managementReady){
  regionalProfiles=profiles.data||[];regionalAssignments=assignments.data||[];
  unitCancellations=cancelled.data||[];meetings=meetingRows.data||[];attendance=attendanceRows.data||[];
 }
}
}
function head(t,s){return '<div class="section-head"><div><h2>'+t+'</h2>'+(s?'<p class="helper">'+s+'</p>':"")+'</div></div>';}
function meetingReminder(){
 if(!upcomingMeetings.length)return "";
 const todayStr=today();
 return '<div class="upcoming-meetings"><div class="meeting-reminder-heading"><div><span class="reminder-eyebrow">AGENDA DO TIME</span><h3>Próximas reuniões</h3><p>Confira os próximos encontros de alinhamento.</p></div><span class="reminder-calendar">◷</span></div><div class="meeting-reminder-list">'+
 upcomingMeetings.map(m=>{
  const days=Math.round((Date.parse(m.meeting_date+"T12:00:00")-Date.parse(todayStr+"T12:00:00"))/86400000);
  const when=days===0?"Hoje":days===1?"Amanhã":"Em "+days+" dias";
  return '<div class="meeting-reminder-entry"><div class="meeting-reminder-date"><strong>'+enc(m.meeting_date.slice(8,10))+'</strong><span>'+enc(months[Number(m.meeting_date.slice(5,7))-1]?.slice(0,3)||"")+'</span></div><div class="meeting-reminder-info"><strong>'+enc(m.title)+'</strong><span>'+enc(readableDate(m.meeting_date))+(m.meeting_time?" • "+enc(m.meeting_time.slice(0,5)):"")+'</span></div><span class="meeting-reminder-time">'+enc(when)+'</span></div>';
 }).join("")+'</div></div>';
}
function personalGreeting(){
 const hour=Number(new Intl.DateTimeFormat("en-GB",{hour:"2-digit",hourCycle:"h23",timeZone:"America/Belem"}).format(new Date()));
 const salutation=hour<12?"Bom dia":hour<18?"Boa tarde":"Boa noite";
 const parts=String(profile.full_name||"").trim().split(/\s+/).filter(Boolean);
 const name=parts.length>=2?parts[0]+" "+parts[parts.length-1]:(parts[0]||"equipe");
 return {salutation,name};
}
function updateGreeting(){
 const greeting=byId("personalGreeting");
 if(!greeting)return;
 const {salutation,name}=personalGreeting();
 greeting.textContent=salutation+", "+name+"!";
}
function dashboard(){
const n=key=>records.filter(r=>r.kind===key).length;
const pending=records.filter(r=>r.status==="pendente").length;
const cards=[["▤","Murais registrados",n("mural")],["▦","Ações cadastradas",actions.length],["◆","Tempo de Casa",n("tempo_de_casa")],["◷","Aguardando aprovação",pending]];
return '<div class="hero"><div><p class="eyebrow" style="color:#bcd6ff">SEJA BEM-VINDO(A) AO PORTAL</p><h2 id="personalGreeting" class="personal-greeting">'+enc(personalGreeting().salutation+", "+personalGreeting().name+"!")+'</h2><p class="hero-signature">Pessoas que conectam. Ações que transformam.</p><p>Um espaço para valorizar conquistas, acompanhar nossas ações e dar visibilidade ao trabalho de cada unidade.</p></div><div class="team-showcase" aria-label="Nosso time de Comunicação Interna"><div class="team-topline"><span>NOSSO TIME</span><div class="team-controls"><button type="button" id="teamPrev" aria-label="Fotos anteriores">‹</button><button type="button" id="teamNext" aria-label="Próximas fotos">›</button></div></div><div id="teamCarousel" class="team-cards" aria-live="off"></div><div id="teamDots" class="team-dots" aria-hidden="true"></div></div></div>'+
'<div class="grid four">'+cards.map(c=>card('<div class="metric-card"><span class="symbol">'+c[0]+'</span><p class="muted">'+c[1]+'</p><div class="metric">'+c[2]+'</div><small>Dados do portal</small></div>')).join("")+'</div>'+
meetingReminder()+
head("Últimas entregas",admin?"Visão de todas as unidades":"Registros das suas unidades")+list(records.slice(0,8));
}
async function startTeamShowcase(){
 const target=byId("teamCarousel"),dots=byId("teamDots");
 if(!target||!dots)return;
 let index=0,photoURL="";
 const paint=()=>{
  if(route!=="dashboard"||!target.isConnected)return;
  target.innerHTML="";
  const member=document.createElement("div");member.className="team-member team-member-single";
  const portrait=document.createElement("div");portrait.className="team-portrait";
  const initials=document.createElement("span");initials.textContent=teamNames[index].slice(0,1);
  portrait.append(initials);
  if(photoURL){
    const x=(index%4)/3*100,y=Math.floor(index/4)/2*100;
    portrait.style.backgroundImage='url("'+photoURL+'")';
    portrait.style.backgroundPosition=x+'% '+y+'%';
    initials.style.display="none";
  }
  const name=document.createElement("div");name.className="team-name";name.textContent=teamNames[index];
  member.append(portrait,name);target.append(member);
  dots.innerHTML="";
  for(let i=0;i<teamNames.length;i++){
    const dot=document.createElement("span");dot.className=i===index?"active":"";
    dots.append(dot);
  }
 };
 const change=d=>{index=(index+d+teamNames.length)%teamNames.length;paint();};
 byId("teamPrev").onclick=()=>change(-1);
 byId("teamNext").onclick=()=>change(1);
 paint();
 if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
   teamTimer=setInterval(()=>{if(!target.matches(":hover")&&document.visibilityState!=="hidden")change(1);},3500);
 }
 const {data,error}=await db.storage.from("portal-equipe").createSignedUrl("time-endomarketing-12.webp",3600);
 if(!error&&data?.signedUrl&&route==="dashboard"&&target.isConnected){photoURL=data.signedUrl;paint();}
}

function list(rows,review=false){
if(!rows.length)return card('<div class="empty">Nenhuma evidência registrada ainda.</div>');
return card('<div class="table-scroll"><table class="rows"><thead><tr><th>Unidade</th><th>Registro</th><th>Data</th><th>Status</th>'+(review?"<th>Validação</th>":"")+'</tr></thead><tbody>'+
rows.map(r=>'<tr><td>'+enc(unitName(r.unit_id))+'</td><td>'+enc(({mural:"Mural "+r.fortnight+"ª quinzena",profissional:r.professional_category||"Dia do Profissional",tempo_de_casa:"Tempo de Casa • "+(r.recognized_years||"")+" anos",outras:"Ação interna"})[r.kind]||"Ação")+'</td><td>'+enc(r.performed_on||"—")+'</td><td>'+pill(r.status)+'</td>'+(review?'<td>'+(r.status==="pendente"?'<button class="mini-button" data-review="'+enc(r.id)+'" data-status="aprovado">Aprovar</button> <button class="mini-button muted-button" data-review="'+enc(r.id)+'" data-status="correcao">Solicitar correção</button>':'—')+'</td>':"")+'</tr>').join("")+'</tbody></table></div>');
}

function professionEmoji(title){
 const t=title.toLowerCase();
 if(/chef|cozinh|pizzaiol|confeit|padeir/.test(t))return "👩‍🍳";
 if(/motorista|empilhadeira/.test(t))return "🚛";
 if(/segurança|prevenção|bombeir/.test(t))return "🦺";
 if(/nutri|farmac|médic/.test(t))return "🩺";
 if(/engenheir|indústria|carpinteir|serralheir|pedreir|pintor/.test(t))return "👷";
 if(/t\.i\.|informática/.test(t))return "💻";
 if(/pedagog/.test(t))return "📚";
 if(/gerente|administrador|rh|recursos humanos/.test(t))return "👔";
 if(/eletricista/.test(t))return "⚡";
 if(/caixa|vendas|comprador|conferente|estoquista/.test(t))return "📦";
 if(/psicólogo|assistente social/.test(t))return "🤝";
 if(/veterin/.test(t))return "🐾";
 return "⭐";
}
function professionalOverview(){
 const all=actions.filter(a=>a.category==="profissional");
 const upcoming=all.filter(a=>!a.cancelled_at&&a.begins_on&&a.begins_on>=today())
    .sort((a,b)=>a.begins_on.localeCompare(b.begins_on)||a.title.localeCompare(b.title));
 const undated=all.filter(a=>!a.cancelled_at&&!a.begins_on);
 if(!all.length)return head("Próximas homenagens","Calendário de reconhecimento")+
 card('<div class="empty"><strong>Calendário ainda não cadastrado.</strong><p>Execute a Etapa 4 — Dia do Profissional no Supabase V2 para ativar os lembretes.</p></div>');
 const upcomingList=upcoming.slice(0,6).map(a=>
  '<div class="pro-next-row"><span class="pro-small-icon">'+enc(a.begins_on.slice(8,10))+'</span><div><strong>'+enc(a.title)+'</strong><small>'+readableDate(a.begins_on)+'</small></div></div>').join("");
 const hero=upcoming.length?
 '<div class="pro-reminder"><div class="pro-reminder-copy"><span class="pro-label">PRÓXIMA HOMENAGEM</span><h2 id="proHeroTitle"></h2><p id="proHeroDate"></p><span id="proCountdown" class="pro-countdown"></span><p class="pro-subtitle">Vamos valorizar quem faz a diferença em nossas unidades!</p></div><div class="pro-visual"><div class="pro-date-display" aria-hidden="true"><span id="proVisualMonth"></span><strong id="proVisualDay"></strong><span id="proVisualYear"></span></div><strong id="proVisualName"></strong><div class="pro-controls"><button type="button" id="proPrev" aria-label="Homenagem anterior">‹</button><span id="proPosition"></span><button type="button" id="proNext" aria-label="Próxima homenagem">›</button></div></div></div>':
 '<div class="pro-reminder"><div class="pro-reminder-copy"><span class="pro-label">DIA DO PROFISSIONAL</span><h2>Calendário de homenagens</h2><p>Não há próximas datas exatas cadastradas.</p></div></div>';
 return hero+head("Próximos reconhecimentos","Datas informadas no calendário do portal")+
 card(upcomingList||'<div class="empty">Nenhuma próxima homenagem com data definida.</div>')+
 (undated.length?'<p class="helper">Dias ainda a confirmar: '+undated.map(a=>enc(a.title)).join(", ")+'.</p>':"")+
 head("Registrar homenagem","Selecione a profissão e envie fotos para aprovação.")+
 evidenceForm("profissional");
}
function startProfessionalShowcase(){
 const upcoming=actions.filter(a=>a.category==="profissional"&&!a.cancelled_at&&a.begins_on&&a.begins_on>=today())
 .sort((a,b)=>a.begins_on.localeCompare(b.begins_on)||a.title.localeCompare(b.title));
 if(!upcoming.length||!byId("proHeroTitle"))return;
 let i=0;
 const paint=()=>{
  if(route!=="profissionais"||!byId("proHeroTitle"))return;
  const a=upcoming[i];
  const days=Math.round((Date.parse(a.begins_on+"T12:00:00")-Date.parse(today()+"T12:00:00"))/86400000);
  byId("proHeroTitle").textContent=a.title;
  byId("proHeroDate").textContent="📅 "+readableDate(a.begins_on);
  byId("proCountdown").textContent=days===0?"É HOJE!":days===1?"É AMANHÃ!":"Faltam "+days+" dias";
  byId("proVisualName").textContent="Reconhecimento profissional";
  byId("proVisualMonth").textContent=months[Number(a.begins_on.slice(5,7))-1];
  byId("proVisualDay").textContent=a.begins_on.slice(8,10);
  byId("proVisualYear").textContent=a.begins_on.slice(0,4);
  byId("proPosition").textContent=(i+1)+" de "+upcoming.length;
 };
 const next=d=>{i=(i+d+upcoming.length)%upcoming.length;paint();};
 byId("proPrev").onclick=()=>next(-1);
 byId("proNext").onclick=()=>next(1);
 paint();
 if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  professionalTimer=setInterval(()=>{const el=byId("proVisualName");if(el&&document.visibilityState!=="hidden"&&!el.closest(".pro-visual")?.matches(":hover"))next(1);},5000);
}
function evidenceForm(kind){
const labels={mural:"Atualização quinzenal do mural",profissional:"Dia do Profissional",tempo_de_casa:"Tempo de Casa",outras:route==="calendario"?"Enviar evidência da campanha":"Ação interna"};
const typeOptions=kind==="profissional"?'<label for="professionAction">Profissão homenageada</label><select id="professionAction" required><option value="">Selecione a homenagem</option>'+actions.filter(a=>a.category==="profissional"&&!a.cancelled_at).sort((a,b)=>(a.begins_on||"9999").localeCompare(b.begins_on||"9999")).map(a=>'<option value="'+enc(a.id)+'">'+enc(a.title)+(a.begins_on?" • "+readableDate(a.begins_on):" • dia a confirmar")+'</option>').join("")+'</select>':kind==="tempo_de_casa"?'<label for="years">Anos de reconhecimento</label><select id="years" required>'+[2,5,10,15,20,25,30,35,40,45,50].map(n=>'<option value="'+n+'">'+n+' anos</option>').join("")+'</select>':"";
const muralFields=kind==="mural"?'<label for="muralCycle">Comunicado da quinzena</label><select id="muralCycle" required><option value="">Selecione o comunicado</option>'+cycles.map(c=>'<option value="'+enc(c.id)+'">'+enc(months[Number(c.reference_month.slice(5,7))-1]+" / "+c.reference_month.slice(0,4)+" • "+c.fortnight+"ª quinzena • prazo "+readableDate(c.deadline))+'</option>').join("")+'</select><p class="helper">O prazo de 3 dias corridos começa na data de divulgação das informações pela administração.</p>':"";
const actionOption=kind==="outras"?(route==="calendario"?'<input type="hidden" id="action" value="'+enc(selectedCampaignId||"")+'">':'<label for="action">Ação cadastrada</label><select id="action" required><option value="">Selecione</option>'+actions.filter(a=>a.category==="outras"&&!a.cancelled_at).map(a=>'<option value="'+enc(a.id)+'">'+enc(a.title)+(a.scheduled_month?" • "+months[a.scheduled_month-1]:"")+'</option>').join("")+'</select>'):"";
return card('<h2>'+labels[kind]+'</h2><p class="helper">'+(kind==="mural"?"Uma entrega por filial e quinzena, sujeita à aprovação.":kind==="tempo_de_casa"?"Envie as evidências em qualquer dia do mês de referência. A relação nominal será adicionada posteriormente.":"O registro ficará pendente até a validação da administração.")+'</p><form id="evidenceForm" class="vertical-form">'+unitSelect()+muralFields+(kind==="tempo_de_casa"?'<label for="month">Mês de referência</label><input id="month" type="month" value="'+today().slice(0,7)+'" required>':"")+typeOptions+actionOption+field("Data da realização","performed","date",'value="'+today()+'" required')+(kind==="mural"?"":field("Número de participantes ou homenageados","participants","number",'min="0"'))+'<label for="notes">Observações</label><textarea id="notes" placeholder="Descreva a ação ou atualização" rows="3"></textarea><label for="photos">Fotos da evidência (até 5 imagens de 10 MB)</label><input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required><button class="btn" type="submit" id="sendEvidence">Enviar para aprovação</button></form>');
}
function calendar(){
const yearActions=actions.filter(a=>a.scheduled_year===currentYear&&a.category==="calendario");
const blocks=months.map((month,i)=>{
 const monthActions=yearActions.filter(a=>a.scheduled_month===i+1);
 return '<div class="calendar-month"><h3>'+enc(month)+'</h3>'+(monthActions.length?monthActions.map(a=>'<button type="button" class="calendar-event calendar-event-button" data-campaign="'+enc(a.id)+'"><strong>'+enc(a.title)+'</strong><small>'+(a.begins_on?'De '+readableDate(a.begins_on)+' até '+readableDate(a.ends_on||a.begins_on):'Dia a definir')+'</small><span class="calendar-open">'+(a.cancelled_at?"Campanha cancelada":"Abrir campanha ›")+'</span></button>').join(''):'<p class="helper">Sem campanha institucional informada</p>')+'</div>';
}).join('');
const dateEditor=admin?head("Definir datas de campanhas","Quando as datas oficiais forem divulgadas, preencha os dias sem precisar criar uma nova ação.")+card('<form id="dateForm" class="vertical-form"><label for="editAction">Ação</label><select id="editAction" required><option value="">Selecione a ação</option>'+yearActions.map(a=>'<option value="'+enc(a.id)+'">'+enc(a.title)+' • '+months[a.scheduled_month-1]+'</option>').join('')+'</select>'+field("Data de início","editStart","date","required")+field("Data de término","editEnd","date","required")+field("Prazo de evidências (opcional)","editDeadline","date")+'<button type="submit" class="btn">Salvar datas</button></form>'):"";
const editor=admin?head("Gerenciar calendário","Somente a administração regional pode cadastrar as ações. Você poderá definir os dias exatos posteriormente.")+card('<form id="actionForm" class="vertical-form">'+field("Nome da ação","actionTitle","text","required")+'<label for="category">Categoria</label><select id="category"><option value="calendario">Campanha institucional</option><option value="profissional">Dia do Profissional</option><option value="tempo_de_casa">Tempo de Casa</option><option value="outras">Ação interna</option><option value="mural">Mural</option></select><label for="actionYear">Ano</label><input id="actionYear" type="number" min="2026" max="2100" value="'+currentYear+'" required><label for="actionMonth">Mês</label><select id="actionMonth">'+months.map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('')+'</select>'+field("Início (opcional)","start","date")+field("Término (opcional)","end","date")+field("Prazo de evidência (opcional)","deadline","date")+'<button class="btn" type="submit">Cadastrar ação</button></form>'):"";
return head("Calendário de ações • "+currentYear,"Selecione uma campanha para visualizar os detalhes e enviar suas evidências.")+'<div class="calendar-grid">'+blocks+'</div><section id="campaignDetails" class="campaign-detail-host" aria-live="polite"></section>'+card('<h3>Ações internas recorrentes</h3><p><strong>Atualização do mural:</strong> 1ª e 2ª quinzenas de cada mês, prazo de 3 dias corridos após a divulgação das informações.</p><p><strong>Tempo de Casa:</strong> mensal, com o mês inteiro para envio das evidências. Dados nominais em etapa posterior.</p>')+dateEditor+editor;
}

function openCampaign(id){
 const a=actions.find(x=>x.id===id&&x.category==="calendario");
 const host=byId("campaignDetails");
 if(!a||!host)return;
 selectedCampaignId=id;
 const linked=records.filter(r=>r.action_id===id);
 const myCampaignUnits=units.filter(u=>admin||myUnitIds.includes(u.id));
 const blockedUnits=myCampaignUnits.filter(u=>unitCancellations.some(x=>x.action_id===id&&x.unit_id===u.id));
 const allBlocked=myCampaignUnits.length>0&&blockedUnits.length===myCampaignUnits.length;
 const blockedMessage=blockedUnits.length?'<p class="review-feedback"><strong>Cancelamento por filial:</strong> '+blockedUnits.map(u=>{
  const c=unitCancellations.find(x=>x.action_id===id&&x.unit_id===u.id);
  return enc(u.code)+' — '+enc(c?.reason||"Sem motivo informado");
 }).join('; ')+'</p>':"";
 const own=linked.filter(r=>admin||myUnitIds.includes(r.unit_id));
 const overview=own.length?own.map(r=>'<div class="campaign-submission"><div><strong>'+enc(unitName(r.unit_id))+'</strong><span>'+readableDate(r.performed_on)+'</span></div>'+pill(r.status)+(r.status==="correcao"?'<p class="review-feedback"><strong>Motivo da correção:</strong> '+enc(r.review_reason||"Consulte a administração para saber o motivo.")+'</p>':"")+'</div>').join(""):'<p class="helper">Nenhuma evidência enviada para esta campanha ainda.</p>';
 host.innerHTML='<div class="campaign-panel"><div class="campaign-panel-header"><div><span class="campaign-eyebrow">CAMPANHA INSTITUCIONAL • '+enc(months[a.scheduled_month-1]||"")+'</span><h2>'+enc(a.title)+'</h2><p>Data da ação: '+(a.begins_on?readableDate(a.begins_on)+(a.ends_on&&a.ends_on!==a.begins_on?" a "+readableDate(a.ends_on):""):"a definir pela administração")+'</p>'+(a.deadline?'<p>Prazo de envio: '+readableDate(a.deadline)+'</p>':"")+'</div><button type="button" id="closeCampaign" class="mini-button muted-button">Fechar</button></div>'+
 '<div class="campaign-panel-columns"><div><h3>Entregas desta campanha</h3>'+overview+'</div><div>'+(a.cancelled_at?'<p class="review-feedback"><strong>Campanha cancelada.</strong> '+enc(a.cancellation_reason||"Ação suspensa pela administração.")+'</p>':blockedMessage+(allBlocked?'<p class="helper">O envio está indisponível porque a ação foi cancelada em todas as suas unidades.</p>':evidenceForm("outras")))+'</div></div></div>';
 byId("closeCampaign").onclick=()=>{selectedCampaignId=null;host.innerHTML="";};
 const form=byId("evidenceForm");if(form)form.onsubmit=submitEvidence;
 host.scrollIntoView({block:"start",behavior:"smooth"});
}
function muralAdministration(){
if(!admin)return "";
return head("Publicar informações do mural","Informe quando enviou as informações. O prazo será calculado automaticamente: data informada + 3 dias corridos.")+card('<form id="muralScheduleForm" class="vertical-form"><label for="scheduleMonth">Mês de referência</label><input id="scheduleMonth" type="month" required value="'+today().slice(0,7)+'"><label for="scheduleFortnight">Quinzena</label><select id="scheduleFortnight"><option value="1">1ª quinzena</option><option value="2">2ª quinzena</option></select>'+field("Data do envio das informações","schedulePublished","date",'required value="'+today()+'"')+'<label for="scheduleNote">Observações (opcional)</label><textarea id="scheduleNote" rows="2"></textarea><button type="submit" class="btn">Publicar prazo do mural</button></form>')+(cycles.length?card('<h3>Comunicados registrados</h3><div class="table-scroll"><table class="rows"><thead><tr><th>Referência</th><th>Divulgação</th><th>Prazo</th></tr></thead><tbody>'+cycles.slice(0,12).map(c=>'<tr><td>'+enc(c.reference_month.slice(0,7))+' • '+c.fortnight+'ª quinzena</td><td>'+readableDate(c.published_on)+'</td><td>'+readableDate(c.deadline)+'</td></tr>').join('')+'</tbody></table></div>'):"");
}
async function submitMuralSchedule(event){
event.preventDefault();if(!admin)return;
const month=byId("scheduleMonth").value;
const payload={reference_month:month+"-01",fortnight:Number(byId("scheduleFortnight").value),published_on:byId("schedulePublished").value,note:byId("scheduleNote").value.trim()||null,created_by:user.id};
const {error}=await db.from("mural_cycles").upsert(payload,{onConflict:"reference_month,fortnight"});
if(error)return notice("Não foi possível registrar o comunicado: "+error.message);
await open("murais");notice("Comunicado registrado. Prazo de 3 dias corridos calculado a partir da data informada.",true);
}

function gallery(){
return head("Galeria de evidências","Fotos privadas, acessíveis apenas às pessoas autorizadas.")+'<div id="galleryPhotos" class="actions"><div class="empty">Carregando fotografias autorizadas…</div></div>';
}
async function loadGallery(){
const target=byId("galleryPhotos");if(!target)return;
const ids=records.map(r=>r.id);
if(!ids.length){target.innerHTML='<div class="empty">Nenhuma evidência registrada ainda.</div>';return;}
const {data:photos,error}=await db.from("evidence_photos").select("evidence_id,storage_path").in("evidence_id",ids);
if(error){target.innerHTML='<div class="notice">Não foi possível carregar as fotos: '+enc(error.message)+'</div>';return;}
const list=photos||[];
if(!list.length){target.innerHTML='<div class="empty">Nenhuma fotografia disponível ainda.</div>';return;}
target.innerHTML="";
for(const photo of list.slice(0,90)){
  const r=records.find(x=>x.id===photo.evidence_id);if(!r)continue;
  const {data:signed,error:signError}=await db.storage.from("portal-evidencias").createSignedUrl(photo.storage_path,300);
  if(signError||!signed?.signedUrl)continue;
  const container=document.createElement("article");container.className="action-card";
  const img=document.createElement("img");img.className="evidence-image";img.loading="lazy";img.alt="Evidência fotográfica da unidade "+unitName(r.unit_id);img.src=signed.signedUrl;
  const info=document.createElement("div");info.className="evidence-image-info";
  const name=document.createElement("strong");name.textContent=unitName(r.unit_id)+" • "+r.performed_on;
  const state=document.createElement("small");state.textContent=statusText[r.status]||r.status;
  info.append(name,state);container.append(img,info);target.append(container);
}
if(!target.children.length)target.innerHTML='<div class="empty">Não foi possível abrir as fotografias neste momento.</div>';
}

const evidenceTitle=r=>({mural:"Mural • "+r.fortnight+"ª quinzena",profissional:r.professional_category||"Dia do Profissional",tempo_de_casa:"Tempo de Casa • "+(r.recognized_years||"")+" anos",outras:actions.find(a=>a.id===r.action_id)?.title||"Ação interna"})[r.kind]||"Ação";

function setup8Notice(){
 return card('<h3>Ativação das ferramentas de gestão</h3><p class="helper">A área administrativa está preparada, mas as tabelas ainda não estão disponíveis neste projeto. Execute a Etapa 8 no SQL Editor do Supabase V2 e atualize o portal.</p>');
}
function management(){
 if(!admin)return card('<p>Acesso reservado à administração regional.</p>');
 if(!managementReady)return head("Gestão regional","Acompanhamento exclusivo da administração.")+setup8Notice();
 const year=actions.filter(a=>a.category==="calendario"&&a.scheduled_year===currentYear);
 const all=actions.filter(a=>["calendario","profissional","outras"].includes(a.category));
 const target=all.find(a=>a.id===managementActionId)||year[0]||all[0];
 if(target)managementActionId=target.id;
 const active=target&&!target.cancelled_at;
 const currentUnits=units.filter(u=>regionalAssignments.some(p=>p.unit_id===u.id&&regionalProfiles.some(x=>x.user_id===p.user_id&&x.role==="analyst")));
 const totals={done:0,pending:0,correction:0,missing:0,cancelled:0};
 const rows=currentUnits.map(u=>{
  const cancelled=target?.cancelled_at||unitCancellations.some(x=>x.action_id===target?.id&&x.unit_id===u.id);
  const ev=records.filter(r=>r.unit_id===u.id&&r.action_id===target?.id);
  const state=cancelled?"cancelled":ev.some(r=>r.status==="aprovado")?"done":ev.some(r=>r.status==="pendente")?"pending":ev.some(r=>r.status==="correcao")?"correction":"missing";
  totals[state]++;
  const assignees=regionalAssignments.filter(x=>x.unit_id===u.id).map(x=>regionalProfiles.find(p=>p.user_id===x.user_id)?.full_name).filter(Boolean);
  const labels={cancelled:"Cancelada",done:"Aprovada",pending:"Enviada • em análise",correction:"Correção solicitada",missing:"Sem evidência"};
  return {u,state,label:labels[state],assignees};
 });
 const rate=rows.length?Math.round(100*totals.done/Math.max(1,rows.length-totals.cancelled)):0;
 const selector='<label for="managementAction">Selecione a ação ou homenagem</label><select id="managementAction">'+
 all.sort((a,b)=>(a.scheduled_year||0)-(b.scheduled_year||0)||(a.scheduled_month||0)-(b.scheduled_month||0)||a.title.localeCompare(b.title))
 .map(a=>'<option value="'+enc(a.id)+'" '+(a.id===target?.id?"selected":"")+'>'+enc(a.title)+' • '+enc(a.scheduled_year||"")+" / "+enc(months[(a.scheduled_month||1)-1])+'</option>').join("")+'</select>';
 const summary='<div class="management-metrics">'+[
 ["Aprovadas",totals.done],["Em análise",totals.pending],["Correção solicitada",totals.correction],["Sem evidência",totals.missing],["Canceladas",totals.cancelled]
 ].map(x=>'<div class="management-metric"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("")+'</div>';
 const cancellation=target?card('<h3>Administrar cancelamento</h3><p class="helper">O cancelamento não apaga os envios já realizados. Use a opção geral somente quando a ação não ocorrer em nenhuma unidade.</p>'+
 (target.cancelled_at?'<p class="review-feedback"><strong>Ação cancelada:</strong> '+enc(target.cancellation_reason||"Motivo não informado")+'</p><button type="button" class="mini-button" id="restoreAction">Reativar ação</button>':
 '<form id="cancelActionForm" class="vertical-form"><label for="cancelReason">Motivo para cancelar a ação inteira</label><textarea id="cancelReason" required rows="2" maxlength="1500" placeholder="Ex.: campanha suspensa pela gerência"></textarea><button type="submit" class="btn review-return">Cancelar ação para todas as filiais</button></form>'))+
 card('<h3>Cancelamento somente em uma filial</h3><p class="helper">Uma unidade pode ter a ação cancelada sem afetar as demais.</p><form id="cancelUnitForm" class="vertical-form">'+
 '<label for="cancelUnit">Unidade</label><select id="cancelUnit" required>'+currentUnits.map(u=>'<option value="'+enc(u.id)+'">'+enc(u.code)+'</option>').join("")+'</select>'+
 '<label for="cancelUnitReason">Motivo</label><textarea id="cancelUnitReason" rows="2" maxlength="1500" required></textarea>'+
 '<button type="submit" class="btn">Registrar cancelamento da unidade</button></form>'):"";
 const table=rows.length?'<div class="table-scroll"><table class="rows"><thead><tr><th>Filial</th><th>Responsável(is)</th><th>Situação</th><th>Controle</th></tr></thead><tbody>'+
 rows.map(x=>'<tr><td>'+enc(x.u.code)+'</td><td>'+enc(x.assignees.join(", ")||"Sem analista vinculada")+'</td><td><span class="management-status management-'+x.state+'">'+enc(x.label)+'</span></td><td>'+
 (unitCancellations.some(c=>c.action_id===target?.id&&c.unit_id===x.u.id)?'<button type="button" class="mini-button" data-restore-unit="'+enc(x.u.id)+'">Reativar nesta filial</button>':"—")+'</td></tr>').join("")+'</tbody></table></div>':
 '<p class="helper">Nenhuma filial vinculada a uma analista foi encontrada.</p>';
 return head("Painel de acompanhamento • "+currentYear,"Veja quais filiais enviaram evidências e quais precisam de acompanhamento. Sem evidência não significa necessariamente que a ação não aconteceu.")+
 card('<div class="vertical-form">'+selector+'</div>')+
 (target?'<p class="helper">'+(target.cancelled_at?"Esta ação foi cancelada para todas as filiais.":"Taxa de aprovação entre filiais não canceladas: "+rate+"%.")+'</p>':"")+
 summary+card('<h3>Situação por filial • '+enc(target?.title||"")+'</h3>'+table)+cancellation;
}
async function cancelAction(event){
 event.preventDefault();if(!admin||!managementActionId)return;
 const reason=byId("cancelReason")?.value.trim();
 if(!reason)return notice("Informe o motivo do cancelamento.");
 if(!confirm("Cancelar esta ação em todas as filiais? As evidências permanecerão no histórico."))return;
 const {error}=await db.from("actions").update({cancelled_at:new Date().toISOString(),cancelled_by:user.id,cancellation_reason:reason}).eq("id",managementActionId);
 if(error)return notice("Falha ao cancelar ação: "+error.message);
 await open("gestao");notice("Ação cancelada. Os registros anteriores foram preservados.",true);
}
async function restoreAction(){
 if(!admin||!managementActionId||!confirm("Reativar esta ação em todas as filiais?"))return;
 const {error}=await db.from("actions").update({cancelled_at:null,cancelled_by:null,cancellation_reason:null}).eq("id",managementActionId);
 if(error)return notice("Falha ao reativar: "+error.message);
 await open("gestao");notice("Ação reativada.",true);
}
async function cancelUnit(event){
 event.preventDefault();if(!admin||!managementActionId)return;
 const unit=byId("cancelUnit").value,reason=byId("cancelUnitReason").value.trim();
 if(!unit||!reason)return notice("Selecione a unidade e descreva o motivo.");
 const {error}=await db.from("action_unit_cancellations").upsert({action_id:managementActionId,unit_id:unit,reason,cancelled_by:user.id,cancelled_at:new Date().toISOString()},{onConflict:"action_id,unit_id"});
 if(error)return notice("Falha ao registrar cancelamento: "+error.message);
 await open("gestao");notice("Cancelamento registrado apenas para a filial selecionada.",true);
}
async function restoreUnit(unit){
 if(!admin||!managementActionId||!confirm("Reativar a ação nesta filial?"))return;
 const {error}=await db.from("action_unit_cancellations").delete().eq("action_id",managementActionId).eq("unit_id",unit);
 if(error)return notice("Falha ao reativar filial: "+error.message);
 await open("gestao");notice("Filial reativada.",true);
}
function meetingsPage(){
 if(!admin)return card('<p>Acesso reservado à administração regional.</p>');
 if(!managementReady)return head("Reuniões mensais","Controle de presença exclusivo da administração.")+setup8Notice();
 const analysts=regionalProfiles.filter(p=>p.role==="analyst");
 const current=meetings.find(m=>m.id===meetingSelectedId)||meetings[0];
 if(current)meetingSelectedId=current.id;
 const items=meetings.map(m=>'<button type="button" class="meeting-choice '+(m.id===current?.id?"selected":"")+'" data-meeting="'+enc(m.id)+'"><strong>'+enc(m.title)+'</strong><small>'+readableDate(m.meeting_date)+(m.meeting_time?" • "+m.meeting_time.slice(0,5):"")+(m.cancelled_at?" • CANCELADA":"")+'</small></button>').join("");
 const counts={presente:0,ausente:0,justificada:0};
 const attendanceRows=current?analysts.map(p=>{
  const a=attendance.find(x=>x.meeting_id===current.id&&x.user_id===p.user_id);
  if(a&&counts[a.status]!==undefined)counts[a.status]++;
  return '<tr><td>'+enc(p.full_name)+'</td><td><select data-attendance="'+enc(p.user_id)+'"><option value="" '+(!a?"selected":"")+'>Não informado</option>'+
  [["presente","Presente"],["ausente","Ausente"],["justificada","Ausência justificada"]].map(x=>'<option value="'+x[0]+'" '+(a?.status===x[0]?"selected":"")+'>'+x[1]+'</option>').join("")+
  '</select></td><td><input type="text" data-attendance-note="'+enc(p.user_id)+'" maxlength="300" value="'+enc(a?.notes||"")+'" placeholder="Observação opcional"></td></tr>';
 }).join(""):"";
 return head("Reuniões mensais","Registre data, pauta e presença de cada analista. Apenas a administração acessa esta aba.")+
 card('<h3>'+(editingMeetingId?"Editar reunião":"Agendar ou registrar reunião")+'</h3><form id="meetingForm" class="vertical-form">'+
 field("Título da reunião","meetingTitle","text",'required maxlength="150" placeholder="Ex.: Alinhamento mensal de Endomarketing"')+
 field("Data","meetingDate","date",'required value="'+today()+'"')+
 field("Horário (opcional)","meetingTime","time")+
 '<label for="meetingNotes">Pauta / observações</label><textarea id="meetingNotes" rows="3" placeholder="Assuntos tratados, encaminhamentos..."></textarea><button class="btn" type="submit">'+(editingMeetingId?"Salvar alterações":"Salvar reunião")+'</button>'+(editingMeetingId?'<button type="button" id="meetingEditCancel" class="mini-button muted-button">Voltar ao cadastro</button>':"")+'</form>')+
 head("Reuniões registradas","Selecione uma reunião para lançar a lista de presença.")+
 card('<div class="meeting-list">'+(items||'<p class="helper">Nenhuma reunião cadastrada ainda.</p>')+'</div>')+
 (current?card('<div class="meeting-admin-controls"><h3>Reunião • '+enc(current.title)+'</h3><div class="meeting-admin-buttons"><button type="button" class="mini-button" id="editMeeting">Editar</button><button type="button" class="mini-button" id="toggleMeetingCancel">'+(current.cancelled_at?"Reativar reunião":"Cancelar reunião")+'</button><button type="button" class="mini-button review-delete-button" id="deleteMeeting">Excluir reunião</button></div></div>'+
 (current.cancelled_at?'<p class="review-feedback"><strong>Reunião cancelada.</strong> '+enc(current.cancellation_reason||"Motivo não informado")+'</p>':"")+
 '<h3>Lista de presença • '+enc(current.title)+'</h3><p class="helper">'+readableDate(current.meeting_date)+
 (current.notes?'<br> Pauta: '+enc(current.notes):"")+'</p><div class="meeting-counts"><span>Presentes: <b>'+counts.presente+'</b></span><span>Ausentes: <b>'+counts.ausente+'</b></span><span>Justificadas: <b>'+counts.justificada+'</b></span></div>'+
 '<form id="attendanceForm"><div class="table-scroll"><table class="rows"><thead><tr><th>Analista</th><th>Presença</th><th>Observações</th></tr></thead><tbody>'+attendanceRows+'</tbody></table></div><button class="btn meeting-save" type="submit">Salvar lista de presença</button></form>'):
 '');
}
async function saveMeeting(event){
 event.preventDefault();if(!admin)return;
 const payload={title:byId("meetingTitle").value.trim(),meeting_date:byId("meetingDate").value,meeting_time:byId("meetingTime").value||null,notes:byId("meetingNotes").value.trim()||null};
 if(!payload.title||!payload.meeting_date)return notice("Informe título e data da reunião.");
 const editing=editingMeetingId;
 let data,error;
 if(editing){
  ({data,error}=await db.from("team_meetings").update(payload).eq("id",editing).select("id").single());
 }else{
  ({data,error}=await db.from("team_meetings").insert({...payload,created_by:user.id}).select("id").single());
 }
 if(error)return notice("Não foi possível salvar a reunião: "+error.message);
 meetingSelectedId=data.id;editingMeetingId=null;
 await open("reunioes");notice(editing?"Reunião atualizada. O lembrete do dashboard mostrará a nova data.":"Reunião cadastrada. Registre as presenças abaixo.",true);
}
function editMeeting(){
 if(!admin)return;
 const meeting=meetings.find(m=>m.id===meetingSelectedId);
 if(!meeting)return notice("Selecione uma reunião.");
 editingMeetingId=meeting.id;
 panel(meetingsPage());setup();
 byId("meetingTitle").value=meeting.title;
 byId("meetingDate").value=meeting.meeting_date;
 byId("meetingTime").value=meeting.meeting_time?.slice(0,5)||"";
 byId("meetingNotes").value=meeting.notes||"";
 byId("meetingTitle").focus();
}
async function toggleMeetingCancel(){
 if(!admin)return;
 const meeting=meetings.find(m=>m.id===meetingSelectedId);
 if(!meeting)return notice("Selecione uma reunião.");
 if(meeting.cancelled_at){
  if(!confirm("Reativar esta reunião? Ela voltará a aparecer nos lembretes, se a data ainda for futura."))return;
  const {error}=await db.from("team_meetings").update({cancelled_at:null,cancellation_reason:null}).eq("id",meeting.id);
  if(error)return notice("Não foi possível reativar: "+error.message);
  await open("reunioes");notice("Reunião reativada.",true);
 }else{
  const reason=prompt("Por que esta reunião será cancelada? O motivo ficará registrado.");
  if(reason===null)return;
  if(!reason.trim())return notice("Informe o motivo para cancelar a reunião.");
  if(!confirm("Confirmar cancelamento? A reunião e a lista de presença serão preservadas."))return;
  const {error}=await db.from("team_meetings").update({cancelled_at:new Date().toISOString(),cancellation_reason:reason.trim()}).eq("id",meeting.id);
  if(error)return notice("Não foi possível cancelar: "+error.message);
  await open("reunioes");notice("Reunião cancelada e histórico preservado.",true);
 }
}
async function deleteMeeting(){
 if(!admin)return;
 const meeting=meetings.find(m=>m.id===meetingSelectedId);
 if(!meeting)return notice("Selecione uma reunião.");
 const confirmation=prompt('Você está prestes a apagar DEFINITIVAMENTE a reunião "'+meeting.title+'" e toda a sua lista de presença.\n\nDigite EXCLUIR para confirmar.');
 if(confirmation!=="EXCLUIR")return;
 const {data,error}=await db.from("team_meetings").delete().eq("id",meeting.id).select("id");
 if(error)return notice("Não foi possível excluir: "+error.message);
 if(!data?.length)return notice("Não foi possível confirmar a exclusão. Confira seu acesso.");
 meetingSelectedId="";editingMeetingId=null;
 await open("reunioes");notice("Reunião e lista de presença excluídas permanentemente.",true);
}
async function saveAttendance(event){
 event.preventDefault();if(!admin||!meetingSelectedId)return;
 const selects=Array.from(document.querySelectorAll("[data-attendance]"));
 const updated=selects.filter(el=>el.value).map(el=>({meeting_id:meetingSelectedId,user_id:el.dataset.attendance,status:el.value,notes:document.querySelector('[data-attendance-note="'+el.dataset.attendance+'"]')?.value.trim()||null,updated_at:new Date().toISOString()}));
 const cleared=selects.filter(el=>!el.value).map(el=>el.dataset.attendance);
 if(updated.length){
  const {error}=await db.from("meeting_attendance").upsert(updated,{onConflict:"meeting_id,user_id"});
  if(error)return notice("Não foi possível salvar as presenças: "+error.message);
 }
 if(cleared.length){
  const {error}=await db.from("meeting_attendance").delete().eq("meeting_id",meetingSelectedId).in("user_id",cleared);
  if(error)return notice("Algumas alterações não foram concluídas: "+error.message);
 }
 await open("reunioes");notice("Lista de presença atualizada com sucesso.",true);
}
function reports(){
 const pending=records.filter(r=>r.status==="pendente");
 const reviewed=records.filter(r=>r.status!=="pendente");
 if(admin){
  const rows=arr=>arr.map(r=>'<article class="review-entry"><div><strong>'+enc(evidenceTitle(r))+'</strong><p>'+enc(unitName(r.unit_id))+' • '+readableDate(r.performed_on)+'</p>'+pill(r.status)+'</div><button type="button" class="mini-button" data-detail="'+enc(r.id)+'">Ver solicitação</button></article>').join("");
  return head("Validação das evidências","Abra cada solicitação para conferir as informações e fotografias antes de decidir.")+
   card('<h3>Aguardando sua análise ('+pending.length+')</h3>'+(pending.length?rows(pending):'<div class="empty">Nenhuma evidência aguardando aprovação.</div>'))+
   head("Histórico de validações","Consulte também as solicitações aprovadas ou devolvidas.")+
   card(reviewed.length?rows(reviewed):'<div class="empty">Nenhuma validação concluída ainda.</div>')+
   '<section id="reviewDetails" class="review-details" aria-live="polite"></section>';
 }
 return head("Minhas entregas","Acompanhe o andamento e veja o motivo de eventuais correções.")+
 card(records.length?records.map(r=>'<article class="review-entry"><div><strong>'+enc(evidenceTitle(r))+'</strong><p>'+enc(unitName(r.unit_id))+' • '+readableDate(r.performed_on)+'</p>'+pill(r.status)+
 (r.status==="correcao"?'<p class="review-feedback"><strong>Motivo da correção:</strong> '+enc(r.review_reason||"A administração não registrou um motivo nesta solicitação anterior.")+'</p>':"")+'</div><button type="button" class="mini-button" data-detail="'+enc(r.id)+'">Ver detalhes</button></article>').join(""):'<div class="empty">Nenhuma evidência registrada ainda.</div>')+
 '<section id="reviewDetails" class="review-details" aria-live="polite"></section>';
}
async function openEvidenceDetails(id){
 const r=records.find(x=>x.id===id);
 const host=byId("reviewDetails");
 if(!r||!host)return;
 host.innerHTML='<div class="review-panel"><p>Carregando solicitação e fotografias…</p></div>';
 host.scrollIntoView({block:"nearest",behavior:"smooth"});
 const prof=admin?await db.from("profiles").select("full_name").eq("user_id",r.author_id).maybeSingle():null;
 const author=admin?(prof?.data?.full_name||"Colaborador(a)"):"Minha solicitação";
 let photosMarkup="";
 const {data:photos,error:photoError}=await db.from("evidence_photos").select("storage_path").eq("evidence_id",r.id).limit(10);
 if(photoError)photosMarkup='<p class="review-feedback">Não foi possível consultar as fotografias: '+enc(photoError.message)+'</p>';
 else if(!photos?.length)photosMarkup='<p class="helper">Não há fotografias vinculadas a esta solicitação.</p>';
 else{
  const thumbs=await Promise.all(photos.map(async p=>{
   const {data,error}=await db.storage.from("portal-evidencias").createSignedUrl(p.storage_path,300);
   return !error&&data?.signedUrl?'<a href="'+enc(data.signedUrl)+'" target="_blank" rel="noopener noreferrer"><img loading="lazy" src="'+enc(data.signedUrl)+'" alt="Foto da evidência da unidade '+enc(unitName(r.unit_id))+'"></a>':"";
  }));
  photosMarkup='<div class="review-photos">'+thumbs.join("")+'</div>';
  if(!thumbs.some(Boolean))photosMarkup='<p class="review-feedback">Não foi possível abrir as fotografias. Confira as permissões do armazenamento.</p>';
 }
 if(!byId("reviewDetails")||route!=="relatorios")return;
 host.innerHTML='<div class="review-panel"><div class="review-panel-top"><h3>'+enc(evidenceTitle(r))+'</h3><button type="button" class="mini-button muted-button" id="closeReview">Fechar</button></div>'+
 '<div class="review-meta"><p><strong>Unidade:</strong> '+enc(unitName(r.unit_id))+'</p><p><strong>Enviado por:</strong> '+enc(author)+'</p><p><strong>Realização:</strong> '+readableDate(r.performed_on)+'</p><p><strong>Status:</strong> '+pill(r.status)+'</p>'+
 (r.participants!=null?'<p><strong>Participantes:</strong> '+r.participants+'</p>':"")+
 (r.reference_month?'<p><strong>Mês de referência:</strong> '+readableDate(r.reference_month)+'</p>':"")+
 (r.notes?'<p class="review-notes"><strong>Observações:</strong> '+enc(r.notes)+'</p>':"")+'</div>'+
 '<h4>Fotografias enviadas</h4>'+photosMarkup+
 (r.status==="correcao"?'<p class="review-feedback"><strong>Motivo da correção:</strong> '+enc(r.review_reason||"Motivo não informado na avaliação anterior.")+'</p>':"")+
 (admin&&r.status==="pendente"?'<div class="review-actions"><button type="button" class="btn" id="approveReview">Aprovar solicitação</button>'+
 '<label for="reviewReason">Motivo para solicitar correção</label><textarea id="reviewReason" maxlength="2000" rows="4" placeholder="Explique o que precisa ser ajustado (obrigatório para devolver)"></textarea>'+
 '<button type="button" class="btn review-return" id="returnReview">Solicitar correção</button></div>':"")+
 (admin?'<div class="review-delete"><p>Exclusão definitiva: remove o registro e suas fotografias do portal.</p><button type="button" id="deleteEvidence" class="mini-button review-delete-button">Excluir evidência</button></div>':"")+'</div>';
 byId("closeReview").onclick=()=>{host.innerHTML="";};
 if(admin)byId("deleteEvidence").onclick=()=>deleteEvidence(r.id);
 if(admin&&r.status==="pendente"){
  byId("approveReview").onclick=()=>review(r.id,"aprovado","");
  byId("returnReview").onclick=()=>review(r.id,"correcao",byId("reviewReason").value);
 }
}
async function open(id){
if(teamTimer){clearInterval(teamTimer);teamTimer=null;}
if(professionalTimer){clearInterval(professionalTimer);professionalTimer=null;}
selectedCampaignId=null;
route=id;title.textContent=sections.find(x=>x[0]===id)?.[2]||"Dashboard regional";
document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
try{await refresh();const html=({dashboard,calendario:calendar,profissionais:professionalOverview,evidencias:gallery,relatorios:reports,gestao:management,reunioes:meetingsPage}[id]?.()||evidenceForm(({murais:"mural",profissionais:"profissional",tempo:"tempo_de_casa",acoes:"outras",campanhas:"outras"})[id]||"mural"));panel(html);setup();if(id==="murais"){main.insertAdjacentHTML("beforeend",muralAdministration());setup();}if(id==="dashboard"){updateGreeting();void startTeamShowcase();}if(id==="profissionais")startProfessionalShowcase();if(id==="evidencias")void loadGallery();}catch(e){panel(card('<div class="notice">'+enc(e.message)+'</div>'));}
document.querySelector(".sidebar").classList.remove("open");
}
function setup(){
const form=byId("evidenceForm");if(form)form.onsubmit=submitEvidence;
const actionForm=byId("actionForm");if(actionForm)actionForm.onsubmit=submitAction;
const dateForm=byId("dateForm");if(dateForm)dateForm.onsubmit=submitDates;
const muralScheduleForm=byId("muralScheduleForm");if(muralScheduleForm)muralScheduleForm.onsubmit=submitMuralSchedule;
document.querySelectorAll("[data-detail]").forEach(b=>b.onclick=()=>openEvidenceDetails(b.dataset.detail));
document.querySelectorAll("[data-campaign]").forEach(b=>b.onclick=()=>openCampaign(b.dataset.campaign));
const mg=byId("managementAction");if(mg)mg.onchange=()=>{managementActionId=mg.value;panel(management());setup();};
const ca=byId("cancelActionForm");if(ca)ca.onsubmit=cancelAction;
const ra=byId("restoreAction");if(ra)ra.onclick=restoreAction;
const cu=byId("cancelUnitForm");if(cu)cu.onsubmit=cancelUnit;
document.querySelectorAll("[data-restore-unit]").forEach(b=>b.onclick=()=>restoreUnit(b.dataset.restoreUnit));
const mf=byId("meetingForm");if(mf)mf.onsubmit=saveMeeting;
const ed=byId("editMeeting");if(ed)ed.onclick=editMeeting;
const cm=byId("toggleMeetingCancel");if(cm)cm.onclick=toggleMeetingCancel;
const dm=byId("deleteMeeting");if(dm)dm.onclick=deleteMeeting;
const ce=byId("meetingEditCancel");if(ce)ce.onclick=()=>{editingMeetingId=null;panel(meetingsPage());setup();};
const af=byId("attendanceForm");if(af)af.onsubmit=saveAttendance;
document.querySelectorAll("[data-meeting]").forEach(b=>b.onclick=()=>{meetingSelectedId=b.dataset.meeting;panel(meetingsPage());setup();});

}
async function submitAction(event){
event.preventDefault();if(!admin)return notice("Somente administradores podem cadastrar ações.");
const payload={title:byId("actionTitle").value.trim(),category:byId("category").value,scheduled_year:Number(byId("actionYear").value),scheduled_month:Number(byId("actionMonth").value),begins_on:byId("start").value||null,ends_on:byId("end").value||null,deadline:byId("deadline").value||null,created_by:user.id};
if(payload.begins_on&&payload.ends_on&&payload.ends_on<payload.begins_on)return notice("O término não pode ser anterior ao início.");
const {error}=await db.from("actions").insert(payload);
if(error)return notice("Não foi possível cadastrar: "+error.message);
await open("calendario");notice("Ação cadastrada com sucesso.",true);
}
async function submitDates(event){
event.preventDefault();if(!admin)return notice("Somente administradores podem alterar o calendário.");
const id=byId("editAction").value,start=byId("editStart").value,end=byId("editEnd").value,deadline=byId("editDeadline").value||null;
if(!id||!start||!end||end<start)return notice("Selecione uma ação e um período válido.");
const a=actions.find(x=>x.id===id);
if(!a)return notice("Ação não encontrada.");
if(start.slice(0,4)!==String(a.scheduled_year)||Number(start.slice(5,7))!==a.scheduled_month)
 return notice("A data inicial precisa estar no mês e ano planejados.");
const {error}=await db.from("actions").update({begins_on:start,ends_on:end,deadline}).eq("id",id);
if(error)return notice("Não foi possível salvar as datas: "+error.message);
await open("calendario");notice("Datas da campanha atualizadas.",true);
}
async function submitEvidence(event){
event.preventDefault();const btn=byId("sendEvidence");btn.disabled=true;btn.textContent="Enviando...";
const kind={murais:"mural",profissionais:"profissional",tempo:"tempo_de_casa",acoes:"outras",calendario:"outras",campanhas:"outras"}[route];
let evidenceId=null;
try{
const unitId=byId("unit").value, files=Array.from(byId("photos").files||[]);
if(!unitId||!files.length||files.length>5)throw Error("Selecione uma unidade e de 1 a 5 fotografias.");
if(files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>10*1024*1024))throw Error("Aceitamos apenas JPG, PNG ou WebP de até 10 MB por foto.");
const payload={unit_id:unitId,author_id:user.id,kind,performed_on:byId("performed").value,notes:byId("notes").value||null,status:"pendente",participants:byId("participants")?.value?Number(byId("participants").value):null};
if(kind==="mural"){const cycle=cycles.find(c=>c.id===byId("muralCycle").value);if(!cycle)throw Error("Selecione um comunicado publicado pela administração.");payload.fortnight=cycle.fortnight;payload.reference_month=cycle.reference_month;
const exists=records.some(r=>r.kind==="mural"&&r.unit_id===unitId&&r.reference_month===payload.reference_month&&r.fortnight===payload.fortnight&&["pendente","aprovado"].includes(r.status));
if(exists)throw Error("Já existe uma atualização ativa dessa quinzena para esta filial.");
}
if(kind==="profissional"){const selected=actions.find(a=>a.id===byId("professionAction").value&&a.category==="profissional");if(!selected)throw Error("Selecione a profissão do calendário.");payload.professional_category=selected.title;payload.action_id=selected.id;}
if(kind==="tempo_de_casa"){payload.recognized_years=Number(byId("years").value);payload.reference_month=byId("month").value+"-01";if(payload.performed_on.slice(0,7)!==byId("month").value)throw Error("Para Tempo de Casa, a data da realização deve estar no mês de referência.");}
if(kind==="outras"){payload.action_id=byId("action")?.value;if(!payload.action_id)throw Error("Selecione uma ação.");}
if(payload.action_id){
 const linked=actions.find(a=>a.id===payload.action_id);
 if(linked?.cancelled_at)throw Error("Esta ação foi cancelada pela administração e não aceita novos envios.");
 if(unitCancellations.some(x=>x.action_id===payload.action_id&&x.unit_id===unitId))throw Error("Esta ação foi cancelada para a filial selecionada.");
}
const {data:evidence,error:insertError}=await db.from("evidence").insert(payload).select("id").single();
if(insertError)throw insertError;
evidenceId=evidence.id;
for(const f of files){
const suffix=(f.type==="image/png"?"png":f.type==="image/webp"?"webp":"jpg");
const path=evidenceId+"/"+crypto.randomUUID()+"."+suffix;
const {error:uploadError}=await db.storage.from("portal-evidencias").upload(path,f,{contentType:f.type,upsert:false});
if(uploadError)throw uploadError;
const {error:photoError}=await db.from("evidence_photos").insert({evidence_id:evidenceId,storage_path:path});
if(photoError)throw photoError;
}
const campaignAfterSubmit=route==="calendario"?selectedCampaignId:null;
await open(route);if(campaignAfterSubmit)openCampaign(campaignAfterSubmit);
notice("Registro e fotos enviados! Aguardando aprovação.",true);
}catch(error){notice((evidenceId?"O registro foi criado, mas uma foto não foi concluída. Informe a administração. ":"")+error.message);btn.disabled=false;btn.textContent="Enviar para aprovação";}
}
async function deleteEvidence(id){
 if(!admin)return;
 const r=records.find(x=>x.id===id);
 if(!r)return notice("A evidência não está mais disponível. Atualize o relatório.");
 const description=evidenceTitle(r)+" • "+unitName(r.unit_id);
 const approval=prompt("Você vai EXCLUIR DEFINITIVAMENTE esta evidência e suas fotos:\n\n"+description+"\n\nDigite EXCLUIR para confirmar.");
 if(approval!=="EXCLUIR")return;
 const btn=byId("deleteEvidence");
 if(btn){btn.disabled=true;btn.textContent="Excluindo…";}
 // Salvar os caminhos antes de excluir: a chave estrangeira elimina os vínculos automaticamente.
 const {data:photos,error:photosError}=await db.from("evidence_photos").select("storage_path").eq("evidence_id",id);
 if(photosError){if(btn){btn.disabled=false;btn.textContent="Excluir evidência";}return notice("Não foi possível verificar as fotos. Nada foi excluído: "+photosError.message);}
 const {data:deleted,error:deleteError}=await db.from("evidence").delete().eq("id",id).select("id");
 if(deleteError||!deleted?.length){
  if(btn){btn.disabled=false;btn.textContent="Excluir evidência";}
  return notice("Não foi possível excluir o registro. Confira a Etapa 9 no Supabase. "+(deleteError?.message||"Registro não encontrado."));
 }
 // A exclusão dos arquivos ocorre após a exclusão do registro para evitar
 // perder fotos se o banco rejeitar a operação.
 let cleanupError="";
 const paths=(photos||[]).map(p=>p.storage_path).filter(Boolean);
 if(paths.length){
  const {error}=await db.storage.from("portal-evidencias").remove(paths);
  if(error)cleanupError=error.message;
 }
 await open("relatorios");
 notice(cleanupError?
 "Evidência excluída do banco, mas não foi possível remover alguns arquivos privados do armazenamento. Informe a administração técnica: "+cleanupError:
 "Evidência e fotografias excluídas. Esta operação não pode ser desfeita.",!cleanupError);
}
async function review(id,status,reason=""){
 if(!admin)return;
 const r=records.find(x=>x.id===id);
 if(!r||r.status!=="pendente")return notice("Solicitação não está mais pendente.");
 const clean=reason.trim();
 if(status==="correcao"&&!clean){byId("reviewReason")?.focus();return notice("Informe o motivo da correção antes de devolver a evidência.");}
 if(status==="aprovado"&&!confirm("Aprovar a solicitação após conferir as fotos e informações?"))return;
 const payload={status,reviewer_id:user.id,reviewed_at:new Date().toISOString(),review_reason:status==="correcao"?clean:null};
 const {data,error}=await db.from("evidence").update(payload).eq("id",id).eq("status","pendente").select("id");
 if(error)return notice("Não foi possível salvar. Confira se a Etapa 7 foi executada no Supabase. "+error.message);
 if(!data?.length)return notice("Solicitação já foi avaliada por outra pessoa. Atualize os relatórios.");
 await open("relatorios");
 notice(status==="aprovado"?"Solicitação aprovada.":"Correção solicitada com o motivo registrado para a analista.",true);
}
document.getElementById("mobileMenu").onclick=()=>document.querySelector(".sidebar").classList.toggle("open");
top();open("dashboard");
})();
