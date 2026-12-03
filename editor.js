/* Sayfa içi yazı düzenleyici.
   Kullanım: üstteki "✎ DÜZENLE" düğmesi (ya da E tuşu) → yazılara tıklayıp doğrudan yazın →
   "KAYDET" güncel sayfa dosyasını indirir → GitHub'a yükleyin (pencere adım adım gösterir).
   Yazdıklarınız bu tarayıcıda taslak olarak da saklanır; sayfayı kapatsanız da kaybolmaz.

   Sayfaya bağlama: <script src="editor.js" defer
     data-root="#stage > .slide"        düzenlenebilir yazıların bulunduğu bloklar
     data-notes="#stage > .slide"       (isteğe bağlı) data-note taşıyan slaytlar; açık olan .on sınıflıdır
     data-upload="https://github.com/…/upload/main"></script>                                       */
(function(){
  const me=document.currentScript;
  const ROOT=me.dataset.root, NOTES=me.dataset.notes||'', UPLOAD=me.dataset.upload||'';
  const FILE=(location.pathname.split('/').pop()||'index.html');
  const KEY='psEdit:'+location.pathname;

  let src=null, srcText='', hash='', map=[], noteEls=[], srcNoteEls=[];
  let draft={hash:'',items:{},notes:{},fill:{}};
  let editing=false, wasSunum=false;

  /* ---------- yardımcılar ---------- */
  const h32=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)+':'+s.length;};
  const norm=s=>s.replace(/\s+/g,' ').trim();
  const ownText=el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
  const skip=el=>/^(SCRIPT|STYLE|SVG|VIDEO|IMG|TEXTAREA)$/i.test(el.tagName)||el.hasAttribute('data-fill')||el.classList.contains('num');
  function pick(roots){const out=[];
    const visit=el=>{if(skip(el))return;if(ownText(el)){out.push(el);return;}[...el.children].forEach(visit);};
    roots.forEach(visit);return out;}
  function path(el){const p=[];while(el&&el.tagName!=='BODY'){p.unshift([...el.parentElement.children].indexOf(el));el=el.parentElement;}return p;}
  function follow(p){let el=document.body;for(const i of p){el=el&&el.children[i];}return el;}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(draft));}catch(e){} status('taslak kaydedildi');}
  const dirty=()=>Object.keys(draft.items).length+Object.keys(draft.notes).length+Object.keys(draft.fill).length>0;

  /* ---------- görünüm ---------- */
  const css=document.createElement('style');
  css.textContent=`
body.ps-edit [data-ps-edit]{outline:1px dashed rgba(159,224,138,.55);outline-offset:3px;cursor:text}
body.ps-edit [data-ps-edit]:hover{outline-color:#9fe08a;background:rgba(159,224,138,.06)}
body.ps-edit [data-ps-edit]:focus{outline:2px solid #9fe08a;background:rgba(159,224,138,.08)}
body.ps-edit [data-fill]{cursor:text;outline:1px dashed rgba(159,224,138,.55);outline-offset:3px}
body.ps-edit [data-fill]:focus{outline:2px solid #9fe08a}
#psEditBar,#psNote,#psSaved,#psEdToast{font:12px "PT Mono",Consolas,"Courier New",monospace;letter-spacing:.12em;color:#efe6cf}
#psEditBar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:720;display:none;align-items:center;gap:6px;
  background:rgba(12,13,10,.94);border:1px solid #9fe08a;padding:6px;box-shadow:0 10px 30px rgba(0,0,0,.6);white-space:nowrap}
body.ps-edit #psEditBar{display:flex}
#psEditBar .t{color:#9fe08a;padding:0 8px}
#psEditBar button{font:inherit;letter-spacing:inherit;color:#efe6cf;background:#1d1e18;border:1px solid rgba(239,230,207,.2);padding:7px 11px;cursor:pointer}
#psEditBar button:hover{background:#c8372a;border-color:#c8372a}
#psEditBar button.main{background:#2c4a24;border-color:#9fe08a}
#psEditBar button.main:hover{background:#3d6a31}
#psEditBar .st{color:#a69e88;padding:0 8px;min-width:150px}
#psNote{position:fixed;left:50%;bottom:62px;transform:translateX(-50%);width:min(900px,94vw);z-index:719;display:none;
  background:rgba(12,13,10,.96);border:1px solid rgba(159,224,138,.6);padding:10px 12px;box-shadow:0 10px 30px rgba(0,0,0,.6)}
#psNote.on{display:block}
#psNote b{color:#9fe08a;font-weight:400}
#psNote textarea{display:block;width:100%;height:110px;margin-top:8px;resize:vertical;background:#0c0d0a;color:#efe6cf;border:1px solid rgba(239,230,207,.2);
  padding:8px;font:17px/1.4 Calibri,"Segoe UI",Arial,sans-serif;letter-spacing:0}
#psSaved{position:fixed;inset:0;z-index:730;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7)}
#psSaved.on{display:flex}
#psSaved .box{width:min(620px,92vw);background:#121310;border:1px solid #9fe08a;padding:26px 28px;box-shadow:0 20px 60px rgba(0,0,0,.7)}
#psSaved h4{font:400 22px "Black Ops One",Impact,sans-serif;letter-spacing:.04em;color:#9fe08a}
#psSaved ol{margin:16px 0 0 20px;font:17px/1.5 Calibri,"Segoe UI",Arial,sans-serif;letter-spacing:0;color:#ddd4bd}
#psSaved li{margin-top:8px}
#psSaved a{color:#9fe08a}
#psSaved button{margin-top:20px;font:inherit;letter-spacing:inherit;color:#efe6cf;background:#1d1e18;border:1px solid rgba(239,230,207,.25);padding:8px 14px;cursor:pointer}
#psEdToast{position:fixed;left:50%;top:52px;transform:translateX(-50%);z-index:740;background:rgba(44,74,36,.96);border:1px solid #9fe08a;
  padding:8px 14px;opacity:0;transition:opacity .3s;pointer-events:none}
#psEdToast.on{opacity:1}
@media print{#psEditBar,#psNote,#psSaved,#psEdToast,.ps-edit-btn{display:none!important}}`;
  document.head.appendChild(css);

  const bar=document.createElement('div');bar.id='psEditBar';
  bar.innerHTML=`<span class="t">✎ DÜZENLEME</span><button data-a="prev" title="Önceki slayt">‹</button><button data-a="next" title="Sonraki slayt">›</button>`+
    (NOTES?`<button data-a="note">SUNUCU NOTU</button>`:'')+
    `<button data-a="save" class="main">KAYDET (İNDİR)</button><button data-a="reset">SIFIRLA</button><button data-a="done">BİTTİ</button><span class="st"></span>`;
  const note=document.createElement('div');note.id='psNote';
  note.innerHTML=`<b>SUNUCU NOTU</b> · bu slayt (N penceresinde görünür)<textarea spellcheck="true"></textarea>`;
  const saved=document.createElement('div');saved.id='psSaved';
  saved.innerHTML=`<div class="box"><h4>DOSYA İNDİRİLDİ: ${FILE}</h4><ol>
    <li>${UPLOAD?`<a href="${UPLOAD}" target="_blank" rel="noopener">GitHub yükleme sayfasını aç</a>`:'GitHub’da reponun sayfasını açın, <b>Add file → Upload files</b>'}.</li>
    <li>İndirilen <b>${FILE}</b> dosyasını sayfaya sürükleyin (aynı adlı dosyanın yerine geçer).</li>
    <li>Alttaki yeşil <b>Commit changes</b> düğmesine basın.</li>
    <li>1–2 dakika sonra site güncellenir; sayfayı yenileyin.</li></ol>
    <button data-a="close">TAMAM</button></div>`;
  const toast=document.createElement('div');toast.id='psEdToast';
  [bar,note,saved].forEach(el=>['click','mousedown','touchstart','touchend','mouseover'].forEach(ev=>el.addEventListener(ev,e=>e.stopPropagation())));
  document.body.append(bar,note,saved,toast);
  function say(t){toast.textContent=t;toast.classList.add('on');clearTimeout(say.h);say.h=setTimeout(()=>toast.classList.remove('on'),2200);}
  function status(t){bar.querySelector('.st').textContent=t;}

  /* "✎ DÜZENLE" düğmesi: sürüm şeridinin içine, yoksa sağ üste */
  const btn=document.createElement('a');btn.href='#';btn.className='ps-edit-btn';btn.textContent='✎ DÜZENLE';btn.title='Yazıları düzenle (E)';
  btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggle();});
  const vbox=document.getElementById('psVersions');
  if(vbox){btn.style.borderLeft='1px solid rgba(239,230,207,.18)';vbox.appendChild(btn);}
  else{Object.assign(btn.style,{position:'fixed',right:'16px',top:'10px',zIndex:700,font:'12px Consolas,monospace',letterSpacing:'.14em',color:'#efe6cf',
    background:'rgba(12,13,10,.82)',border:'1px solid rgba(239,230,207,.18)',padding:'8px 12px',textDecoration:'none'});document.body.appendChild(btn);}

  /* ---------- kaynak dosya ve eşleme ---------- */
  async function load(){
    if(src)return true;
    try{const r=await fetch(location.pathname,{cache:'no-store'});if(!r.ok)throw 0;srcText=await r.text();}
    catch(e){say('DÜZENLEME İÇİN SAYFAYI SUNUCUDAN AÇIN (file:// OLMAZ)');return false;}
    hash=h32(srcText);src=new DOMParser().parseFromString(srcText,'text/html');
    const srcEls=pick([...src.querySelectorAll(ROOT)]);
    map=srcEls.map(s=>{const l=follow(path(s));
      return l&&l.tagName===s.tagName&&norm(l.textContent)===norm(s.textContent)?{s,l,orig:l.innerHTML}:null;}).filter(Boolean);
    if(NOTES){srcNoteEls=[...src.querySelectorAll(NOTES)];noteEls=[...document.querySelectorAll(NOTES)];}
    return true;}

  function applyDraft(){
    for(const [i,html] of Object.entries(draft.items)){const m=map[i];if(m)m.l.innerHTML=html;}
    for(const [i,t] of Object.entries(draft.notes)){if(noteEls[i])noteEls[i].dataset.note=t;}
    for(const [k,v] of Object.entries(draft.fill))setFill(k,v);}

  function setFill(k,v){document.querySelectorAll(`[data-fill="${k}"]`).forEach(el=>{
    const row=el.closest('[data-fill-row]');
    if(v){el.textContent=v;el.className='fill done';if(!editing&&window.psLinkify)psLinkify(el);row&&row.classList.remove('empty');}
    else{el.textContent='DOLDURUN · '+el.dataset.label;el.className='fill';row&&row.classList.add('empty');}});}

  /* ---------- düzenleme modu ---------- */
  async function toggle(){
    if(!editing){if(!await load())return;
      editing=true;wasSunum=document.body.classList.contains('sunum');document.body.classList.remove('sunum');
      document.body.classList.add('ps-edit');
      map.forEach((m,i)=>{m.l.contentEditable='true';m.l.spellcheck=true;m.l.dataset.psEdit=i;});
      document.querySelectorAll('[data-fill]').forEach(el=>{el.contentEditable='true';});
      status(dirty()?'taslak var · kaydetmeyi unutmayın':'yazıya tıklayıp yazın');syncNote(true);
      say('DÜZENLEME AÇIK · YAZIYA TIKLAYIP YAZIN · ENTER: BİTİR, SHIFT+ENTER: ALT SATIR');}
    else{editing=false;document.activeElement&&document.activeElement.blur&&document.activeElement.blur();
      map.forEach(m=>{m.l.removeAttribute('contenteditable');m.l.removeAttribute('spellcheck');delete m.l.dataset.psEdit;});
      document.querySelectorAll('[data-fill]').forEach(el=>{el.removeAttribute('contenteditable');if(el.classList.contains('done')&&window.psLinkify)psLinkify(el);});
      document.body.classList.remove('ps-edit');if(wasSunum)document.body.classList.add('sunum');note.classList.remove('on');
      if(dirty())say('DEĞİŞİKLİKLER TASLAKTA · SİTEYE GİTMESİ İÇİN KAYDET (İNDİR) + GITHUB');}}

  document.addEventListener('input',e=>{if(!editing)return;
    const el=e.target.closest&&e.target.closest('[data-ps-edit],[data-fill]');if(!el)return;
    if(el.hasAttribute('data-fill')){const v=norm(el.textContent);draft.fill[el.dataset.fill]=/^DOLDURUN/.test(v)?'':v;}
    else{const i=+el.dataset.psEdit,m=map[i];if(el.innerHTML===m.orig)delete draft.items[i];else draft.items[i]=el.innerHTML;}
    draft.hash=hash;save();});
  document.addEventListener('focusin',e=>{if(!editing)return;const el=e.target;
    if(el.hasAttribute&&el.hasAttribute('data-fill')&&!el.classList.contains('done')){
      setTimeout(()=>{const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);},0);}});
  document.addEventListener('focusout',e=>{if(!editing)return;const el=e.target;
    if(el.hasAttribute&&el.hasAttribute('data-fill')){const k=el.dataset.fill;setFill(k,draft.fill[k]||'');el.contentEditable='true';}});
  document.addEventListener('paste',e=>{if(!editing||!e.target.closest||!e.target.closest('[contenteditable="true"]'))return;
    e.preventDefault();document.execCommand('insertText',false,(e.clipboardData.getData('text/plain')||'').replace(/\s*\n\s*/g,' '));});

  /* sunucu notu */
  let noteIdx=-1;const ta=note.querySelector('textarea');
  function syncNote(force){if(!NOTES||!editing)return;const i=noteEls.findIndex(s=>s.classList.contains('on'));
    if(i!==noteIdx||force){noteIdx=i;ta.value=i>=0?(noteEls[i].dataset.note||''):'';}}
  setInterval(syncNote,300);
  ta.addEventListener('input',()=>{if(noteIdx<0)return;noteEls[noteIdx].dataset.note=ta.value;
    if(ta.value===srcNoteEls[noteIdx]?.getAttribute('data-note'))delete draft.notes[noteIdx];else draft.notes[noteIdx]=ta.value;draft.hash=hash;save();});

  /* kaydet: kaynak dosyaya değişiklikleri işle, indir */
  function build(){
    const doc=src.cloneNode(true),els=pick([...doc.querySelectorAll(ROOT)]);
    const byPath=new Map(els.map(e=>[path(e).join('.'),e]));
    for(const i of Object.keys(draft.items)){const m=map[i];const d=m&&byPath.get(path(m.s).join('.'));if(d)d.innerHTML=draft.items[i];}
    if(NOTES){const ns=[...doc.querySelectorAll(NOTES)];for(const [i,t] of Object.entries(draft.notes))ns[i]&&ns[i].setAttribute('data-note',t);}
    let out='<!DOCTYPE html>\n'+doc.documentElement.outerHTML.replace(/^(<html[^>]*>)<head>/,'$1\n<head>')+'\n';
    if(srcText.includes('\r\n'))out=out.replace(/\r?\n/g,'\r\n');   // dosyanın satır sonlarını koru
    for(const [k,v] of Object.entries(draft.fill)){
      const esc=v.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      out=out.replace(new RegExp(`(\\n\\s*${k}:\\s*)'(?:[^'\\\\\\n]|\\\\.)*'`),(m,pre)=>`${pre}'${esc}'`);}   // işlevle: değerdeki $ işaretleri özel sayılmaz
    return out;}
  function download(){if(!dirty()){say('DEĞİŞİKLİK YOK');return;}
    const blob=new Blob([build()],{type:'text/html;charset=utf-8'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=FILE;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    saved.classList.add('on');status('indirildi · GitHub’a yükleyin');}
  function reset(){if(!confirm('Bu tarayıcıdaki bütün kaydedilmemiş düzenlemeler silinsin mi? Sayfa yayındaki haline döner.'))return;
    try{localStorage.removeItem(KEY);}catch(e){} location.reload();}

  bar.addEventListener('click',e=>{const a=e.target.closest('button')?.dataset.a;if(!a)return;
    if(a==='prev'||a==='next')window.dispatchEvent(new KeyboardEvent('keydown',{key:a==='next'?'ArrowRight':'ArrowLeft'}));
    else if(a==='note')note.classList.toggle('on');else if(a==='save')download();else if(a==='reset')reset();else if(a==='done')toggle();});
  saved.addEventListener('click',e=>{if(e.target.dataset.a==='close'||e.target===saved)saved.classList.remove('on');});

  /* düzenlerken sayfanın kendi tıklama/tuş davranışı (sayfa çevirme, büyütme) durur */
  const inEditable=t=>t&&(t.isContentEditable||t.tagName==='TEXTAREA'||t.tagName==='INPUT');
  window.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&(e.key==='s'||e.key==='S')&&editing){e.preventDefault();e.stopImmediatePropagation();download();return;}
    if(inEditable(e.target)){e.stopImmediatePropagation();
      if(e.target.isContentEditable){
        if(e.key==='Enter'){e.preventDefault();if(e.shiftKey&&!e.target.hasAttribute('data-fill'))document.execCommand('insertLineBreak');else e.target.blur();}
        else if(e.key==='Escape')e.target.blur();}
      return;}
    if((e.key==='e'||e.key==='E')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.body.classList.contains('lang-en')){e.preventDefault();e.stopImmediatePropagation();toggle();return;}
    if(editing&&e.key==='Escape'){e.stopImmediatePropagation();toggle();}
  },true);
  const ui=t=>t&&t.closest&&t.closest('#psEditBar,#psNote,#psSaved,#psVersions,.ps-edit-btn');
  ['click','touchstart','touchend','mouseover'].forEach(ev=>window.addEventListener(ev,e=>{
    if(editing&&e.isTrusted&&!ui(e.target))e.stopImmediatePropagation();},true));

  /* açılışta bu tarayıcıdaki taslağı geri yükle */
  /* Sayfa yeni sürümle güncellendiyse yazı düzenlemeleri (sıra numarasına bağlı) bırakılır, ama
     doldurulan alanlar adlarıyla taşınır: sayfada hâlâ boş olan her alana taslaktaki değer geri konur. */
  (async()=>{let d=null,old=null;try{d=JSON.parse(localStorage.getItem(KEY)||'null');old=JSON.parse(localStorage.getItem(KEY+':eski')||'null');}catch(e){}
    if(!d&&!old)return;if(!await load())return;
    let updated=false;
    if(d&&d.hash!==hash){try{localStorage.setItem(KEY+':eski',JSON.stringify(d));localStorage.removeItem(KEY);}catch(e){}old=d;d=null;updated=true;}
    const pageFill=(typeof FILL==='object'&&FILL)||{},kept={};
    for(const [k,v] of Object.entries((old&&old.fill)||{}))if(v&&!String(pageFill[k]||'').trim())kept[k]=v;
    draft=Object.assign({items:{},notes:{},fill:{}},d||{});
    draft.fill=Object.assign({},kept,draft.fill);draft.hash=hash;
    const carried=Object.keys(kept).some(k=>!(d&&d.fill&&d.fill[k]));
    if(carried)save();
    applyDraft();
    if(carried)say('SAYFA GÜNCELLENMİŞ · DOLDURDUĞUNUZ ALANLAR KORUNDU · ✎ DÜZENLE → KAYDET');
    else if(updated)say('SAYFA GÜNCELLENMİŞ · ESKİ TASLAK KALDIRILDI');
    else if(dirty())say('BU TARAYICIDA KAYDEDİLMEMİŞ DÜZENLEMELER VAR · ✎ DÜZENLE → KAYDET');})();
})();
