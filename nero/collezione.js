/* Bluèlle — la collezione. I 45 pezzi sono già scritti nella pagina: qui si filtrano, si mettono in ordine e si muovono.
   Niente si ricostruisce, i nodi si spostano e si nascondono. Senza script restano l'elenco intero e l'indice.
   I filtri stanno nell'indirizzo: ?marca=gucci,celine&taglia=M&disponibili=si&ordine=crescente */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,M=w.Moto;
  var $=function(id){return d.getElementById(id);},$$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  var secs=$('secs'),apre=$('apre'),idx=$('idx'),ff=$('ff'),modulo=$('ff-m'),apri=$('apri');
  if(!secs)return;

  /* i vecchi collegamenti collezione.html#p42 portano alla pagina del pezzo */
  var vecchio=/^#p(\d+)$/.exec(w.location.hash);
  if(vecchio&&secs.querySelector('[data-capo="'+vecchio[1]+'"]')){w.location.replace('pezzo-'+vecchio[1]+'.html');return;}

  var calmo=!M||M.calmo,clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var F=$$('.fam',secs).map(function(s){
    return {s:s,u:s.querySelector('ul'),h:s.querySelector('h2'),conta:s.querySelector('.nota'),a:idx.querySelector('a[href="#'+s.id+'"]'),n:0,su:0,x:0,l:0,
      pezzi:$$('li:not(.z)',s).map(function(li){var q=li.dataset;return {li:li,id:q.id,marca:q.marca,taglia:q.taglia,libero:!('venduto' in q),prezzo:+q.prezzo||Infinity};}),
      dettagli:$$('li.z',s).map(function(li){return {li:li,id:li.dataset.id,dopo:+li.dataset.dopo};}).sort(function(a,b){return a.dopo-b.dopo;})};
  });
  var TUTTI=F.reduce(function(L,f){return L.concat(f.pezzi);},[]);

  /* ══ LE SCELTE ══ valgono solo i valori che ci sono nel pannello: il resto dell'indirizzo non si guarda */
  var campi=$$('input',ff),S={marca:[],taglia:[],disponibili:false,ordine:''},fatta=null,trovati=TUTTI.length,liberi=0;
  function valori(nome,solo){return campi.filter(function(c){return c.name===nome&&(!solo||c.checked);}).map(function(c){return c.value;});}
  function leggi(){
    var q=new URLSearchParams(w.location.search);
    ['marca','taglia'].forEach(function(g){
      var v=q.getAll(g).join(',').toLowerCase().split(',');
      S[g]=valori(g).filter(function(x){return v.indexOf(x.toLowerCase())>-1;});
    });
    S.disponibili=q.get('disponibili')==='si';
    S.ordine=valori('ordine').indexOf(q.get('ordine')||'')>0?q.get('ordine'):'';
    campi.forEach(function(c){c.checked=c.name==='disponibili'?S.disponibili:c.name==='ordine'?c.value===S.ordine:S[c.name].indexOf(c.value)>-1;});
  }
  function indirizzo(){
    var q=new URLSearchParams(w.location.search);
    ['marca','taglia','disponibili','ordine'].forEach(function(k){q.delete(k);});
    if(S.marca.length)q.set('marca',S.marca.join(','));
    if(S.taglia.length)q.set('taglia',S.taglia.join(','));
    if(S.disponibili)q.set('disponibili','si');
    if(S.ordine)q.set('ordine',S.ordine);
    var s=q.toString().replace(/%2C/g,',');
    return w.location.pathname+(s?'?'+s:'');
  }
  function passa(p,senza){                        // senza: il gruppo da non guardare, per contare le sue voci
    return (senza==='marca'||!S.marca.length||S.marca.indexOf(p.marca)>-1)&&
      (senza==='taglia'||!S.taglia.length||S.taglia.indexOf(p.taglia)>-1)&&
      (senza==='disponibili'||!S.disponibili||p.libero);
  }
  function ordina(L){                             // prima i disponibili; chi non ha un prezzo dopo chi ce l'ha
    if(!S.ordine)return L;
    var v=S.ordine==='crescente'?1:-1;
    return L.slice().sort(function(a,b){
      return (b.libero-a.libero)||(a.prezzo===b.prezzo?0:a.prezzo===Infinity?1:b.prezzo===Infinity?-1:(a.prezzo-b.prezzo)*v);
    });
  }

  function applica(){
    var chiave=JSON.stringify(S);
    if(chiave===fatta)return;
    var prima=fatta===null;
    fatta=chiave;trovati=liberi=0;
    F.forEach(function(f){
      var L=[],D=f.dettagli.slice(),vivi={};
      f.n=0;
      function dettagli(){while(D.length&&D[0].dopo<=f.n)L.push(D.shift().li);}
      dettagli();
      ordina(f.pezzi).forEach(function(p){
        var si=passa(p);
        p.li.hidden=!si;L.push(p.li);
        if(si){vivi[p.id]=1;f.n++;if(p.libero)liberi++;dettagli();}
      });
      D.forEach(function(z){L.push(z.li);});
      f.dettagli.forEach(function(z){z.li.hidden=!vivi[z.id]||f.n<4;});         // con pochi pezzi il dettaglio lascerebbe un buco
      if(L.some(function(li,i){return f.u.children[i]!==li;}))f.u.append.apply(f.u,L);
      f.s.hidden=f.a.hidden=!f.n;
      trovati+=f.n;
    });
    $('vuota').hidden=!!trovati;
    campi.forEach(function(c){
      var b=c.parentNode.querySelector('b'),n=0;
      if(!b)return;
      TUTTI.forEach(function(p){if((c.name==='disponibili'?p.libero:p[c.name]===c.value)&&passa(p,c.name))n++;});
      b.textContent=n;c.disabled=!n&&!c.checked;
    });
    var scelte=S.marca.length+S.taglia.length+(S.disponibili?1:0)+(S.ordine?1:0);
    $('attivi').textContent=scelte;$('attivi').hidden=!scelte;
    $$('[data-togli]').forEach(function(b){b.disabled=!scelte;});
    if(!prima){parole();if(!calmo&&secs.animate)secs.animate([{opacity:0},{opacity:1}],{duration:700,easing:'ease'});}
    if(M)M.rimisura();
  }

  /* le parole con un numero dentro */
  function parole(){
    var n=trovati;
    if(!w.Sito)return;
    $('conta').textContent=!n?'':n===1?Sito.t('coll_uno','1 pezzo'):liberi===n?Sito.t('coll_tanti','{n} pezzi',{n:n}):
      liberi===1?Sito.t('coll_conta_una','{n} pezzi, 1 disponibile',{n:n}):Sito.t('coll_conta','{n} pezzi, {d} disponibili',{n:n,d:liberi});
    F.forEach(function(f){f.conta.textContent=f.n===1?Sito.t('coll_uno','1 pezzo'):Sito.t('coll_tanti','{n} pezzi',{n:f.n});});
    $('mostra').textContent=!n?Sito.t('coll_nessuno','Nessun pezzo'):n===1?Sito.t('coll_mostra_uno','Mostra 1 pezzo'):Sito.t('coll_mostra','Mostra {n} pezzi',{n:n});
    $('ff-dice').textContent=ff.open?$('conta').textContent||$('mostra').textContent:'';
  }

  /* una scelta nuova: una voce sola nella cronologia per ogni apertura del pannello, così «indietro» torna all'elenco di prima */
  var segnata=false;
  function cambia(){
    try{w.history[segnata?'replaceState':'pushState'](null,'',indirizzo());segnata=ff.open;}catch(e){}
    applica();
    if(w.scrollY>testa.da)w.scrollTo(0,testa.da);
  }
  modulo.addEventListener('change',function(){
    S={marca:valori('marca',true),taglia:valori('taglia',true),disponibili:valori('disponibili',true).length>0,ordine:valori('ordine',true)[0]||''};
    cambia();
  });
  $$('[data-togli]').forEach(function(b){b.addEventListener('click',function(){
    var dentro=ff.contains(b);
    S={marca:[],taglia:[],disponibili:false,ordine:''};
    campi.forEach(function(c){c.checked=c.type==='radio'&&!c.value;});
    cambia();
    if(dentro)campi[0].focus({preventScroll:true});else if(!apri.hidden)apri.focus({preventScroll:true});      // il pulsante premuto sta sparendo
  });});
  w.addEventListener('popstate',function(){leggi();applica();if(ff.open)ff.close();});

  /* ══ IL PANNELLO ══ una finestra vera: il fuoco resta dentro, Esc la chiude, la pagina dietro è ferma */
  function ferma(si){                             // riaprendo, prima Lenis e poi la pagina: così il posto della barra di scorrimento non manca mai e non si sposta niente
    if(M&&M.lenis&&!si)M.lenis.start();
    root.classList.toggle('is-locked',si);
    if(M&&M.lenis&&si)M.lenis.stop();
  }
  if(typeof ff.showModal==='function'){
    apri.hidden=false;
    apri.addEventListener('click',function(){if(!ff.open){segnata=false;ff.showModal();ferma(true);}});
    var fuori=false;
    ff.addEventListener('pointerdown',function(e){fuori=e.target===ff;});
    ff.addEventListener('click',function(e){if(fuori&&e.target===ff)ff.close();});
    ff.addEventListener('close',function(){
      if(ff.open)return;                          // riaperto subito
      ferma(false);segnata=false;apri.focus({preventScroll:true});
    });
  }

  /* ══ L'INDICE, LA TESTATA E I DETTAGLI ══ le misure si prendono prima, scorrendo si scrive e basta */
  var testa={da:120},vh=1,larga=0,margine=0,Z=[],qui=null,linea='',fermo=false,slega=0,filo=idx.querySelector('i');
  function misura(){
    var y=w.scrollY||0;
    vh=w.innerHeight;larga=idx.clientWidth;
    testa.da=Math.max(120,Math.round(apre.getBoundingClientRect().bottom+y-$('nav').offsetHeight));       // la testata si ritira solo quando l'indice è già in alto
    F.forEach(function(f){
      if(!f.n)return;
      f.su=f.s.getBoundingClientRect().top+y;f.x=f.a.offsetLeft;f.l=f.a.offsetWidth;
      margine=parseFloat(w.getComputedStyle(f.s).scrollMarginTop)||120;
    });
    Z=$$('.z:not([hidden]) .pc-foto',secs).map(function(el){
      var r=el.getBoundingClientRect(),i=el.firstElementChild;
      return {i:i,su:r.top+y,h:r.height,s:i.style.transform};
    }).filter(function(z){return z.h;});
  }
  function attiva(f){
    var l=f?'translateX('+f.x+'px) scaleX('+(f.l/100)+')':'scaleX(0)';
    if(l!==linea){linea=l;filo.style.transform=l;}
    if(f===qui)return;
    if(qui)qui.a.removeAttribute('aria-current');
    qui=f;
    if(f){f.a.setAttribute('aria-current','true');idx.scrollTo({left:f.x+f.l/2-larga/2,behavior:calmo?'auto':'smooth'});}
  }
  function passo(y){
    if(!fermo){
      var f=null;
      F.forEach(function(x){if(x.n&&(!f||x.su<=y+vh*.4))f=x;});
      attiva(f);
    }
    if(!calmo)Z.forEach(function(z){              // il dettaglio si avvicina mentre attraversa lo schermo
      var a=z.su-y;
      if(a>vh*1.1||a+z.h<-vh*.1)return;
      var s='scale('+(1+.16*clamp((vh-a)/(vh+z.h),0,1)).toFixed(4)+')';
      if(s!==z.s){z.s=s;z.i.style.transform=s;}
    });
  }
  function libera(){w.clearTimeout(slega);fermo=false;M.sveglia();}
  if(M)idx.addEventListener('click',function(e){
    var a=e.target.closest('a'),f=F.filter(function(x){return x.a===a;})[0];
    if(!f||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    attiva(f);fermo=true;w.clearTimeout(slega);slega=w.setTimeout(libera,1700);                             // la linea va dritta alla voce toccata
    M.vai(f.su-margine,function(){libera();f.h.tabIndex=-1;f.h.focus({preventScroll:true});});
  });

  /* ══ LA SECONDA FOTO ══ solo con il mouse, e solo quella del pezzo su cui ti fermi */
  if(M&&M.mouse){
    var sopra=null,attesa=0;
    secs.addEventListener('pointerover',function(e){
      var a=e.target.closest('.pc');
      if(a===sopra)return;
      sopra=a;w.clearTimeout(attesa);
      if(!a||a.classList.contains('is-sold')||a.parentNode.classList.contains('z')||a.querySelector('.b'))return;
      attesa=w.setTimeout(function(){
        var i=new Image();
        i.className='b';i.alt='';i.width=720;i.height=960;i.src='media/c/'+a.parentNode.dataset.id+'-b.webp';
        a.querySelector('.pc-foto').appendChild(i);
        i.decode().then(function(){i.classList.add('pronta');},function(){i.remove();});
      },80);
    });
    secs.addEventListener('pointerleave',function(){sopra=null;w.clearTimeout(attesa);});
  }

  /* ══ TORNARE DOVE SI ERA ══ quando si lascia la pagina si segna il pezzo toccato (o il primo che si vede) e a che altezza sta:
     al ritorno, rimessi i filtri, sta allo stesso posto. offsetTop non conta le comparse, che spostano i pezzi di poco */
  var RICORDO='bl_coll',toccato=null;
  secs.addEventListener('click',function(e){
    var a=e.target.closest('.pc');
    if(a&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)toccato=a.parentNode;
  });
  w.addEventListener('pageshow',function(){toccato=null;});
  w.addEventListener('pagehide',function(){
    var y=Math.round(w.scrollY||0),o={q:w.location.search,y:y},li=toccato;
    if(!li)li=$$('.pc-griglia>li:not([hidden])',secs).filter(function(x){return x.offsetTop+x.offsetHeight>y+120;})[0];
    if(li){o.id=li.dataset.id;o.z=li.classList.contains('z');o.a=li.offsetTop-y;}
    try{w.sessionStorage.setItem(RICORDO,JSON.stringify(o));}catch(e){}
  });
  function torna(){
    var t=w.performance&&w.performance.getEntriesByType?w.performance.getEntriesByType('navigation')[0]:null,o=null,li=null,mosso=false;
    if(!t||(t.type!=='back_forward'&&t.type!=='reload'))return;
    try{o=JSON.parse(w.sessionStorage.getItem(RICORDO));}catch(e){}
    if(!o||o.q!==w.location.search||!(o.y>0))return;
    if(/^\d+$/.test(o.id))li=secs.querySelector('li'+(o.z?'.z':':not(.z)')+'[data-id="'+o.id+'"]:not([hidden])');
    function rimetti(){if(!mosso)w.scrollTo(0,li&&isFinite(o.a)?li.offsetTop-o.a:o.y);}
    ['wheel','touchstart','pointerdown','keydown'].forEach(function(e){w.addEventListener(e,function(){mosso=true;},{passive:true,once:true});});
    rimetti();
    if(d.fonts&&d.fonts.ready)d.fonts.ready.then(rimetti);                       // arrivano i caratteri e qualche nome va a capo in un altro punto
    if(d.readyState!=='complete')w.addEventListener('load',rimetti,{once:true});
    $$('.su',secs).forEach(function(el){          // quello che era già in vista non rifà la sua comparsa
      var r=el.getBoundingClientRect();
      if(r.bottom>0&&r.top<w.innerHeight){el.classList.add('visto','is-in');el.classList.remove('su');}
    });
  }

  leggi();applica();
  if(w.Sito)w.Sito.quando(function(){parole();if(M)M.rimisura();});
  torna();
  root.classList.remove('attesa-filtri');
  if(M){M.misura(misura);M.testata(testa);M.passo(passo);}
})();
