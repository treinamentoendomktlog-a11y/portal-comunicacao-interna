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
["relatorios","▥","Relatórios"]
];
const nav=document.getElementById("nav"), main=document.getElementById("content"), title=document.getElementById("pageTitle");
let units=[],records=[],actions=[],myUnitIds=[],route="dashboard";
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
const [u,a,e,p]=await Promise.all([
db.from("units").select("id,code").order("code"),
db.from("actions").select("id,title,category,begins_on,ends_on,deadline").order("begins_on",{ascending:false}),
db.from("evidence").select("id,action_id,unit_id,author_id,kind,performed_on,reference_month,fortnight,professional_category,recognized_years,participants,notes,status,created_at").order("created_at",{ascending:false}).limit(500),
db.from("profile_units").select("unit_id").eq("user_id",user.id)
]);
if(u.error||a.error||e.error||p.error)throw new Error("Não foi possível carregar os dados. Confira se a etapa 2 do banco foi executada e se seu perfil tem acesso.");
units=u.data||[];actions=a.data||[];records=e.data||[];myUnitIds=(p.data||[]).map(x=>x.unit_id);
}
function head(t,s){return '<div class="section-head"><div><h2>'+t+'</h2>'+(s?'<p class="helper">'+s+'</p>':"")+'</div></div>';}
function dashboard(){
const n=key=>records.filter(r=>r.kind===key).length;
const pending=records.filter(r=>r.status==="pendente").length;
const cards=[["▤","Murais registrados",n("mural")],["▦","Ações cadastradas",actions.length],["◆","Tempo de Casa",n("tempo_de_casa")],["◷","Aguardando aprovação",pending]];
return '<div class="hero"><div><p class="eyebrow" style="color:#bcd6ff">BEM-VINDAS AO PORTAL</p><h2>Conexão, reconhecimento e resultados.</h2><p>Registre as ações e acompanhe as evidências de Comunicação Interna.</p></div><div class="orb">✦</div></div>'+
'<div class="grid four">'+cards.map(c=>card('<div class="metric-card"><span class="symbol">'+c[0]+'</span><p class="muted">'+c[1]+'</p><div class="metric">'+c[2]+'</div><small>Dados do portal</small></div>')).join("")+'</div>'+
head("Últimas entregas",admin?"Visão de todas as unidades":"Registros das suas unidades")+list(records.slice(0,8));
}
function list(rows,review=false){
if(!rows.length)return card('<div class="empty">Nenhuma evidência registrada ainda.</div>');
return card('<div class="table-scroll"><table class="rows"><thead><tr><th>Unidade</th><th>Registro</th><th>Data</th><th>Status</th>'+(review?"<th>Validação</th>":"")+'</tr></thead><tbody>'+
rows.map(r=>'<tr><td>'+enc(unitName(r.unit_id))+'</td><td>'+enc(({mural:"Mural "+r.fortnight+"ª quinzena",profissional:r.professional_category||"Dia do Profissional",tempo_de_casa:"Tempo de Casa • "+(r.recognized_years||"")+" anos",outras:"Ação interna"})[r.kind]||"Ação")+'</td><td>'+enc(r.performed_on||"—")+'</td><td>'+pill(r.status)+'</td>'+(review?'<td>'+(r.status==="pendente"?'<button class="mini-button" data-review="'+enc(r.id)+'" data-status="aprovado">Aprovar</button> <button class="mini-button muted-button" data-review="'+enc(r.id)+'" data-status="correcao">Solicitar correção</button>':'—')+'</td>':"")+'</tr>').join("")+'</tbody></table></div>');
}
function evidenceForm(kind){
const labels={mural:"Atualização quinzenal do mural",profissional:"Dia do Profissional",tempo_de_casa:"Tempo de Casa",outras:"Ação interna"};
const typeOptions=kind==="profissional"?'<label for="profession">Profissão homenageada</label><input id="profession" required placeholder="Ex.: Técnico de Segurança do Trabalho">':kind==="tempo_de_casa"?'<label for="years">Anos de reconhecimento</label><select id="years" required>'+[2,5,10,15,20,25,30,35,40,45,50].map(n=>'<option value="'+n+'">'+n+' anos</option>').join("")+'</select>':"";
const muralFields=kind==="mural"?'<label for="month">Mês de referência</label><input id="month" type="month" value="'+today().slice(0,7)+'" required><label for="fortnight">Quinzena</label><select id="fortnight"><option value="1">1ª quinzena</option><option value="2">2ª quinzena</option></select>':"";
const actionOption=kind==="outras"?'<label for="action">Ação cadastrada no calendário</label><select id="action" required><option value="">Selecione</option>'+actions.map(a=>'<option value="'+enc(a.id)+'">'+enc(a.title)+'</option>').join("")+'</select>':"";
return card('<h2>'+labels[kind]+'</h2><p class="helper">Os registros enviados ficam pendentes até a validação da administração. Cada unidade terá uma entrega ativa por quinzena.</p><form id="evidenceForm" class="vertical-form">'+unitSelect()+muralFields+typeOptions+actionOption+field("Data da realização","performed","date",'value="'+today()+'" required')+(kind==="mural"?"":field("Número de participantes ou homenageados","participants","number",'min="0"'))+'<label for="notes">Observações</label><textarea id="notes" placeholder="Descreva a ação ou atualização" rows="3"></textarea><label for="photos">Fotos da evidência (até 5 imagens de 10 MB)</label><input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required><button class="btn" type="submit" id="sendEvidence">Enviar para aprovação</button></form>');
}
function calendar(){
const rendered=actions.length?actions.map(a=>'<div class="action-card"><span class="symbol">▦</span><h3>'+enc(a.title)+'</h3><p>'+enc(a.category)+' • '+enc(a.begins_on||"Sem data")+' a '+enc(a.ends_on||a.begins_on||"Sem data")+'</p><p>Prazo de evidências: '+enc(a.deadline||"Não definido")+'</p></div>').join(""):'<div class="empty">Nenhuma ação cadastrada.</div>';
const editor=admin?head("Cadastrar ação","Somente a administração regional pode definir as ações e os períodos.")+card('<form id="actionForm" class="vertical-form">'+field("Nome da ação","actionTitle","text","required")+'<label for="category">Categoria</label><select id="category"><option value="calendario">Campanha / calendário</option><option value="profissional">Dia do Profissional</option><option value="tempo_de_casa">Tempo de Casa</option><option value="outras">Ação interna</option><option value="mural">Mural</option></select>'+field("Início","start","date","required")+field("Término","end","date","required")+field("Prazo de evidência","deadline","date")+'<button class="btn" type="submit">Cadastrar ação</button></form>'):"";
return head("Calendário de ações","Campanhas planejadas e prazos definidos pela administração.")+'<div class="actions">'+rendered+'</div>'+editor;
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
function reports(){
const rows=records.filter(r=>r.status==="pendente");
return head("Validação das evidências",admin?"Aprove ou solicite correção.":"Acompanhe o andamento das suas entregas.")+list(admin?rows:records,admin);
}
async function open(id){
route=id;title.textContent=sections.find(x=>x[0]===id)?.[2]||"Dashboard regional";
document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
try{await refresh();const html=({dashboard,calendario:calendar,evidencias:gallery,relatorios:reports}[id]?.()||evidenceForm(({murais:"mural",profissionais:"profissional",tempo:"tempo_de_casa",acoes:"outras"})[id]||"mural"));panel(html);setup();if(id==="evidencias")void loadGallery();}catch(e){panel(card('<div class="notice">'+enc(e.message)+'</div>'));}
document.querySelector(".sidebar").classList.remove("open");
}
function setup(){
const form=byId("evidenceForm");if(form)form.onsubmit=submitEvidence;
const actionForm=byId("actionForm");if(actionForm)actionForm.onsubmit=submitAction;
document.querySelectorAll("[data-review]").forEach(b=>b.onclick=()=>review(b.dataset.review,b.dataset.status));
}
async function submitAction(event){
event.preventDefault();if(!admin)return notice("Somente administradores podem cadastrar ações.");
const payload={title:byId("actionTitle").value.trim(),category:byId("category").value,begins_on:byId("start").value,ends_on:byId("end").value,deadline:byId("deadline").value||null,created_by:user.id};
if(payload.ends_on<payload.begins_on)return notice("O término não pode ser anterior ao início.");
const {error}=await db.from("actions").insert(payload);
if(error)return notice("Não foi possível cadastrar: "+error.message);
await open("calendario");notice("Ação cadastrada com sucesso.",true);
}
async function submitEvidence(event){
event.preventDefault();const btn=byId("sendEvidence");btn.disabled=true;btn.textContent="Enviando...";
const kind={murais:"mural",profissionais:"profissional",tempo:"tempo_de_casa",acoes:"outras"}[route];
let evidenceId=null;
try{
const unitId=byId("unit").value, files=Array.from(byId("photos").files||[]);
if(!unitId||!files.length||files.length>5)throw Error("Selecione uma unidade e de 1 a 5 fotografias.");
if(files.some(f=>!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>10*1024*1024))throw Error("Aceitamos apenas JPG, PNG ou WebP de até 10 MB por foto.");
const payload={unit_id:unitId,author_id:user.id,kind,performed_on:byId("performed").value,notes:byId("notes").value||null,status:"pendente",participants:byId("participants")?.value?Number(byId("participants").value):null};
if(kind==="mural"){payload.fortnight=Number(byId("fortnight").value);payload.reference_month=byId("month").value+"-01";
const exists=records.some(r=>r.kind==="mural"&&r.unit_id===unitId&&r.reference_month===payload.reference_month&&r.fortnight===payload.fortnight&&["pendente","aprovado"].includes(r.status));
if(exists)throw Error("Já existe uma atualização ativa dessa quinzena para esta filial.");
}
if(kind==="profissional")payload.professional_category=byId("profession").value.trim();
if(kind==="tempo_de_casa")payload.recognized_years=Number(byId("years").value);
if(kind==="outras")payload.action_id=byId("action").value;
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
await open(route);notice("Registro e fotos enviados! Aguardando aprovação.",true);
}catch(error){notice((evidenceId?"O registro foi criado, mas uma foto não foi concluída. Informe a administração. ":"")+error.message);btn.disabled=false;btn.textContent="Enviar para aprovação";}
}
async function review(id,status){
if(!admin)return;
if(!confirm(status==="aprovado"?"Aprovar esta entrega?":"Solicitar correção desta entrega?"))return;
const {error}=await db.from("evidence").update({status,reviewer_id:user.id,reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pendente");
if(error)return notice(error.message);
await open("relatorios");notice(status==="aprovado"?"Entrega aprovada.":"Correção solicitada.",true);
}
document.getElementById("mobileMenu").onclick=()=>document.querySelector(".sidebar").classList.toggle("open");
top();open("dashboard");
})();
