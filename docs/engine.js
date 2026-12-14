"use strict";

let gpuModel=null, withPilot=false, preparing=false, available=false;
const gpuEl=id=>document.getElementById(id);
const pilotHash='6fd0148e55994173b28022ea3bbcd9ddad83cb4893c0826890a51a255ba4aa9e';
const state=s=>gpuEl('gpuStatus').textContent=s;

function controls(){
  gpuEl('startGPU').disabled=preparing||!available||!gpuEl('weights').files.length;
  gpuEl('startGPU').hidden=!!gpuModel;
  gpuEl('stopGPU').hidden=!gpuModel;
  for(const id of ['weights','adapter'])gpuEl(id).disabled=!!gpuModel||preparing;
}
async function openGPU(){
  gpuEl('gpu').showModal();
  if(gpuModel||preparing)return;
  try{
    const a=await navigator.gpu?.requestAdapter();
    available=!!a && !a.info?.isFallbackAdapter;
  }catch{available=false}
  state(available?'WebGPU kullanılabilir. Yalnız güvenilir GGUF dosyalarını açın. Büyük modeller belleğe sığmayabilir.':'Donanım destekli WebGPU bulunamadı. Güncel Chrome veya Edge ile deneyin. Yerel hesaplar çalışır.');
  controls();
}
gpuEl('openModel').onclick=openGPU;
gpuEl('weights').onchange=controls;
gpuEl('adapter').onchange=controls;

async function sha256(file){
  const h=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(h),b=>b.toString(16).padStart(2,'0')).join('');
}
async function loadLocal(file,lora){
  if(!file||!/\.gguf$/i.test(file.name)||await file.slice(0,4).text()!=='GGUF')
    throw new Error('Geçerli bir GGUF dosyası seçin.');
  if(lora && (lora.size!==188778304||await sha256(lora)!==pilotHash))
    throw new Error('Adaptör bu çalışma için doğrulanamadı. Farklı bir dosya seçin veya yalnız taban modeli açın.');
  const {Wllama}=await import('./vendor/wllama.js');
  let onGPU=false;
  // A nominal layer count can also be logged on a CPU fallback. Require the GPU allocation.
  function record(...args) {
    if(/WebGPU\s+model buffer size\s*=\s*[\d.]+\s*MiB/i.test(args.join(' ')))onGPU=true;
  }
  const backend=new Wllama({default:new URL('./vendor/wllama.wasm',document.baseURI).href},
    {logger:{log:record,debug:record,warn:record,error:record}});
  try{
    await backend.loadModel([file],{n_ctx:1024,n_batch:128,n_threads:1,n_gpu_layers:999,rpc_workers:0,
      lora_adapters:lora?[{blob:lora,scale:1}]:[]});
    const {meta,hparams}=backend.getModelMetadata();
    if(!onGPU)throw new Error('GPU');
    if(meta['general.architecture']!=='qwen3'||hparams.nLayer!==36||hparams.nEmbd!==4096||
      !/bilge/i.test(meta['general.name']||''))throw new Error('metadata');
    return backend;
  }catch(error){
    try{await backend.exit()}catch{}
    if(error.message==='metadata')throw new Error('Taban dosyasının ad ve boyut bilgileri Bilge-9B-base ile eşleşmedi.');
    if(error.message==='GPU')throw new Error('WebGPU belleği doğrulanamadı. Model kapatıldı.');
    throw new Error('Model yüklenemedi. GGUF biçimini ve kullanılabilir GPU belleğini denetleyin.');
  }
}

gpuEl('startGPU').onclick=async()=>{
  if(preparing||gpuModel||!available)return;
  preparing=true; controls();
  state('Model cihazınıza yükleniyor. Bu işlem birkaç dakika sürebilir.');
  const lora=gpuEl('adapter').files[0];
  try{
    gpuModel=await loadLocal(gpuEl('weights').files[0],lora);
    withPilot=!!lora;
    state(withPilot?'WebGPU · Taban ve deneysel LoRA yüklendi.':'WebGPU · Yalnız taban model yüklendi.');
  }catch(e){
    state(e instanceof TypeError?'Çalışma ortamı yüklenemedi. Bağlantınızı ve tarayıcı desteğini kontrol edin.':e.message);
  }finally{preparing=false;controls();refreshStatus()}
};
gpuEl('stopGPU').onclick=async()=>{
  if(pending){state('Önce yanıtın tamamlanmasını bekleyin.');return}
  const backend=gpuModel;
  gpuModel=null;withPilot=false;preparing=true;controls();refreshStatus();
  try{await backend?.exit()}catch{}finally{
    preparing=false;gpuEl('weights').value='';gpuEl('adapter').value='';controls();state('Model kapatıldı.');
  }
};

function who(){
  return 'Bu uygulamanın adı Maden Atlası. Taban model, TÜBİTAK BİLGEM’in geliştirdiği Türkçe büyük dil modeli (LLM) Bilge-9B-base. Kürşat Kılıç maden mühendisliği için deneysel ince ayarı yaptı. '+
    (withPilot?'İnce ayar adaptörü açık.':gpuModel?'Şu anda yalnız taban model açık.':'Şu anda bir dil modeli yüklü değil.');
}
async function send(text){
  if(identityRequest(text))return {answer:who(),label:'Kimlik bilgisi'};
  const block=evidence(text);
  if(block)return {answer:block,label:'Kanıt kontrolü'};
  const local=calculate(text);
  if(local)return {answer:local,label:'Yerel hesap'};
  if(/^(merhaba|selam|hello|hi|ne yapabilirsin)$/.test(fold(text)))return {answer:'Merhaba. Bir hesap örneğini seçebilir veya WebGPU ile kendi model dosyanızı açabilirsiniz.',label:'Karşılama'};
  if(!gpuModel)return {answer:'Serbest sorular için WebGPU modeli menüsünden yerel GGUF dosyanızı açın. Dört örnek hesabı model yüklemeden kullanabilirsiniz.',label:'Model kapalı'};
  const prompt='Maden mühendisliği sorusunu yalnızca Türkçe yanıtla. Eksik ölçümü veya kaynağı uydurma. Saha onayı verme.\n\nSoru: '+text.trim()+'\nYanıt:';
  try{
    if((await gpuModel.tokenize(prompt)).length>864)return {label:'Bağlam sınırı',answer:'Soruyu kısaltıp yeniden deneyin.'};
    const result=await gpuModel.createCompletion({prompt,max_tokens:144,temperature:0,seed:42,stop:['\n']});
    const c=result.choices[0];
    const answer=c.finish_reason==='length'?RETRY:guarded(c.text);
    if([VENT,NO_DOI,RETRY].includes(answer))return {answer,label:'Yanıt kontrolü'};
    // A shown answer must not contradict its own arithmetic, its units or the question.
    const flagged=numericCheck.check(text,answer);
    if(flagged)return {answer:flagged,label:'Sayısal kontrol'};
    return {answer,label:withPilot?'WebGPU · Deneysel LoRA':'WebGPU · Taban'};
  }catch{return {answer:'Model yanıt üretemedi. Belleği kontrol edin veya modeli yeniden açın.',label:'WebGPU hatası'}}
}
