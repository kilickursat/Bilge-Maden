"use strict";
// Numeric consistency check for model answers. The project's training tools run the same
// rules in Python; both must give the same results on tests/answer_check_cases.json.
// R4 recomputes four calculation families from the question, R2 bounds percentages,
// R3 bounds rock strength and R1 re-evaluates every written equation with units.
// A finding replaces the whole answer, so every rule prefers silence to a doubtful
// finding. Messages never quote model text.
const numericCheck=(()=>{
const PREFIX='Sayısal kontrol: ';
const HIDDEN=' Hatalı hesap içerebileceği için model yanıtı gösterilmedi.';
const LENGTH=[0,1,0],AREA=[0,2,0],VOLUME=[0,3,0],MASS=[1,0,0],TIME=[0,0,1],RATE=[1,0,-1],
  FORCE=[1,1,-2],PRESSURE=[1,-1,-2],ENERGY=[1,2,-2],POWER=[1,2,-3],NONE=[0,0,0];
// No prototype: "constructor" in a model answer must not look like a unit.
const UNITS=Object.assign(Object.create(null),{
  'mm':[1e-3,LENGTH],'cm':[1e-2,LENGTH],'m':[1.0,LENGTH],'km':[1e3,LENGTH],
  'µm':[1e-6,LENGTH],'μm':[1e-6,LENGTH],'metre':[1.0,LENGTH],
  'milimetre':[1e-3,LENGTH],'santimetre':[1e-2,LENGTH],'kilometre':[1e3,LENGTH],
  'm2':[1.0,AREA],'mm2':[1e-6,AREA],'cm2':[1e-4,AREA],'km2':[1e6,AREA],
  'ha':[1e4,AREA],'m3':[1.0,VOLUME],'mm3':[1e-9,VOLUME],'cm3':[1e-6,VOLUME],
  'L':[1e-3,VOLUME],'lt':[1e-3,VOLUME],'litre':[1e-3,VOLUME],
  'g':[1e-3,MASS],'gr':[1e-3,MASS],'kg':[1.0,MASS],'t':[1e3,MASS],
  'ton':[1e3,MASS],'tonne':[1e3,MASS],'kt':[1e6,MASS],'Mt':[1e9,MASS],
  's':[1.0,TIME],'sn':[1.0,TIME],'saniye':[1.0,TIME],'dk':[60.0,TIME],
  'dak':[60.0,TIME],'dakika':[60.0,TIME],'min':[60.0,TIME],'h':[3600.0,TIME],
  'sa':[3600.0,TIME],'saat':[3600.0,TIME],'gün':[86400.0,TIME],
  'gun':[86400.0,TIME],'yıl':[31536000.0,TIME],'yil':[31536000.0,TIME],
  'N':[1.0,FORCE],'kN':[1e3,FORCE],'MN':[1e6,FORCE],
  'Pa':[1.0,PRESSURE],'kPa':[1e3,PRESSURE],'MPa':[1e6,PRESSURE],
  'GPa':[1e9,PRESSURE],'bar':[1e5,PRESSURE],'psi':[6894.757,PRESSURE],
  'J':[1.0,ENERGY],'kJ':[1e3,ENERGY],'MJ':[1e6,ENERGY],'Wh':[3600.0,ENERGY],
  'kWh':[3.6e6,ENERGY],'MWh':[3.6e9,ENERGY],
  'W':[1.0,POWER],'kW':[1e3,POWER],'MW':[1e6,POWER],
  'ppm':[1e-6,NONE],
});
// "Mpa" or "KN" are read; single letters and "Mt" (vs "mt") are case-sensitive, and a
// capital M is never read as milli or metre ("Mm³" is not mm³).
const LOWER=Object.create(null);
for(const k of Object.keys(UNITS))if(k.length>1&&k!=='Mt')LOWER[k.toLowerCase()]=k;
// Units this module does not convert, and function names. A value written in one, or a
// function's argument, cannot be compared, so its side of an equation is left alone.
const FOREIGN=['inc','inch','inches','in','ft','feet','foot','fit','yd','yard','mil','mile',
  'hp','bg','beygir','cfm','gpm','lb','lbs','libre','pound','oz','ons','galon',
  'gal','gallon','bbl','varil','acre','akre','donum','dekar','ksi','kip','kips',
  'psf','btu','kcal','cal','kalori','derece','rad','radyan','ppb','tl','usd',
  'dolar','eur','euro','avro','dev','devir','rpm','mesh','kgf','tf','atm','mt',
  'v','a','kv','kva','hz','ohm','volt','amper'];
const SYMBOLS=['°','′','″','"','€','£','₺','‰','^','\\'];
// A range ("100-92", "150–250") or a ratio ("3:1", "1200 : 120") joins the values beside it.
const RANGE_MARKS=['-','~','–'];
const FUNCS=['sin','cos','tan','tg','cot','cotg','ctg','cotan','sec','csc','arcsin','arccos',
  'arctan','arctg','arccot','asin','acos','atan','atan2','sinh','cosh','tanh','log',
  'ln','lg','exp','sqrt','karekok','kok','abs'];
const DEPTH=32;  // Nesting of parentheses and roots that a side may use.
// Element symbols between a value and its unit ("1,5 t Cu/saat") are skipped.
const TAGS=['Cu','Au','Ag','Fe','Zn','Pb','Ni','Mo','Co','Cr'];
const SUP={'\u2070':0,'\u00b9':1,'²':2,'³':3,'\u2074':4,'\u2075':5,'\u2076':6,'\u2077':7,'\u2078':8,'\u2079':9};
const SCALES=[1e-9,1e-6,1e-3,1.0,1e3,1e6,1e9];
const RATE_EXTRA=[1e3/3600,1e3/60,1e3/86400,1.0/3600];
// Bare factors that convert units by hand ("80 t × 60 / 36 dk"). Only these let the
// numbers as written stand in for a unit-aware result.
const CONVERSIONS=[10.0,24.0,60.0,100.0,365.0,1000.0,1440.0,3600.0,1e6,0.001,1e-6];
// LaTeX from base models: keep the arithmetic, drop the markup.
const LATEX=[['^\\circ','°'],['\\circ','°'],['\\degree','°'],['\\times','×'],['\\cdot','\u00b7'],['\\approx','≈'],['\\pi','π'],['\\%','%'],
  ['\\div','÷'],['\\sqrt','√'],['\\left',''],['\\right',''],['\\,',' '],['\\;',' '],['\\ ',' ']];
const L='(?![\\u00b2\\u00b3\\u00b9\\u2070-\\u209f])[\\p{L}\\p{Nl}\\p{No}]';
const E='(?![0-9]|[.,][0-9])';
const NUMBER_KINDS=['sci','trfull','enfull','spaced','dots','commas','decc','decd','int'];
const NAMES=[...NUMBER_KINDS,'junk','sup','caret','pct','rel','range','op','lp','rp','sqrt','word','nl','space','any'];
const SCI=/^([0-9]+)(?:[.,]([0-9]+))?[eE]([-+−]?)([0-9]+)$/;
const TOKEN=new RegExp([
  '(?<sci>[0-9]+(?:[.,][0-9]+)?[eE][-+−]?[0-9]{1,3})(?![0-9A-Za-z])',
  '(?<trfull>[0-9]{1,3}(?:\\.[0-9]{3})+,[0-9]+)'+E,
  '(?<enfull>[0-9]{1,3}(?:,[0-9]{3})+\\.[0-9]+)'+E,
  '(?<spaced>[0-9]{1,3}(?:[\\u00a0\\u2009\\u202f][0-9]{3})+(?:,[0-9]+)?)'+E,
  '(?<dots>[0-9]{1,3}(?:\\.[0-9]{3})+)'+E,
  '(?<commas>[0-9]{1,3}(?:,[0-9]{3})+)'+E,
  '(?<decc>[0-9]+,[0-9]+)'+E,
  '(?<decd>[0-9]+\\.[0-9]+)'+E,
  '(?<int>[0-9]+)'+E,
  '(?<junk>[0-9]+(?:[.,][0-9]+)*)',
  '(?<sup>\\u207b?[\\u00b2\\u00b3\\u00b9\\u2070\\u2074-\\u2079]+)',
  '(?<caret>\\^ ?[-\\u2212]?[0-9]{1,2})',
  '(?<pct>%)',
  '(?<range>(?<=[0-9])[-~–](?=[0-9]))',
  '(?<rel>[=\\u2248\\u2245\\u2243~])',
  '(?<op>[-+–\\u2212\\u00d7*\\u00b7\\u2219\\u22c5/\\u00f7])',
  '(?<lp>\\()',
  '(?<rp>\\))',
  '(?<sqrt>\\u221a)',
  '(?<word>'+L+'(?:'+L+'|[0-9])*)',
  '(?<nl>[\\r\\n]+)',
  '(?<space>[ \\t\\f\\v\\u00a0\\u2000-\\u200a\\u202f\\u205f\\u3000]+)',
  '(?<any>[\\s\\S])',
].join('|'),'gu');
const OPS={'-':'-','–':'-','\u2212':'-','+':'+','×':'×','*':'×','\u00b7':'×','\u2219':'×','\u22c5':'×','/':'/','÷':'/'};
const END=['.','!','?',';'];
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2];
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);

