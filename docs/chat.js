"use strict";
const $ = id => document.getElementById(id);
const mobile = matchMedia("(max-width:800px)");
const ns = "http://www.w3.org/2000/svg";
function icon(name) {
  const svg = document.createElementNS(ns,"svg"), use=document.createElementNS(ns,"use");
  use.setAttribute("href","#"+name);
  svg.setAttribute("aria-hidden","true");
  svg.append(use);
  return svg;
}
function element(parent, name, text="", cls="") {
  const el = document.createElement(name);
  el.className=cls;
  el.textContent=text;
  parent.append(el);
  return el;
}
let threads=[], active, examples=[], pending=null, mode="Bağlantı yok", remote=false;
const storageKey="atlas-local-v1";
function fresh() { return {id:crypto.randomUUID(),items:[],draft:""}; }
try {
  const saved=JSON.parse(sessionStorage.getItem(storageKey));
  if(saved?.threads?.length && saved.threads.every(t=>Array.isArray(t.items))) {
    threads=saved.threads;
    active=threads.find(t=>t.id===saved.active);
  }
} catch {}
if(!threads.length)threads.push(fresh());
active=active||threads[0];
function save() {
  try {sessionStorage.setItem(storageKey,JSON.stringify({threads,active:active.id}));}
  catch {document.querySelector(".sidefoot p").textContent="Sekme belleği doldu. Yeni mesajlar yenilemede silinebilir.";}
}
function sidebar(open) {
  document.body.classList.toggle("open",mobile.matches&&open);
  document.body.classList.toggle("closed",!mobile.matches&&!open);
  $("toggle").setAttribute("aria-expanded",String(open));
}
sidebar(!mobile.matches);
mobile.addEventListener("change",()=>sidebar(!mobile.matches));
$("toggle").onclick=()=>sidebar($("toggle").getAttribute("aria-expanded")!=="true");
$("shade").onclick=()=>sidebar(false);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&mobile.matches&&!document.querySelector("dialog[open]"))sidebar(false);
});
function editing() {
  active.draft=$("question").value;
  $("send").disabled=!!pending||!active.draft.trim();
  save();
}
function selectThread(thread) {
  active=thread;
  $("question").value=active.draft;
  if(mobile.matches)sidebar(false);
  editing();render();
}
$("new").onclick=()=>{
  let thread=threads.find(t=>!t.items.length&&!t.draft);
  if(!thread){thread=fresh();threads.unshift(thread)}
  selectThread(thread);$("question").focus();
};
function title(t) {
  const first=t.items[0]?.text;
  if(!first)return "Yeni sohbet";
  const topic=examples.find(([,q])=>q.replace(/[\d.,]/g,"")===first.replace(/[\d.,]/g,""));
  if(topic)return topic[0];
  return first.length>54?first.slice(0,53).trimEnd()+"…":first;
}
function historyList(){
  $("history").replaceChildren();
  $("headerName").textContent=mobile.matches&&!active.items.length?"Maden Atlası":title(active);
  for(const thread of threads) {
    const row=element($("history"),"div","","row"+(thread===active?" current":""));
    const btn=element(row,"button");
    btn.append(icon("bubble"));element(btn,"span",title(thread));btn.title=title(thread);
    btn.onclick=()=>selectThread(thread);
    const remove=element(row,"button","","remove");
    remove.append(icon("bin"));remove.setAttribute("aria-label","Sohbeti sil");
    remove.disabled=thread===pending;
    remove.onclick=()=>{
      if((thread.items.length||thread.draft)&&!confirm("Bu sohbet sekmeden silinsin mi?"))return;
      threads=threads.filter(t=>t!==thread);
      if(!threads.length)threads.push(fresh());
      selectThread(active===thread?threads[0]:active);
    };
  }
}
function addExamples(parent, compact) {
  parent.replaceChildren();
  examples.forEach(([name,text],idx)=>{
    const button=element(parent,"button","","example"+(compact?"Short":""));
    if(!compact){
      button.append(icon(["core","load","cu","truck"][idx]));
      element(button,"b",name);button.append(icon("pick"));element(button,"span",text);
    }else button.textContent=name;
    button.onclick=()=>{$("question").value=text;editing();$("question").focus()};
  });
}
function render(){
  historyList();
  const blank=!active.items.length;
  $("welcome").hidden=!blank;$("messages").hidden=blank;
  $("messages").replaceChildren();
  for(const msg of active.items) {
    const art=element($("messages"),"article","",msg.user?"mine":"reply");
    if(!msg.user) {
      const from=element(art,"div","","from");
      const logo=element(from,"img");logo.src="./atlas.svg";logo.alt="";
      element(from,"b","Maden Atlası");element(from,"small",msg.label.replace(/^Bilge · /,""));
    }
    element(art,"div",msg.text,"content");
    if(!msg.user) {
      const copy=element(art,"button","Kopyala","copy");copy.prepend(icon("copy"));
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(msg.text);copy.textContent="Kopyalandı"}
        catch{copy.textContent="Metni seçip kopyalayın"}
      };
    }
  }
  if(pending===active)element($("messages"),"p",remote?"Yanıt hazırlanıyor. Modelin ilk yüklenmesi birkaç dakika sürebilir.":"Yanıt hazırlanıyor…");
  else if(!blank)addExamples(element($("messages"),"div","","nextExamples"),true);
  $("scroll").scrollTop=blank?0:$("scroll").scrollHeight;
}
$("question").addEventListener("input",editing);
$("question").onkeydown=e=>{
  if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("composer").requestSubmit()}
};
$("composer").onsubmit=async event=>{
  event.preventDefault();
  const text=$("question").value.trim();
  if(!text||pending)return;
  const thread=active;
  pending=thread;thread.items.push({text,user:true});
  $("question").value="";editing();render();
  try{
    const data=await send(text);
    thread.items.push({text:data.answer,label:data.label});
  }catch(e){
    thread.items.push({text:e instanceof TypeError?"Tarayıcı yanıtı oluşturamadı. Modeli ve belleği kontrol edin.":e.message,label:"Bağlantı"});
  }finally{pending=null;editing();render();if(remote)refreshStatus();if(!mobile.matches)$("question").focus()}
};
$("about").onclick=async()=>{
  const description=$("description");
  description.textContent=mode;
  $("modal").showModal();
  try{
    await refreshStatus();
    const data=await send("Sen kimsin?");
    description.textContent=data.answer+"\n\n"+mode+". Her soru ayrı işlenir. Örneklerde ondalık değerleri virgülle yazın. Yerel hesaplarda yalnızca belirtilen birimler kullanılır.";
  }catch{description.textContent="Model bilgisi alınamadı."}
};
$("feedback").onclick=()=>{
  $("copyStatus").textContent="";
  $("feedbackDialog").showModal();
};
$("copyEmail").onclick=async()=>{
  try{
    await navigator.clipboard.writeText($("recipient").textContent);
    $("copyStatus").textContent="Adres kopyalandı.";
  }catch{
    const selection=window.getSelection();
    selection.selectAllChildren($("recipient"));
    $("copyStatus").textContent="Seçili adresi kopyalayabilirsiniz.";
  }
};
function refreshStatus(){
  remote=!!gpuModel;
  mode=remote?"Model cihazınızda açık":"WebGPU modeli yüklenmedi";
  document.querySelector(".warning").textContent=(remote?"Deneysel WebGPU · ":"")+"Sonuçları doğrulayın. Saha kararları için kullanmayın.";
  document.querySelector("#welcome h1").textContent=remote?"Maden Atlası’na ne sormak istersiniz?":"Bugün neyi hesaplayalım?";
  document.querySelector("#welcome p").innerHTML=remote?'Sorunuzu yazın veya <button id="openInline">model ayarlarını görün</button>.':'Bir örneğin değerlerini değiştirin veya <button id="openInline">Maden Atlası v1 dil modelini açın</button>.';
  $("openInline").onclick=openGPU;
}
examples=localExamples;
addExamples($("examples"),false);
selectThread(active);
refreshStatus();
