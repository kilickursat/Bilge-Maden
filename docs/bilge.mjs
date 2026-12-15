/* Plain-text Bilge BPE. IDs are passed directly to the completion backend.
 * The signed-off format here is deliberately limited to the pinned Q4_K_M layout.
 * Never use the backend's built-in text tokenizer with the compatibility blob.
 */
// Unicode White_Space, as the reference tokenizer reads \s. JavaScript's \s also matches U+FEFF
// and misses U+0085, which split those texts differently.
const W='\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const split=new RegExp(`[^\\r\\n\\p{L}\\p{N}]?\\p{L}+|\\p{N}{1,3}| ?[^${W}\\p{L}\\p{N}]+[\\r\\n]*|`+
  `[${W}]*[\\r\\n]+|[${W}]+(?![^${W}])|[${W}]+`,'gu');
const enc=new TextEncoder(), dec=new TextDecoder("utf-8",{fatal:true});
const alphabet=[];
for(let b=0, k=256; b<256; ++b){
  const printable=(b>=33&&b<=126)||(b>=161&&b<=172)||b>=174;
  alphabet.push(String.fromCodePoint(printable?b:k++));
}
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");

export async function prepareBilge(file){
  const bytes=new Uint8Array(await file.slice(0,8388608).arrayBuffer());
  if(hex(await crypto.subtle.digest("SHA-256",bytes))!=="01579a182a8a392a24023b47d0d77b30e82fae8cbbfc983aa125ca3c79b48591")
    throw Error("Taban modelinin sözlüğü doğrulanamadı.");
  const view=new DataView(bytes.buffer);
  function readStrings(pos,n,visit){
    if(view.getUint32(pos,true)!==9 || view.getUint32(pos+4,true)!==8 ||
      view.getBigUint64(pos+8,true)!==BigInt(n))throw Error("GGUF dizi biçimi tanınmadı.");
    let offset=pos+16;
    for(let i=0;i<n;i++){
      const size=Number(view.getBigUint64(offset,true));
      offset+=8;
      visit(dec.decode(bytes.subarray(offset,offset+size)),i);
      offset+=size;
    }
  }
  const vocab=new Map(), rank=new Map(), cache=new Map();
  readStrings(1115,144000,(s,i)=>vocab.set(s,i));
  readStrings(3023628,143488,(s,i)=>rank.set(s,i));
  function encodePart(s){
    if(cache.has(s))return cache.get(s);
    const parts=Array.from(enc.encode(s),b=>alphabet[b]);
    while(parts.length>1){
      let best=Infinity, pair=-1;
      for(let i=0;i<parts.length-1;i++){
        const r=rank.get(parts[i]+" "+parts[i+1]);
        if(r<best){best=r;pair=i;}
      }
      if(pair<0)break;
      parts.splice(pair,2,parts[pair]+parts[pair+1]);
    }
    const result=parts.map(x=>vocab.get(x));
    if(!result.every(Number.isInteger))throw Error("Metin kodlanamadı.");
    if(cache.size>=2048)cache.clear();
    if(s.length<40)cache.set(s,result);
    return result;
  }
  function encode(s){
    // No special tokens added, as in the pilot. Reject explicit special tokens.
    if(s.includes("<|")||s.length>4096)throw Error("Soruyu kısaltın ve özel belirteçleri kaldırın.");
    return (s.match(split)||[]).flatMap(encodePart);
  }
  // wllama 4.0.0 predates the Bilge pre-tokenizer enum. Let it parse a byte-BPE
  // vocabulary without changing any tensor, merge or token. The substitute name
  // is only in the temporary Blob. We supply integer IDs from encode(), never text.
  const key="tokenizer.ggml.pre";
  const at=new TextDecoder("latin1").decode(bytes.subarray(0,1094)).indexOf(key)+key.length+12;
  if(dec.decode(bytes.subarray(at,at+5))!=="bilge")throw Error("Bilge tokenleştiricisi bulunamadı.");
  const blob=new Blob([file.slice(0,at),enc.encode("qwen2"),file.slice(at+5)]);
  return {encode,blob};
}