function num(text,dec){
  return {text,value:Number(text),dec:dec!==undefined?dec:text.includes('.')?text.split('.')[1].length:0};
}
// Half a unit in the last written digit. Read from text, so no exponent overflows and
// the value is rounded as Python rounds it.
const half=n=>Number('5e'+(-n.dec-1));
function fold(t){
  return ' '+t.toLowerCase().normalize('NFKD').replace(/\p{Mn}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ')+' ';
}
// Three significant digits, Turkish decimal comma, never exponent notation.
function fmt(x){
  if(x===0||!Number.isFinite(x))return '0';
  let s=x.toPrecision(3),sign='';
  if(s[0]==='-'){sign='-';s=s.slice(1)}
  const [m,e='0']=s.split('e'),[ip,fp='']=m.split('.');
  const digits=ip+fp,point=ip.length+Number(e);
  if(point<=0)s='0.'+'0'.repeat(-point)+digits;
  else if(point>=digits.length)s=digits+'0'.repeat(point-digits.length);
  else s=digits.slice(0,point)+'.'+digits.slice(point);
  if(s.includes('.'))s=s.replace(/0+$/,'').replace(/\.$/,'');
  return sign+s.replace('.',',');
}
const echo=n=>n.text.replace('.',',');
// Line endings, LaTeX, Markdown emphasis and list markers that hide arithmetic.
function normalize(text){
  text=text.normalize('NFC').replace(/\r\n?|[\u2028\u2029]/g,'\n');
  text=text.replace(/\\(?:text|mathrm|mbox|operatorname)\{([^{}]*)\}/g,' $1 ');
  for(let i=0;i<3;i++)text=text.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g,'($1)/($2)');
  text=text.replace(/\^\{([^{}]*)\}/g,'^$1');
  for(const [a,b] of LATEX)text=text.replaceAll(a,b);
  for(const [a,b] of [['{','('],['}',')'],['$',' '],['**',' '],['__',' ']])text=text.replaceAll(a,b);
  return text.replace(/^[ \t]*(?:[-*\u2022+]|[0-9]{1,2}[.)])[ \t]+/gm,'');
}
function cands(kind,s){
  if(kind==='sci'){  // "1.2e7", "1,2e7": the mantissa's last digit sets the precision.
    const m=SCI.exec(s),exp=Number(m[4])*(m[3]==='-'||m[3]==='−'?-1:1);
    const frac=m[2]||'',power=s.slice(s.toLowerCase().indexOf('e')).replace('−','-');
    const out=[num(m[1]+(frac?'.'+frac:'')+power,frac.length-exp)];
    if(s.includes(',')&&frac.length===3)out.push(num(m[1]+frac+power,-exp));  // "1,200e3" may also be English thousands.
    return out;
  }
  if(kind==='trfull')return [num(s.replaceAll('.','').replace(',','.'))];
  if(kind==='enfull')return [num(s.replaceAll(',',''))];
  if(kind==='spaced')return [num(s.replace(/[\u00a0\u2009\u202f]/g,'').replace(',','.'))];
  if(kind==='dots')return [num(s.replaceAll('.',''))].concat(s.split('.').length===2?[num(s)]:[]);
  if(kind==='commas')return (s.split(',').length===2?[num(s.replace(',','.'))]:[]).concat([num(s.replaceAll(',',''))]);
  return [num(s.replace(',','.'))];
}
function tokenize(text){
  const out=[];let gap='';
  for(const m of normalize(text).matchAll(TOKEN)){
    const g=NAMES.find(n=>m.groups[n]!==undefined),s=m[0];
    if(g==='space'){gap=s;continue}
    if(g==='word'&&TAGS.includes(s)){gap='#';continue}
    let tok;
    if(NUMBER_KINDS.includes(g))tok={kind:'NUM',text:s,cands:cands(g,s)};
    else if(g==='sup'){
      const p=Number([...s.replace(/^\u207b+/,'')].map(c=>SUP[c]).join(''));
      tok={kind:'POW',text:s,pow:s.startsWith('\u207b')?-p:p};
    }else if(g==='caret'){
      const p=s.replace(/^[\^ ]+/,'');
      tok={kind:'POW',text:s,pow:'-\u2212'.includes(p[0])?-Number(p.slice(1)):Number(p)};
    }else if(['pct','rel','lp','rp','sqrt'].includes(g))tok={kind:g.toUpperCase(),text:s};
    else if(g==='op')tok={kind:'OP',text:OPS[s]};
    else if(g==='word'){
      if(s==='x'||s==='X')tok={kind:'OP',text:'×'};
      else if(s==='π')tok={kind:'PI',text:s};
      else if(s in UNITS||(s.length>1&&s.toLowerCase() in LOWER&&
        !(s[0]==='M'&&LOWER[s.toLowerCase()][0]==='m')))
        tok={kind:'UNIT',text:s,unit:s in UNITS?s:LOWER[s.toLowerCase()]};
      else tok={kind:'WORD',text:s,f:fold(s).trim()};
    }else if(g==='nl')tok={kind:'BREAK',text:s};
    else tok={kind:'OTHER',text:s};
    tok.gap=gap;gap='';
    // "113 100 N": digit groups separated by one plain space form one number.
    const p=out.length?out[out.length-1]:null;
    if(p!==null&&tok.kind==='NUM'&&tok.gap===' '&&p.kind==='NUM'&&
      /^[0-9]{3}(?:,[0-9]+)?$/.test(tok.text)&&/^[0-9]{1,3}(?: [0-9]{3})*$/.test(p.text)&&
      !(out.length>1&&out[out.length-2].kind==='PCT')){
      out[out.length-1]={kind:'NUM',text:p.text+' '+tok.text,
        cands:[num(p.text.replaceAll(' ','')+tok.text.replace(',','.'))],gap:p.gap};
      continue;
    }
    if(tok.kind==='NUM'&&p!==null&&p.kind==='WORD'&&p.f==='yuzde')  // "yüzde 112"
      out[out.length-1]={kind:'PCT',text:'%',gap:p.gap};
    out.push(tok);
  }
  return out;
}
// A word or symbol after a value that names a unit this module does not read.
function foreign(t){
  if(t.kind==='OTHER')return SYMBOLS.includes(t.text);
  return t.kind==='WORD'&&(FOREIGN.includes(t.f)||t.text.toLowerCase() in LOWER||/^[A-Z]{2,5}$/.test(t.text));
}
function pow(x,p){
  if(Math.abs(p)>30)return null;
  let r=1.0;
  for(let i=0;i<Math.abs(p);i++)r=r*x;
  if(p<0)return r===0?null:1.0/r;
  return r;
}
// Scales under which a bare number may stand for a quantity of these dimensions.
// Powers of 1000 cover prefixes. Time and rate also allow their own units, for
// conversions by hand ("36 / 60 = 0,6 saat"). Other units are not allowed: a bare
// 40 must not pass as 4 MPa written in bar.
function factors(dims){
  const out=[...SCALES];
  if(same(dims,TIME))for(const [f,d] of Object.values(UNITS))if(same(d,TIME)&&!out.includes(f))out.push(f);
  if(same(dims,RATE))for(const f of RATE_EXTRA)if(!out.includes(f))out.push(f);
  return out;
}
function unitExpr(toks,j){
  let f=1.0,dims=NONE,text='',op='';
  while(j<toks.length&&toks[j].kind==='UNIT'){
    const name=toks[j].unit;
    let [uf,ud]=UNITS[name];
    j++;
    let p=1;
    if(j<toks.length&&toks[j].kind==='POW'){p=toks[j].pow;j++}
    uf=pow(uf,p);
    if(uf===null)return null;
    ud=ud.map(d=>d*p);
    if(op==='/'){f=f/uf;dims=add(dims,ud,-1)}else{f=f*uf;dims=add(dims,ud)}
    text+=op+name+(p===1?'':p===2?'²':p===3?'³':'^'+p);
    if(j+1<toks.length&&toks[j].kind==='OP'&&(toks[j].text==='/'||toks[j].text==='×')&&toks[j+1].kind==='UNIT'){
      op=toks[j].text==='/'?'/':'\u00b7';j++;
    }else break;
  }
  return {f,dims,text,j};
}

