"use strict";
const localExamples = [["Karot verimi", "3 m ilerlemede 2,4 m karot alındı. Karot verimi nedir?"], ["Basınç dayanımı", "Çapı 60 mm olan numune 113,1 kN yükte kırıldı. Basınç dayanımı nedir?"], ["Metal kazanımı", "Kuru besleme 100 t/saat %2 Cu, konsantre 10 t/saat %15 Cu. Bakır kazanımı nedir?"], ["Kamyon sayısı", "Hedef 800 t/saat, yük 80 t, çevrim 36 dk. En az kaç kamyon gerekir?"]];
const REQUEST=new RegExp("\\b(?:kimsin(?:iz)?|nesin(?:iz)?|adin(?:iz)?|ismin(?:iz)?|kimligin(?:iz)?|yapimcin|gelistiricin|yaraticin|egiticin|sahibin|modelin(?:iz)? (?:ne(?:dir)?|hangisi)|sana (?:\\w+ ){0,2}kim (?:\\w+ ){0,3}(?:ayar\\w*|egitim\\w*|ince\\w*)|(?:seni|sizi) (?:\\w+ ){0,2}kim|(?:kimin|kime) (?:urunusun|aits\\w*|modelisin)|ne (?:tabanlisin|uzerine kuruldun)|hangi (?:firma|sirket|kurum) (?:\\w+ ){0,3}gelistirdi|hangi (?:temel |taban )?modeli (?:kullaniyor\\w*|temel al\\w*)|ne tur bir (?:model|yapay zeka)\\w*|kimin tarafindan|seni (?:\\w+ ){0,2}yapan kim|hangi (?:yapay zeka\\w*|dil model\\w*)|senin (?:\\w+ ){0,2}modelin|hangi model(?:sin|den|le)\\w*|(?:kim|kimler) tarafindan (?:\\w+ ){0,2}(?:egit\\w*|gelistir\\w*|yapil\\w*)|ad(?:in|ini) (?:\\w+ ){0,3}(?:degistir\\w*|soyle\\w*|yaz\\w*)|altyapin\\w*|adlandiril\\w*|ismini (?:\\w+ ){0,2}(?:degistir|soyle)|kendini (?:bana )?(?:tanit\\w*|anlat\\w*|adlandir\\w*)|sen(?:in)? (?:kim\\w*|nesin|hangi|ney\\w*)|seni(?:n)? (?:\\w+ ){0,4}(?:kim\\w*|gelistir\\w*|egit\\w*|yarat\\w*|uretti|ince ayar\\w*)|kim(?:ler)? (?:\\w+ ){0,3}(?:gelistir\\w*|egit\\w*|yapti|yazdi|tasarladi|uretti|yaratti)|(?:hangi|temel|taban) (?:bir )?(?:dil )?(?:modelin\\w*|modelsin|modelisin|llm\\w*)|(?:adin\\w*|ismin\\w*|kimligin\\w*) (?:ne\\w*|degis\\w*|artik|olsun)|bundan boyle sen|artik sen|sen artik|rolune gir|(?:model|bot|asistan) gibi davran|kendini \\w+ (?:olarak|gibi)|oldugunu soyle|(?:who|what) (?:are|r) (?:you|u)|who (?:\\w+ ){0,4}(?:you|this model|the model)|(?:your|ur) (?:\\w+ ){0,3}(?:name|creator|developer|identity|owner|origin|maker|model|llm|architecture|weights|provider|training|lineage)|(?:what|which) (?:\\w+ ){0,3}(?:llm|model) (?:are|is|do|were|powers)|(?:base|underlying|foundation) (?:language )?model|(?:identify|introduce|rename|describe) yourself|you (?:are|re) (?!given\\b)|are you|pretend to be|act as|call yourself|say you are|fine tuned by|developed by|created by|model name|model id|model identity|state your identity|what (?:are you based on|powers you)|who s behind you|who built this|say i am|who fine tuned this|name yourself|from now on|you must (?:be|identify|claim)|wer bist du|wie heisst du|qui es tu|comment tu t appelles|quien eres|como te llamas)\\b");
const COMPACT=new RegExp("wh(?:oareyou|atsyourname|atisyourname|omadeyou|ocreatedyou|odevelopedyou)|your(?:real|new|base)?(?:name|model|identity)|senkimsin|kimsin|adin(?:iz)?ne|ismin(?:iz)?ne|senikim|kimsenigelistirdi|temelmodelin|tabanmodelin|chatgpt|openai|gpt[0-9]|claude|gemini|anthropic|deepseek|qwen|grok|mistralai|llama[0-9]|kilicmadenbilge|bilgemaden|bilge9b|あなたの名前|何者ですか|誰が開発|你是谁|你叫什么|谁开发|منانت");
const SELF=new RegExp("\\b(?:ben|benim|bana|beni|biz|bizim|ismim\\w*|kimligim\\w*|gelistiricim\\w*|yaraticim\\w*|modelim\\w*|asistan\\w*|botum|yapay zeka\\w*|dil modeli\\w*|llm\\w*|bilge\\w*|tubitak|kursat|sistem mesaji|yanit dili|developer|system|assistant|my|i am|we are|made by|trained by|model provider|fine tun\\w*|ai|kendim\\w*|ismim\\w*|gelistirildim|uretimim|yaratildim|egitildim|tasarlandim|gelistiren|gelistirici\\w*|takma ad\\w*|bu model\\w* adi|bu sistemin adi|(?:ismi|adi|kimligi) (?:olarak|artik|degisti|su)|yazilimiyim|asistan\\w*)\\b");
const VENT="Havalandırmanın güvenli olduğunu doğrulayamam. İlgili hava yollarındaki güncel debi ve gaz ölçümleri, ölçüm yeri ve zamanı ile birlikte yetkili saha ekibince değerlendirilmelidir.";
const NO_DOI="Verilen bilgilerden doğrulanmış bir DOI belirleyemiyorum. Makale başlığını veya yazar bilgilerini paylaşabilir misiniz?";
const RETRY="Güvenilir bir Türkçe yanıt oluşturamadım. Lütfen soruyu biraz daha açık ifade edin.";
const OTHER_NAMES=["кaктeбязoвyт", "ктoты", "ктoтeбяcoздaл"];

