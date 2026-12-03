/* Dil seçimi: TR | EN.
   Sayfa Türkçe yazılır; İngilizce seçilince metinler i18n_en.js sözlüğünden değiştirilir.
   Sözlüğün anahtarı bir öğenin boşlukları sadeleştirilmiş Türkçe yazısı (textContent), değeri İngilizce HTML'idir.
   Dil: adresteki ?lang=en / ?lang=tr, yoksa bu tarayıcıda son seçilen. Yayıncıya İngilizce göndermek için: …/?lang=en
   Türkçe bir metin değişirse, sözlükte karşılığı olmayan o metin İngilizcede Türkçe kalır (konsolda psI18nMiss listesi).
   İngilizce görünümde düzenleme araçları kapalıdır (düzenleme Türkçe dosyaya yazar). */
(function(){
  const KEY='psLang',D=window.I18N_EN||{};
  const q=new URLSearchParams(location.search).get('lang');
  let L='tr';try{L=localStorage.getItem(KEY)||'tr';}catch(e){}
  if(q==='en'||q==='tr'){L=q;try{localStorage.setItem(KEY,q);}catch(e){}}
  const EN=L==='en';
  window.psLang=L;
  const norm=s=>String(s).replace(/\s+/g,' ').trim();
  const esc=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  const PAT=Object.keys(D).filter(k=>k.includes('{n}')).map(k=>[new RegExp('^'+esc(k).split('{n}').join('(-?\\d+(?:[.,]\\d+)?)')+'$'),D[k]]);
  const miss=window.psI18nMiss=new Set(),made=new Set();
  function look(s){const k=norm(s);if(!k)return null;
    if(Object.prototype.hasOwnProperty.call(D,k))return D[k];
    for(const [re,v] of PAT){const m=k.match(re);if(m){let i=1;return v.replace(/\{n\}/g,()=>m[i++]);}}
    if(!made.has(k)&&/[A-Za-zÇĞİÖŞÜçğıöşü]{2}/.test(k))miss.add(k);return null;}
  /* tuvallere çizilen yazılar ve betiklerin ürettiği düz metinler için */
  window.psT=s=>{if(!EN||typeof s!=='string')return s;const v=look(s);if(v===null)return s;const e=v.replace(/<[^>]+>/g,'');made.add(norm(e));return e;};

  /* düğme: masaüstünde sağ üst, telefonda sağ alt; gömülü sayfada (3D plan) görünmez */
  const css=document.createElement('style');
  css.textContent=`
#psLang{position:fixed;right:10px;top:10px;z-index:702;display:flex;font:11px "PT Mono",Consolas,monospace;letter-spacing:.14em;
  background:rgba(12,13,10,.86);border:1px solid rgba(239,230,207,.22);user-select:none}
#psLang button{font:inherit;letter-spacing:inherit;color:rgba(239,230,207,.55);background:none;border:0;padding:7px 10px;cursor:pointer}
#psLang button.on{color:#0c0d0a;background:#efe6cf}
#psLang button:not(.on):hover{color:#efe6cf}
@media (max-width:900px),(max-height:500px){#psLang{right:8px;top:auto;bottom:10px;opacity:.92}}
@media print{#psLang{display:none!important}}
body.lang-en .ps-edit-btn,body.lang-en #psEditBar,body.lang-en #psNote,body.lang-en #ed,body.lang-en #tok,body.lang-en #psDev{display:none!important}`;
  document.head.appendChild(css);
  document.documentElement.lang=L;
  document.body.classList.toggle('lang-en',EN);
  if(window.self===window.top){
    const box=document.createElement('div');box.id='psLang';box.setAttribute('role','group');box.setAttribute('aria-label','Dil / Language');
    box.innerHTML=`<button type="button" data-l="tr" lang="tr">TR</button><button type="button" data-l="en" lang="en">EN</button>`;
    box.querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.l===L);
      b.onclick=()=>{if(b.dataset.l===L)return;try{localStorage.setItem(KEY,b.dataset.l);}catch(e){}
        const u=new URL(location.href);u.searchParams.set('lang',b.dataset.l);location.replace(u.href);};});
    ['click','touchstart','touchend','mousedown','keydown'].forEach(ev=>box.addEventListener(ev,e=>e.stopPropagation()));
    document.body.appendChild(box);
  }
  if(!EN)return;

  /* çeviri: kendi yazısı olan her öğe bir birimdir; içindeki küçük etiketlerle birlikte değiştirilir */
  const ATTR=['data-note','data-title','data-label','data-k','alt','title','aria-label','placeholder'];
  const SKIP=/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|INPUT|SELECT|svg|CANVAS|VIDEO|IFRAME)$/;
  const last=new WeakMap();
  const own=el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  const done=new Set();
  function attrs(el){for(const a of ATTR){const v=el.getAttribute&&el.getAttribute(a);if(v&&!done.has(v)){const t=look(v);if(t!==null){const e=t.replace(/<[^>]+>/g,'');done.add(e);el.setAttribute(a,e);}}}}
  function unit(el){const k=norm(el.textContent);if(last.get(el)===k)return;const v=look(k);
    if(v!==null){el.innerHTML=v;const e=norm(el.textContent);last.set(el,e);made.add(e);}else{last.set(el,k);if(miss.has(k))(window.psI18nSrc=window.psI18nSrc||{})[k]=el.innerHTML.replace(/\s+/g,' ').trim();}}
  function scan(root){if(!root||root.nodeType!==1||root.closest('#psLang,[contenteditable="true"],[data-noi18n]'))return;
    const walk=el=>{if(SKIP.test(el.tagName)||el.id==='psLang'||el.hasAttribute('data-noi18n'))return;attrs(el);
      if(own(el)){unit(el);el.querySelectorAll('*').forEach(attrs);return;}
      for(const c of el.children)walk(c);};
    walk(root);}
  document.title=psT(document.title);
  const md=document.querySelector('meta[name="description"]');if(md)md.content=psT(md.content);
  scan(document.body);
  new MutationObserver(ms=>{const seen=new Set();for(const m of ms){
      const t=m.type==='characterData'?m.target.parentElement:m.target;
      if(m.type==='attributes'){if(ATTR.includes(m.attributeName))attrs(m.target);continue;}
      if(!t)continue;
      if(own(t)){if(!seen.has(t)){seen.add(t);scan(t);}}
      else m.addedNodes.forEach(n=>{if(n.nodeType===1)scan(n);else if(n.nodeType===3&&n.parentElement)scan(n.parentElement);});}})
    .observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
})();