class Side{
  constructor(toks,pick){
    this.t=toks;this.i=0;this.pick=pick;
    this.units=this.pct=this.conv=this.hundred=false;
    this.ops=this.bad=this.dimerr=this.neg=false;
    this.nums=0;this.last=null;this.depth=0;
  }
  kind(k=0){const j=this.i+k;return j<this.t.length?this.t[j].kind:null}
  text(){return this.i<this.t.length?this.t[this.i].text:null}
  result(){
    const v=this.expr();
    if(v===null||this.i!==this.t.length||this.nums===0||!(Number.isFinite(v[0])&&Number.isFinite(v[1])))return null;
    const r={si:v[0],raw:v[1],dims:v[2],units:this.units,pct:this.pct,conv:this.conv,
      hundred:this.hundred,ops:this.ops,bad:this.bad,dimerr:this.dimerr,single:false,hu:0.0};
    if(this.nums===1&&!this.ops){
      const [n,pct,utext]=this.last,sign=this.neg?-1.0:1.0;
      Object.assign(r,{single:true,written:sign*n.value,shown:(this.neg?'-':'')+echo(n),
        spct:pct,utext,zero:n.value===0,hu:n.value?half(n)/n.value:0.0});
    }else r.hu=this.mantissaHu();
    return r;
  }
  // "1,2 × 10⁶ m³" is written to the mantissa's last digit.
  mantissaHu(){
    const t=this.t;
    if(t.length>=4&&t[0].kind==='NUM'&&t[1].kind==='OP'&&t[1].text==='×'&&
      t[2].kind==='NUM'&&t[2].text==='10'&&t[3].kind==='POW'&&
      t.slice(4).every(x=>x.kind==='UNIT'||x.kind==='POW'||x.kind==='OP')){
      const n=t[0].cands[this.pick[0]||0];
      return n.value?half(n)/n.value:0.0;
    }
    return 0.0;
  }
  expr(){
    const neg=this.kind()==='OP'&&this.text()==='-';
    if(neg){this.i++;this.neg=!this.neg}
    let v=this.term();
    if(v===null)return null;
    if(neg)v=[-v[0],-v[1],v[2],v[3]];
    while(this.kind()==='OP'&&(this.text()==='+'||this.text()==='-')){
      const sign=this.text()==='+'?1.0:-1.0;
      this.i++;this.ops=true;
      const w=this.term();
      if(w===null)return null;
      if(!same(v[2],w[2])){this.bad=true;if(v[3]&&w[3])this.dimerr=true}
      v=[v[0]+sign*w[0],v[1]+sign*w[1],v[2],v[3]||w[3]];
    }
    return v;
  }
  term(){
    let v=this.factor();
    while(v!==null){
      let op;
      if(this.kind()==='OP'&&(this.text()==='×'||this.text()==='/')){op=this.text();this.i++}
      // "2(3 + 4)" and "π (30)²" multiply; "0,84 (%84)" restates the value.
      else if(this.kind()==='PI'||this.kind()==='SQRT'||(this.kind()==='LP'&&
        (this.t[this.i].gap===''||this.t[this.i-1].kind==='PI')))op='×';
      else return v;
      this.ops=true;
      const w=this.factor();
      if(w===null)return null;
      if(op==='/'){
        if(w[0]===0||w[1]===0)return null;
        v=[v[0]/w[0],v[1]/w[1],add(v[2],w[2],-1),v[3]||w[3]];
      }else v=[v[0]*w[0],v[1]*w[1],add(v[2],w[2]),v[3]||w[3]];
    }
    return null;
  }
  factor(){
    let v=this.primary();
    if(v===null)return null;
    if(this.kind()==='POW'){
      const p=this.t[this.i].pow;this.i++;
      const si=pow(v[0],p),raw=pow(v[1],p);
      if(si===null||raw===null)return null;
      v=[si,raw,v[2].map(d=>d*p),v[3]];
      this.ops=true;
    }
    if(this.kind()==='UNIT'){
      const u=this.unitsAfter();
      v=[v[0]*u.f,v[1],add(v[2],u.dims),true];
    }
    return v;
  }
  unitsAfter(){
    const u=unitExpr(this.t,this.i);
    if(u===null)throw new Error('unit');
    this.i=u.j;this.units=true;
    return u;
  }
  num(){
    const n=this.t[this.i].cands[this.pick[this.i]||0];
    this.i++;this.nums++;
    return n;
  }
  nest(){
    this.depth++;
    if(this.depth>DEPTH)throw new Error('nesting');
  }
  primary(){
    const k=this.kind();
    if(k==='PCT'&&this.kind(1)==='NUM'){
      this.i++;
      const n=this.num();
      this.pct=true;this.last=[n,true,''];
      return [n.value/100,n.value/100,NONE,false];
    }
    if(k==='NUM'){
      const n=this.num();
      if(this.kind()==='PCT'){
        this.i++;this.pct=true;this.last=[n,true,''];
        return [n.value/100,n.value/100,NONE,false];
      }
      if(this.kind()==='UNIT'){
        const u=this.unitsAfter();
        this.last=[n,false,u.text];
        return [n.value*u.f,n.value,u.dims,true];
      }
      this.conv=this.conv||CONVERSIONS.includes(n.value);
      this.hundred=this.hundred||n.value===100;
      this.last=[n,false,''];
      return [n.value,n.value,NONE,false];
    }
    if(k==='PI'){this.i++;return [Math.PI,Math.PI,NONE,false]}
    if(k==='SQRT'){
      this.i++;
      this.nest();
      const v=this.primary();
      this.depth--;
      if(v===null||v[0]<0||v[1]<0||v[2].some(d=>d%2))return null;
      this.ops=true;
      return [Math.sqrt(v[0]),Math.sqrt(v[1]),v[2].map(d=>Math.trunc(d/2)),v[3]];
    }
    if(k==='LP'){
      this.i++;
      this.nest();
      const v=this.expr();
      this.depth--;
      if(v===null||this.kind()!=='RP')return null;
      this.i++;
      return v;
    }
    return null;
  }
}