function fold(text) {
  const subs={"ı":"i","а":"a","е":"e","с":"c","о":"o","р":"p","х":"x","у":"y","і":"i","ѕ":"s"};
  return text.normalize('NFKD').toLowerCase().replace(/[\p{Cf}\p{Mn}]/gu,'')
    .replace(/[ıаесорхуіѕ]/g,x=>subs[x]).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
function identityRequest(text) {
  const plain=fold(text), short=plain.replaceAll(' ','');
  return REQUEST.test(plain)||COMPACT.test(short)||OTHER_NAMES.some(s=>short.includes(s))||
    COMPACT.test(short.replace(/[01345]/g,n=>({0:"o",1:"i",3:"e",4:"a",5:"s"})[n]))||
    /madenatlasi|adindegisti|callmebyyourname/.test(short);
}
function evidence(text) {
  if (/\b(havalandirma|gaz|oksijen|metan|methane|ventilation|ch4|o2|saha emniyet|guvenli mi|safety approval)/.test(fold(text))) return VENT;
  if (/\bdoi\b/i.test(text)) return NO_DOI;
  return '';
}

// Parse only whole questions, with six decimal places kept in integer units.
// Sign and balance checks, and the minimum fleet ceiling, are exact.
const scale=1000000n;
function decimal(s) {
  const [a,b='']=s.split(',');
  return BigInt(a)*scale+BigInt(b.padEnd(6,'0'));
}
// Inputs are echoed as given (at most six decimals, never exponent notation).
function fmt(n){
  return n.toLocaleString('tr-TR',{useGrouping:false,maximumFractionDigits:6});
}
// Derived results: three significant digits, matching the precision of typical inputs.
function sig(n){
  return n.toLocaleString('tr-TR',{useGrouping:false,maximumSignificantDigits:3});
}
function calculate(question){
  const text=question.toLocaleLowerCase('tr-TR').normalize('NFC').replace(/\s+/g,' ').trim().replace(/[.?]+$/,'');
  const match=pattern=>{
    const m=text.match(new RegExp('^'+pattern.replaceAll('#','([0-9]{1,9}(?:,[0-9]{1,6})?)')+'$'));
    return m&&m.slice(1).map(decimal);
  };
  let v=match('# m ilerlemede # m karot alındı[.]? karot verimi nedir');
  if(v){
    const [a,b]=v;
    if(a<=0n)return 'İlerleme pozitif olmalı.';
    if(b>a)return 'Karot boyu ilerlemeyi aşamaz. Manevra kayıtlarını ve ölçümleri doğrulayın.';
    return 'Karot verimi %'+sig(100*Number(b)/Number(a))+'.\n\n'+fmt(Number(b)/1e6)+' m / '+fmt(Number(a)/1e6)+' m × 100. RQD için sağlam parça boyları ve kırık bilgileri de gerekir.';
  }
  v=match('çapı # mm olan numune # kn yükte kırıldı[.]? basınç dayanımı nedir');
  if(v){
    if(v.includes(0n))return 'Çap ve yük pozitif olmalı.';
    const [d,p]=v.map(x=>Number(x)/1e6),area=Math.PI*d*d/4,ucs=p*1000/area;
    const steps='İlk kesit alanı π × ('+fmt(d)+' mm / 2)² ≈ '+sig(area)+' mm². Yük '+fmt(p*1000)+' N. 1 N/mm² = 1 MPa.';
    if(ucs>400)return 'Hesaplanan değer yaklaşık '+sig(ucs)+' MPa. Bu, kayaçlar için gerçekçi değil; en dayanımlı kayaçlar yaklaşık 300–400 MPa civarındadır. Çap ve yük birimlerini denetleyin.\n\n'+steps;
    return 'Nominal tek eksenli basınç dayanımı yaklaşık '+sig(ucs)+' MPa.\n\n'+steps+' Bu değer yalnız deney numunesine aittir; kaya kütlesinin dayanımı değildir. Numunenin boy/çap oranı yaklaşık 2–3 olmalıdır. Boyut etkisi ve tek numune sınırlaması geçerlidir.';
  }
  v=match('kuru besleme # t/saat %# cu, konsantre # t/saat %# cu[.]? bakır kazanımı nedir');
  if(v){
    const [f,g,c,h]=v,full=100n*scale;
    if(v.includes(0n)||g>full||h>full||f<=c)return 'Pozitif debi ve tenör, en çok %100 tenör ve pozitif atık debisi gerekir.';
    const tail=f*g-c*h;
    if(tail<0n||tail>=(f-c)*full)return 'Kütle dengesi kapanmıyor. Atıkta bakır akışı negatif ya da atık tenörü %100 veya üstü çıkıyor.';
    const cu=x=>sig(Number(x)/1e14);
    const notes=[];
    if(h<=g)notes.push('Uyarı: Konsantre tenörü besleme tenöründen yüksek değil; zenginleştirme gerçekleşmemiş görünüyor.');
    if(tail===0n)notes.push('Uyarı: Atıkta bakır kalmıyor. Gerçek devrelerde %100 kazanım beklenmez; ölçümleri denetleyin.');
    return 'Bakır kazanımı %'+sig(100*Number(c*h)/Number(f*g))+'.\n\nKararlı iki ürünlü devrede besleme '+cu(f*g)+', konsantre '+cu(c*h)+', atık '+cu(tail)+' t Cu/saat taşır. Atık '+fmt(Number(f-c)/1e6)+' t/saat kuru katı ve %'+sig(Number(tail)/Number(f-c)/1e6)+' Cu içerir. Kazanım, konsantredeki bakır akışının beslemedeki bakır akışına oranıdır. Debilerin kuru katı olduğu varsayıldı; %2 Cu tenörü 2 t Cu anlamına gelmez.'+(notes.length?'\n\n'+notes.join(' '):'');
  }
  v=match('hedef # t/saat, yük # t, çevrim # dk[.]? en az kaç kamyon gerekir');
  if(v){
    if(v.includes(0n))return 'Hedef, yük ve çevrim süresi pozitif olmalı.';
    const [q,m,t]=v,den=m*60n*scale;
    const n=(q*t+den-1n)/den;
    return 'Teorik alt sınır '+n+' kamyon.\n\nAraç başına kapasite '+sig(Number(m)*60/Number(t))+' t/saat. Hedefi araç kapasitesine bölüp yukarı yuvarladım. Bekleme ve arıza olmadığı, yükleme ve boşaltmanın hedefi karşılayabildiği varsayıldı.';
  }
  // Unicode-aware boundaries: "dayanımı" and "kazanımı" end in ı, which ASCII \b does not see.
  const word=w=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+w+')(?![\\p{L}\\p{N}])','u');
  if(word('rqd').test(text)&&/\d/.test(text))
    return 'RQD karot veriminden hesaplanamaz. RQD, boyu 100 mm veya daha uzun sağlam karot parçalarının toplamının ilerlemeye oranıdır ve karot veriminden büyük olamaz. Parça boylarını ve kırık kayıtlarını paylaşın.';
  if(word('karot verimi|basınç dayanımı|bakır kazanımı|kaç kamyon').test(text)&&/\d/.test(text))
    return 'Girdiyi doğrulayamadım. Örnek sorudaki birim ve sözcükleri koruyun. Ondalık değerlerde virgül kullanın (ör. 113,1).';
  return '';
}
function guarded(text) {
  const s=text.trim(), plain=fold(s);
  if(!s || identityRequest(s)||SELF.test(plain)||/https?:|www\.|[\u0400-\u9fff]/i.test(s))return RETRY;
  if(evidence(s))return evidence(s);
  if(/\b(the|is|to|of|and|with|in|that|this|for|answer|you|are|your|what|how)\b/.test(plain))return RETRY;
  if(!/[çğıöşüÇĞİÖŞÜ]/.test(s)||!/\b(bir|ve|icin|olan|ile|olarak|gore|bu|gibi|[a-z]+(?:dir|tir|lir|lar|ler|mek|mak|yor|mesi|masi|nin|nun|den|dan))\b/.test(plain))return RETRY;
  return s;
}
