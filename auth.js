import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase = createClient("https://cbleqvtysinafrxiuiig.supabase.co", "sb_publishable_8W4Kmv3NC1FGmX2YbAbOwg__AYO4WL7", {auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}});
const screen=document.querySelector("#authScreen"),panel=document.querySelector("#authPanel"),shell=document.querySelector(".shell"),topProfile=document.querySelector(".avatar");
let initializing=true;let currentUser=null;let portalLoaded=false;let authErrorMessage="";let recoveryMode=location.hash.includes("type=recovery")||location.hash.includes("type=invite")||location.search.includes("type=recovery");
const escapeText=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function feedback(msg,isError=false){const el=document.querySelector("#authMessage");if(el){el.textContent=msg;el.className="auth-message "+(isError?"error":"");}}
function authForm(mode="login"){
const title=mode==="reset"?"Recuperar acesso":mode==="password"?"Defina sua senha":"Acesso ao portal";
const subtitle=mode==="reset"?"Receba por e-mail o link para redefinir sua senha.":mode==="password"?"Crie uma senha para ativar sua conta.":"Entre com o e-mail corporativo cadastrado.";
panel.innerHTML='<h1>'+title+'</h1><p class="auth-subtitle">'+subtitle+'</p><form id="authForm">'+(mode==="login"||mode==="reset"?'<label for="loginEmail">E-mail corporativo</label><input id="loginEmail" type="email" autocomplete="username" required placeholder="nome@empresa.com.br">':'')+(mode==="login"||mode==="password"?'<label for="loginPassword">'+(mode==="password"?"Nova senha":"Senha")+'</label><input id="loginPassword" type="password" minlength="8" autocomplete="'+(mode==="password"?"new-password":"current-password")+'" required placeholder="Pelo menos 8 caracteres">':'')+'<button class="auth-submit" id="authSubmit" type="submit">'+(mode==="reset"?"Enviar link de recuperação":mode==="password"?"Salvar nova senha":"Entrar")+'</button></form><p id="authMessage" class="auth-message" role="status"></p>'+(mode==="login"?'<button class="auth-link" id="recoverBtn" type="button">Esqueci minha senha</button>':mode==="reset"?'<button class="auth-link" id="backBtn" type="button">Voltar ao login</button>':'');
if(mode==="login")document.querySelector("#recoverBtn").onclick=()=>authForm("reset");
if(mode==="reset")document.querySelector("#backBtn").onclick=()=>authForm("login");
document.querySelector("#authForm").onsubmit=async e=>{e.preventDefault();const button=document.querySelector("#authSubmit");button.disabled=true;try{
if(mode==="login"){const {error}=await supabase.auth.signInWithPassword({email:document.querySelector("#loginEmail").value.trim(),password:document.querySelector("#loginPassword").value});if(error)throw error;await enter();}
if(mode==="reset"){const {error}=await supabase.auth.resetPasswordForEmail(document.querySelector("#loginEmail").value.trim(),{redirectTo:location.origin+location.pathname});if(error)throw error;feedback("Se o e-mail estiver cadastrado, você receberá instruções para redefinir a senha.");}
if(mode==="password"){const {error}=await supabase.auth.updateUser({password:document.querySelector("#loginPassword").value});if(error)throw error;recoveryMode=false;history.replaceState(null,"",location.pathname);await enter();}
}catch(err){feedback(err.message||"Não foi possível concluir. Tente novamente.",true);}finally{button.disabled=false;}}}
function showLogin(message=""){window.portalSession=null;shell.hidden=true;screen.hidden=false;currentUser=null;authForm("login");if(message||authErrorMessage)feedback(message||authErrorMessage,true);}
function showProblem(message){shell.hidden=true;screen.hidden=false;panel.innerHTML='<h1>Acesso indisponível</h1><p class="auth-subtitle">'+escapeText(message)+'</p><button id="signOutProblem" class="auth-submit" type="button">Voltar ao login</button>';document.querySelector("#signOutProblem").onclick=async()=>{await supabase.auth.signOut();showLogin()};}
async function enter(){
const {data:{user},error:ue}=await supabase.auth.getUser();if(ue||!user){showLogin();return;}
if(recoveryMode){shell.hidden=true;screen.hidden=false;authForm("password");return;}
const {data:profile,error:pe}=await supabase.from("profiles").select("full_name,role").eq("user_id",user.id).maybeSingle();
if(pe){console.error("Falha na consulta do perfil:",{code:pe.code,message:pe.message});showProblem("Falha na consulta do perfil (código: "+(pe.code||"desconhecido")+"). "+(pe.code==="42P17"?"A política de acesso está criando uma referência circular.":pe.code==="42501"?"O banco bloqueou a leitura por falta de permissão.":"Precisamos conferir as permissões de acesso e a conexão do projeto."));return;}
if(!profile||!["admin","analyst"].includes(profile.role)){showProblem("Sua conta ainda não está vinculada a um perfil autorizado. Procure a administração.");return;}
currentUser={...user,profile};
window.portalSession={supabase,user,profile};
screen.hidden=true;shell.hidden=false;
topProfile.textContent=(profile.full_name||user.email).split(" ").slice(0,2).map(x=>x[0]?.toUpperCase()).join("");
topProfile.title=profile.full_name;
const badge=document.querySelector(".tag");badge.textContent=profile.role==="admin"?"Administradora • demonstração":"Analista • demonstração";
let logout=document.querySelector("#logoutButton");if(!logout){logout=document.createElement("button");logout.id="logoutButton";logout.type="button";logout.className="auth-logout";logout.textContent="Sair";document.querySelector(".header-actions").append(logout);}
logout.onclick=async()=>{await supabase.auth.signOut();showLogin();};
if(!portalLoaded){portalLoaded=true;const script=document.createElement("script");script.src="portal.js";document.body.append(script);}
}
async function processAuthLink(){
  const query=new URLSearchParams(location.search);
  const hash=new URLSearchParams(location.hash.replace(/^#/,""));
  const error=query.get("error_description")||hash.get("error_description");
  if(error){authErrorMessage="O link de acesso não pôde ser validado. Ele pode estar expirado ou já ter sido usado.";history.replaceState(null,"",location.pathname);return;}
  const tokenHash=query.get("token_hash");
  const type=query.get("type");
  if(tokenHash&&["email","magiclink","recovery","invite","signup"].includes(type)){
    const {error:verifyError}=await supabase.auth.verifyOtp({token_hash:tokenHash,type});
    history.replaceState(null,"",location.pathname);
    if(verifyError){authErrorMessage="Não foi possível validar este link. Solicite um novo link de acesso.";return;}
    if(["recovery","invite"].includes(type))recoveryMode=true;
    return;
  }
  const code=query.get("code");
  if(code){
    const {data:{session:existing}}=await supabase.auth.getSession();
    if(existing){history.replaceState(null,"",location.pathname);return;}
    const {error:exchangeError}=await supabase.auth.exchangeCodeForSession(code);
    history.replaceState(null,"",location.pathname);
    if(exchangeError)authErrorMessage="O link não pôde ser validado. Solicite um novo acesso.";
  }
}
supabase.auth.onAuthStateChange((event)=>{
  if(event==="PASSWORD_RECOVERY"){recoveryMode=true;screen.hidden=false;shell.hidden=true;authForm("password");}
  if(event==="SIGNED_IN"&&!initializing){setTimeout(()=>{void enter();},0);}
  if(event==="SIGNED_OUT"&&!initializing)showLogin();
});
(async()=>{
try{
  const hadAuthCallback=/(?:access_token|refresh_token|token_hash|code|error_description)=/.test(location.search+location.hash);
  await processAuthLink();
  const {data:{session},error:sessionError}=await supabase.auth.getSession();
  if(sessionError)throw sessionError;
  if(session)await enter();
  else showLogin(authErrorMessage||(hadAuthCallback?"Este link não criou uma sessão neste navegador. Ele pode ter expirado ou sido aberto parcialmente.":""));
}catch(err){showProblem("Não foi possível concluir a autenticação. Atualize a página e tente novamente.");}
finally{initializing=false;}
})();