function evaluate(toks){
  const amb=toks.map((t,i)=>t.kind==='NUM'&&t.cands.length>1?i:-1).filter(i=>i>=0).slice(0,4);
  let total=1;
  for(const i of amb)total*=toks[i].cands.length;
  const out=[];
  for(let c=0;c<total;c++){
    const pick={};let rest=c;
    for(const i of [...amb].reverse()){pick[i]=rest%toks[i].cands.length;rest=Math.floor(rest/toks[i].cands.length)}
    let r=null;
    try{r=new Side(toks,pick).result()}catch{r=null}
    if(r!==null)out.push(r);
  }
  return out;
}
const MATH=['NUM','UNIT','OP','POW','PCT','REL','LP','RP','PI','SQRT'];
// [start, end) of maximal stretches of formula tokens; words and punctuation end a stretch.
function runs(toks){
  const out=[];let start=null;
  toks.forEach((t,i)=>{
    if(MATH.includes(t.kind)){if(start===null)start=i}
    else if(start!==null){out.push([start,i]);start=null}
  });
  if(start!==null)out.push([start,toks.length]);
  return out;
}
// Whether the first and the last side of a stretch are part of something it cannot read.
// The first side is cut when it is a function's argument ("sin 60", "Is(50)"), continues
// a symbol ("RMR − 5", "FS − 1"), ends a product spelled with words ("delik sayısı (40)
// × şarj (50 kg)"), or follows a range or a ratio ("100-92", "1200 : 120"). The last side
// is cut when its value is in a unit outside the table ("3,5 inç", "63,4°"), a product
// with words follows ("40 delik × 50 kg"), or a range or a ratio continues it.
function cut(toks,start,end){
  let head=false,tail=false;
  if(start>0){
    const p=toks[start-1];
    if(p.kind==='WORD'&&(FUNCS.includes(p.f)||toks[start].kind==='OP'||
      (toks[start].kind==='LP'&&toks[start].gap==='')))head=true;
    if(p.kind==='OTHER'&&(RANGE_MARKS.includes(p.text)||
      (p.text===':'&&start>1&&toks[start-2].kind==='NUM')))head=true;
    let j=start-1;
    while(j>=0&&toks[j].kind==='WORD')j--;
    if(j>=0&&j<start-1&&toks[j].kind==='OP')head=true;
  }
  if(end<toks.length){
    const n=toks[end];
    if((n.gap===''||n.gap===' ')&&foreign(n))tail=true;
    if(n.kind==='OTHER'&&(RANGE_MARKS.includes(n.text)||
      (n.text===':'&&end+1<toks.length&&toks[end+1].kind==='NUM')))tail=true;
    let j=end;
    while(j<toks.length&&toks[j].kind==='WORD')j++;
    if(j<toks.length&&j>end&&toks[j].kind==='OP')tail=true;
  }
  return [head,tail];
}
// A side without a restatement in parentheses ("0,84 (%84)", "17 dk (1020 s)").
function restated(side){
  for(let k=1;k<side.length;k++)
    if(side[k].kind==='LP'&&side[k].gap!==''&&['NUM','UNIT','POW','PCT','RP'].includes(side[k-1].kind))
      return side.slice(0,k);
  return side;
}
const close=(x,y,r)=>Math.abs(x-y)<=r*Math.max(Math.abs(x),Math.abs(y));
function compare(A,B,approx){
  const tol=approx?0.02:0.005;
  let seen=false,best=null;
  for(const a of A)for(const b of B){
    if(a.bad||b.bad||(a.single&&a.zero)||(b.single&&b.zero))continue;
    // [left, right, whether a percent scale may also apply]
    const modes=[];
    if(!a.units||!b.units){
      // One side names no unit: compare the numbers as written, or let the
      // bare side be the other side in another unit of the same kind.
      modes.push([a.raw,b.raw,true]);
      for(const k of factors(!a.units?b.dims:a.dims))
        modes.push(!a.units?[a.si,b.si/k,k===1.0]:[a.si/k,b.si,k===1.0]);
    }else if(same(a.dims,b.dims)){
      modes.push([a.si,b.si,true]);
      if((a.ops&&a.conv)||(b.ops&&b.conv))modes.push([a.raw,b.raw,true]);
    }else continue;
    seen=true;
    const r=Math.max(tol,a.hu,b.hu);
    const percent=a.pct||b.pct||a.hundred||b.hundred;
    for(const [x,y,scaled] of modes)for(const s of (percent&&scaled?[1.0,100.0,0.01]:[1.0]))
      if(close(x,y*s,r))return null;
    const err=plain(a,b)[3];
    if(best===null||err<best[0])best=[err,a,b];
  }
  return seen?best:null;
}
// The plain reading of a pair: unit-aware values when both sides name units, the
// numbers as written otherwise, and the percent scale that fits best.
function plain(a,b){
  const [x,y]=a.units&&b.units?[a.si,b.si]:[a.raw,b.raw];
  let s=1.0,err=null;
  for(const k of (a.pct||b.pct||a.hundred||b.hundred?[1.0,100.0,0.01]:[1.0])){
    const d=Math.max(Math.abs(x),Math.abs(y*k)),e=d?Math.abs(x-y*k)/d:0.0;
    if(err===null||e<err){s=k;err=e}
  }
  return [x,y,s,err];
}
// The left side in the terms of the right side as written, or null if that is not one
// value. The plain reading is reported, so the message never states a scale or a
// reading of an ambiguous number that the answer did not use.
function said(a,b){
  if(!b.single)return null;
  const [x,y,s]=plain(a,b);
  if(y===0)return null;
  const left=(x/s)*(b.written/y);
  if(b.spct)return ['%'+fmt(left),'%'+b.shown];
  const unit=b.utext?' '+b.utext:'';
  return [fmt(left)+unit,b.shown+unit];
}
function equations(toks){
  for(const [start,end] of runs(toks)){
    const sides=[],rels=[];let cur=[];
    for(const t of toks.slice(start,end)){
      if(t.kind==='REL'){sides.push(cur);rels.push(t.text);cur=[]}
      else cur.push(t);
    }
    sides.push(cur);
    for(let k=0;k<sides.length;k++)sides[k]=restated(sides[k]);
    const [head,tail]=cut(toks,start,end);
    const parsed=sides.map((s,k)=>!((head&&k===0)||(tail&&k===sides.length-1))&&
      s.some(t=>t.kind==='NUM')?evaluate(s):[]);
    if(parsed.some(p=>p.some(r=>r.dimerr)))
      return PREFIX+'Yanıtta farklı boyuttaki büyüklükler toplanıyor veya çıkarılıyor.'+HIDDEN;
    for(let k=0;k<rels.length;k++){
      const A=parsed[k],B=parsed[k+1];
      if(!A.length||!B.length)continue;
      const miss=compare(A,B,rels[k]!=='=');
      if(miss===null)continue;
      const values=said(miss[1],miss[2]);
      if(values===null)return PREFIX+'Yanıttaki bir eşitliğin iki tarafı aynı değeri vermiyor.'+HIDDEN;
      return PREFIX+'Yanıttaki bir eşitlik tutmuyor. Sol tarafın değeri yaklaşık '+values[0]+'; sağ tarafta '+values[1]+' yazıyor.'+HIDDEN;
    }
  }
  return null;
}
function quantities(toks){
  const out=[];
  toks.forEach((t,i)=>{
    if(t.kind!=='NUM')return;
    const pct=(i>0&&toks[i-1].kind==='PCT')||(i+1<toks.length&&toks[i+1].kind==='PCT');
    let unit=null,after=i+1;
    if(!pct&&after<toks.length&&toks[after].kind==='UNIT'){
      const u=unitExpr(toks,after);
      if(u!==null){unit=u;after=u.j}
    }
    out.push({index:i,cands:t.cands,pct,after,f:unit?unit.f:1.0,dims:unit?unit.dims:NONE,utext:unit?unit.text:''});
  });
  return out;
}
function words(toks,i,step,limit){
  const out=[];
  while(i>=0&&i<toks.length&&out.length<limit){
    const t=toks[i];
    if(t.kind==='BREAK'||(t.kind==='OTHER'&&END.includes(t.text)))break;
    if(t.kind==='WORD')out.push(t.f);
    i+=step;
  }
  return out;
}
const sentence=(toks,i)=>words(toks,i,-1,Infinity).concat(words(toks,i,1,Infinity));
const has=(ws,stems)=>ws.some(w=>stems.some(s=>w.startsWith(s)));
const near=(n,expected,rel,factor=1.0)=>Math.abs(n.value*factor-expected)<=Math.max(half(n)*factor,rel*Math.abs(expected));

// Moisture is left out: water content on a dry basis can exceed 100 %. Productivity
// ("verimlilik", "verimliliği") can exceed it too.
const BOUNDED=[['verimlili',null],['verim','verim'],['randiman','verim'],['yield','verim'],
  ['kazanim','kazanım'],['recovery','kazanım'],['tenor','tenör'],['grade','tenör'],['rqd','RQD']];
// Words between a keyword and its value that do not change what the value is.
const QUALIFIERS=['yaklasik','olarak','deger','ortalama','hesaplanan','olculen','bulunan','elde',
  'edilen','genel','toplam','net','nihai','tahmin','oran','about','approx','around'];
const SMALL=['ise','de','da','ile','is','of','the','was','en','bu'];
// Gains, efficiencies and fill factors of other things may exceed 100 % ("maliyet kazanımı",
// "kepçe doldurma verimi").
const OTHER_GAIN=['maliyet','zaman','enerji','ekonomi','finans','gelir','tasarruf','performans',
  'uretim','kapasite','dold','dolum','dolma','kova','kepce','fill','bucket','cost',
  'time','energy'];
// "Hedef verimin %105'i" is a share of the yield, not the yield itself.
const GENITIVE=['in','un','nin','nun'];
// A relative change ("tenör artışı %150", "%130 daha fazla") is not the bounded ratio itself.
const CHANGE=['artis','artti','artir','artar','artmis','azal','dusus','dustu','dusur','degisim',
  'degis','fark','iyiles','yuksel','increase','improve','change','goreli','bagil',
  'relative'];
const AFTER=CHANGE.concat(['daha','fazla','oraninda','more','higher']);
// The answer doubts the value itself ("olamaz", "tartı hatası", "mümkün değil"). A margin
// of error ("hata payı") or routine advice to verify a result does not.
const DOUBT=/\b(?:olamaz|asamaz|gecemez|imkansiz|olanaksiz|olmaz|cikamaz|tutarsiz|gecersiz|anlamsiz|supheli|hata(?!\w* payi)\w*)|\b(?:mumkun|gercekci) degil/;
const DENIED=/\bdegil\b/;
const APPARENT=['gorunur','gorunen','apparent'];
// Words before a value, skipping parentheses. Stops at a comma, another percentage, a
// sentence end, or another value once a word has been passed.
function lookback(toks,i,limit=5){
  const out=[];let depth=0;
  while(i>=0&&out.length<limit){
    const t=toks[i];i--;
    if(t.kind==='RP')depth++;
    else if(t.kind==='LP'){if(depth===0)break;depth--}
    else if(depth===0){
      if(t.kind==='BREAK'||t.kind==='PCT'||(t.kind==='OTHER'&&(END.includes(t.text)||t.text===','))||
        (t.kind==='NUM'&&out.length))break;
      if(t.kind==='WORD')out.push(t.f);
    }
  }
  return out;
}
function bounded(toks){
  for(let i=0;i<toks.length;i++){
    const t=toks[i];let n;
    if(t.kind==='PCT'&&i+1<toks.length&&toks[i+1].kind==='NUM')n=toks[i+1];
    else if(t.kind==='NUM'&&i+1<toks.length&&toks[i+1].kind==='PCT'&&!(i>0&&toks[i-1].kind==='PCT'))n=t;
    else continue;
    if(n.cands[0].value<=100)continue;
    const before=lookback(toks,i-1);
    // The value must be named by the keyword itself, not by a word further back.
    const core=before.filter(w=>!(QUALIFIERS.some(s=>w.startsWith(s))||SMALL.includes(w)));
    if(!core.length)continue;
    const hit=BOUNDED.find(([stem])=>core[0].startsWith(stem));
    if(!hit||!hit[1]||GENITIVE.includes(core[0].slice(hit[0].length))||
      (core.length>1&&OTHER_GAIN.some(s=>core[1].startsWith(s))))continue;
    const kind=hit[1];
    // "Görünür kazanım %120" reports an inconsistency; "tenör artışı %150" a change.
    if(has(before,APPARENT)||has(before,CHANGE)||has(words(toks,i+2,1,2),AFTER))continue;
    const near4=words(toks,i+2,1,4).join(' ');
    const ahead=toks.slice(i+2).filter(x=>x.kind==='WORD').map(x=>x.f).slice(0,6).join(' ');
    if(DENIED.test(near4)||DOUBT.test(ahead))continue;
    return PREFIX+'Yanıtta %'+echo(n.cands[0])+' değerinde bir '+kind+" geçiyor; bu oran %100'ü aşamaz."+HIDDEN;
  }
  return null;
}
const ROCK=['kaya','kayac','numune','karot','rock','specimen','ucs','granit','bazalt',
  'kirectas','mermer','kumtas','seyl','andezit','kuvarsit','gabro','diyorit',
  'dolomit','marn','komur','cevher'];
const STRENGTH=['dayanim','mukavemet','ucs','strength'];
// Materials whose strength may exceed 500 MPa: steel ("çelik", "çeliğin"), bolts, carbide.
const MATERIAL=['celik','celig','saplama','bulon','ankraj','halat','kablo','beton','steel','bolt',
  'cable','concrete','karbur','carbide','tungsten','volfram','elmas','diamond','akma',
  'hasir','kesici','cutter'];
const NOT_CLAIM=['olamaz','degil','gercekci','imkansiz','asamaz','gecemez'];
// Moduli, as symbols ("E 50 GPa", "Ei = 60 GPa") or words.
const MODULUS=['e','ei','em','es','ed','et','g','k'];
const MODULUS_WORDS=['modul','elastisite','young','deformasyon','rijitlik','stiffness'];
// Words that qualify a strength without naming whose it is.
const PLAIN=['yaklasik','ortalama','tipik','olarak','deger','genel','civar','eksen','basinc','basma',
  'uniaxial','compressive','nominal','hesapla','olcul','bulun','elde','edil','tahmin',
  'maksimum','minimum','yuksek','dusuk','about','approx','typical'];
const PLAIN_WORDS=['en','bu','ise','tek','max','min','the','of','is','da','de','ve','ile','icin','cok'];
const SIGMA_C=['σc','σci','σcm','σucs'];
// Words naming the value at token i: those before it, back to another value or the clause start.
function label(toks,i,limit=12){
  const out=[];
  while(i>0&&out.length<limit){
    i--;
    const t=toks[i];
    if(t.kind==='NUM'||t.kind==='PCT'||t.kind==='BREAK'||(t.kind==='OTHER'&&(END.includes(t.text)||t.text===',')))break;
    if(t.kind==='WORD')out.push(SIGMA_C.includes(t.text.toLowerCase())?'ucs':t.f);
  }
  return out;
}
function strength(toks,qwords){
  for(const q of quantities(toks)){
    if(!same(q.dims,PRESSURE)||q.pct)continue;
    const mpa=q.cands[0].value*q.f/1e6;
    if(!Number.isFinite(mpa)||mpa<=500)continue;
    const clause=label(toks,q.index),named=clause.slice();
    if(q.after<toks.length&&toks[q.after].kind==='WORD')named.push(toks[q.after].f);  // "4000 MPa dayanımlı"
    if(!has(named,STRENGTH)||clause.some(w=>MODULUS.includes(w))||has(clause,MODULUS_WORDS))continue;
    // The strength of something named that is not rock ("disk kesici halkasının dayanımı").
    const subject=clause.filter(w=>!(has([w],STRENGTH.concat(PLAIN))||PLAIN_WORDS.includes(w)));
    if(subject.length&&!has(subject,ROCK))continue;
    const ws=sentence(toks,q.index);
    if((has(subject,ROCK)||has(ws,ROCK)||has(qwords,ROCK))&&
      !has(ws,MATERIAL)&&!has(qwords,MATERIAL)&&!has(ws,NOT_CLAIM))
      return PREFIX+'Yanıtta yaklaşık '+fmt(mpa)+' MPa kayaç dayanımı geçiyor. Bu, kayaçlar için gerçekçi değil; en dayanımlı kayaçlar yaklaşık 300–400 MPa civarındadır.'+HIDDEN;
  }
  return null;
}
const percents=toks=>quantities(toks).filter(q=>q.pct);

function core(f,qs,toks,ans){
  if(!/ karot verim| core recovery| tcr /.test(f)||f.includes(' rqd '))return null;
  const lengths=qs.filter(q=>same(q.dims,LENGTH)&&!q.pct);
  if(lengths.length!==2)return null;
  const marked=lengths.filter(q=>q.after<toks.length&&toks[q.after].kind==='WORD'&&
    (toks[q.after].f.startsWith('ilerle')||toks[q.after].f.startsWith('manevra')));
  const si=lengths.map(q=>q.cands[0].value*q.f);
  let run,kore,order;
  if(marked.length===1){
    const k=lengths.indexOf(marked[0]);
    run=si[k];kore=si[1-k];
    if(kore>run)return null;
    order=[lengths[1-k],lengths[k]];
  }else{
    run=Math.max(...si);kore=Math.min(...si);
    order=si[0]<=si[1]?[lengths[0],lengths[1]]:[lengths[1],lengths[0]];
  }
  if(run<=0)return null;
  const expected=100*kore/run;
  const claims=percents(ans).filter(q=>q.cands[0].value!==0&&q.cands[0].value!==100);
  const accept=[expected,100-expected];
  if(!claims.length||claims.some(q=>q.cands.some(c=>accept.some(a=>near(c,a,0.01)))))return null;
  const [a,b]=order;
  return PREFIX+'Yanıttaki karot verimi verilen ölçülerle tutmuyor. Verilen değerlerle karot verimi %'+fmt(expected)+
    ' olur ('+echo(a.cands[0])+' '+a.utext+' / '+echo(b.cands[0])+' '+b.utext+' × 100).'+HIDDEN;
}
// Only a uniaxial compression test is load / initial area. Tensile, point-load, shear,
// flexural and triaxial tests use other formulas.
const UCS_TEST=/ tek eksen| uniaxial| ucs | basinc dayanim| basma dayanim| compressive/;
const OTHER_TEST=new RegExp(' brezilya| brazil| cekme| tensile| nokta yuk| point load| is ?50 | kesme| shear'+
  '| egilme| bukulme| flexur| uc eksen| triaxial| cevre basinc| confin| schmidt'+
  '| darbe| impact');
function ucs(f,qs,toks,ans){
  if(!UCS_TEST.test(f)||OTHER_TEST.test(f))return null;
  const forces=qs.filter(q=>same(q.dims,FORCE)),areas=qs.filter(q=>same(q.dims,AREA)),
    lengths=qs.filter(q=>same(q.dims,LENGTH));
  if(forces.length!==1)return null;
  let area;
  if(areas.length===1)area=areas[0].cands[0].value*areas[0].f;
  else{
    const keys=[];
    toks.forEach((t,i)=>{if(t.kind==='WORD'&&(t.f.startsWith('cap')||t.f.startsWith('diameter')))keys.push(i)});
    if(!keys.length||!lengths.length)return null;
    // "çapı 60 mm" and "60 mm çaplı" bind directly.
    const score=q=>keys.includes(q.after)||keys.includes(q.index-1)?0:Math.min(...keys.map(k=>Math.abs(q.index-k)));
    const dist=lengths.map((q,n)=>[score(q),n]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
    if(dist.length>1&&dist[0][0]===dist[1][0])return null;
    const q=lengths[dist[0][1]],d=q.cands[0].value*q.f;
    area=Math.PI*(d/2)*(d/2);
  }
  if(area<=0)return null;
  const expected=forces[0].cands[0].value*forces[0].f/area/1e6;
  if(!(expected>0&&expected<=500))return null;
  const claims=quantities(ans).filter(q=>same(q.dims,PRESSURE)&&!q.pct);
  if(!claims.length||claims.some(q=>q.cands.some(c=>near(c,expected,0.02,q.f/1e6))))return null;
  return PREFIX+'Yanıttaki dayanım değeri verilen ölçülerle tutmuyor. Verilen değerlerle nominal tek eksenli basınç dayanımı yaklaşık '+
    fmt(expected)+' MPa olur (yük / başlangıç kesit alanı; 1 N/mm² = 1 MPa).'+HIDDEN;
}
const FEED=['besle','feed','tuvenan'],CONC=['konsantre','concentrate'];
// 'feed' or 'conc' from the nearest such word before token i, within its clause.
function role(toks,i){
  while(i>0){
    i--;
    const t=toks[i];
    if(t.kind==='BREAK'||(t.kind==='OTHER'&&(END.includes(t.text)||t.text===',')))return null;
    if(t.kind==='WORD'&&FEED.some(s=>t.f.startsWith(s)))return 'feed';
    if(t.kind==='WORD'&&CONC.some(s=>t.f.startsWith(s)))return 'conc';
  }
  return null;
}
function recovery(f,qs,toks,ans){
  if(!/ kazanim| recovery| randiman/.test(f)||!/ konsantre| concentrate/.test(f)||/ atik| tail| artik/.test(f))return null;
  const flows=qs.filter(q=>(same(q.dims,RATE)||same(q.dims,MASS))&&!q.pct);
  const grades=qs.filter(q=>q.pct||(same(q.dims,NONE)&&q.utext));
  if(flows.length!==2||grades.length!==2||!same(flows[0].dims,flows[1].dims))return null;
  // Each value is paired by the stream it is written for, never by order.
  const fr=flows.map(q=>role(toks,q.index)),gr=grades.map(q=>role(toks,q.index));
  if(String([...fr].sort())!=='conc,feed'||String([...gr].sort())!=='conc,feed')return null;
  const flow={},grade={};
  fr.forEach((r,i)=>{flow[r]=flows[i].cands[0].value*flows[i].f});
  gr.forEach((r,i)=>{const g=grades[i];grade[r]=g.pct?g.cands[0].value/100:g.cands[0].value*g.f});
  const fd=flow.feed,fg=grade.feed,cd=flow.conc,cg=grade.conc;
  if(fd<=cd||fd*fg<=0)return null;
  const rec=100*(cd*cg)/(fd*fg),yld=100*cd/fd;
  if(!(rec>0&&rec<100))return null;
  const tail=100*(fd*fg-cd*cg)/(fd-cd);
  const echoes=grades.filter(g=>g.pct).map(g=>g.cands[0].value);
  const claims=percents(ans).map(q=>q.cands[0]).filter(c=>c.value!==0&&c.value!==100&&!echoes.includes(c.value));
  const accept=[rec,yld,100-rec,100-yld,tail];
  if(!claims.length||claims.some(c=>accept.some(a=>near(c,a,0.01))))return null;
  return PREFIX+'Yanıttaki kazanım değeri verilen ölçülerle tutmuyor. Verilen değerlerle metal kazanımı %'+fmt(rec)+
    ' olur (konsantredeki metal akışı / beslemedeki metal akışı); kütle verimi %'+fmt(yld)+'.'+HIDDEN;
}
function trucks(f,qs,toks,ans){
  if(!/ kamyon| truck| dumper/.test(f)||!/ kac | how many| sayisi| adet/.test(f))return null;
  if(qs.some(q=>q.pct))return null;
  const rate=qs.filter(q=>same(q.dims,RATE)),load=qs.filter(q=>same(q.dims,MASS)),cycle=qs.filter(q=>same(q.dims,TIME));
  if(!(rate.length===1&&load.length===1&&cycle.length===1))return null;
  const [r,p,c]=[rate,load,cycle].map(q=>q[0].cands[0].value*q[0].f);
  if(Math.min(r,p,c)<=0||!Number.isFinite((r*c)/p))return null;
  const n=Math.ceil((r*c)/p*(1-1e-12));
  if(n>1000)return null;  // No fleet is that large: the values are misread or not a haulage plan.
  const claims=[];
  ans.forEach((t,i)=>{
    if(t.kind!=='NUM'||t.cands.length!==1||t.cands[0].dec)return;
    let j=i+1;
    if(j<ans.length&&ans[j].kind==='WORD'&&ans[j].f.startsWith('adet'))j++;
    if(j<ans.length&&ans[j].kind==='WORD'&&['kamyon','arac','truck','dumper'].some(s=>ans[j].f.startsWith(s)))claims.push(t.cands[0].value);
  });
  // Fewer than the minimum is wrong; more may allow for efficiency or availability.
  if(!claims.length||claims.some(c=>n<=c&&c<=Math.max(n+1,2*n)))return null;
  return PREFIX+'Yanıttaki kamyon sayısı verilen ölçülerle tutmuyor. Verilen değerlerle en az '+n+
    ' kamyon gerekir; araç başına kapasite yaklaşık '+fmt(p/c*3600/1000)+' t/saat.'+HIDDEN;
}
function family(question,qtoks,ans){
  const qs=quantities(qtoks);
  if(qs.some(q=>q.cands.length>1||!Number.isFinite(q.cands[0].value*q.f)))return null;
  const f=fold(question);
  for(const rule of [core,ucs,recovery,trucks]){
    const found=rule(f,qs,qtoks,ans);
    if(found)return found;
  }
  return null;
}
function findings(question,answer){
  const qtoks=tokenize(question),toks=tokenize(answer);
  const qwords=qtoks.filter(t=>t.kind==='WORD').map(t=>t.f);
  const out=[];
  for(const [name,found] of [['R4',family(question,qtoks,toks)],['R2',bounded(toks)],
    ['R3',strength(toks,qwords)],['R1',equations(toks)]])
    if(found)out.push([name,found]);
  return out;
}
function check(question,answer){
  if(typeof question!=='string'||typeof answer!=='string')return '';
  const found=findings(question,answer);
  return found.length?found[0][1]:'';
}
return {check,findings,PREFIX};
})();
