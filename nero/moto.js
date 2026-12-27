/* Bluèlle — il movimento, uno solo per tutte le pagine.
   Scorrimento morbido (Lenis), comparse (class="su"), titoli che salgono lettera per lettera (data-split),
   testata che si ritira scendendo; sulla home anche i video, il loro scorrere lento e la foto che si assesta.
   Un solo requestAnimationFrame: parte quando la pagina si muove e si ferma quando non c'è più niente da
   muovere. Le misure si prendono prima, mai mentre si scorre, e si rifanno solo se qualcosa cambia misura.
   Se questo script non parte, o si è chiesto meno movimento, è già tutto visibile (lo stile è in base.css).

   Per gli altri script della pagina, che vengono dopo:
     Moto.passo(fn)      fn(y, dy, dt) a ogni fotogramma in cui la pagina si muove; se restituisce true ne chiede un altro
     Moto.misura(fn)     fn() subito e ogni volta che le misure cambiano: qui si legge, nel passo si scrive e basta
     Moto.sveglia()      chiede un fotogramma (è cambiato qualcosa anche senza scorrere)
     Moto.rimisura()     chiede di rifare le misure
     Moto.comparse(el)   guarda le comparse e i titoli dentro el (pezzi aggiunti da uno script)
     Moto.vai(y, fatto)  porta la pagina all'altezza y, con lo stesso scorrimento
     Moto.interi()       i titoli che stanno entrando tornano subito testo normale (lo chiede sito.js prima di riscriverli)
     Moto.testata(o)     accende la testata (nella scheda e in collezione; altrove parte da sola)
     Moto.calmo          true se si è chiesto meno movimento */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement;
  if(w.Moto)return;
  root.classList.add('moto');
  var chiedi=function(q){return !!(w.matchMedia&&w.matchMedia(q).matches);};
  var calmo=chiedi('(prefers-reduced-motion: reduce)'),mouse=chiedi('(hover: hover) and (pointer: fine)');
  var arrivo=root.classList.contains('passaggio');          // si arriva da un'altra pagina: è la linea a scoprire quello che c'è già
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  function suDi(s,r){var L=$$(s,r);if(r&&r!==d&&r.matches&&r.matches(s))L.unshift(r);return L;}

  /* ══ il passo ══ */
  var passi=[],misure=[],id=0,sporco=false,ultimo=0,quadro=16.7,correva=false,y=w.scrollY||0,lenis=null;
  function sveglia(){if(!id)id=w.requestAnimationFrame(giro);}
  function rimisura(){sporco=true;sveglia();}
  function prova(L,i,a,b,c){                    // un errore in un pezzo non ferma tutto il resto, ma si vede
    try{return L[i](a,b,c);}
    catch(e){L[i]=function(){};w.setTimeout(function(){throw e;},0);}
  }
  function giro(t){
    id=0;
    var dt=t-ultimo,i,ancora=false;
    ultimo=t;
    if(dt>3&&dt<50)quadro+=(dt-quadro)*.15;else if(!(dt>0&&dt<400))dt=quadro;
    if(sporco){sporco=false;for(i=0;i<misure.length;i++)prova(misure,i);}
    if(lenis){
      if(!correva)lenis.time=t-quadro;          // si riparte da fermi: un fotogramma, non tutto il tempo passato
      lenis.raf(t);
      ancora=correva=lenis.isScrolling==='smooth';
    }
    var ora=w.scrollY||0,dy=ora-y;y=ora;
    for(i=0;i<passi.length;i++)if(prova(passi,i,ora,dy,dt)===true)ancora=true;
    if(ancora)sveglia();
  }
  function passo(fn){passi.push(fn);sveglia();}
  function misura(fn){misure.push(fn);prova(misure,misure.length-1);sveglia();}
  w.addEventListener('scroll',sveglia,{passive:true});
  var attesa=0;
  w.addEventListener('resize',function(){w.clearTimeout(attesa);attesa=w.setTimeout(rimisura,90);},{passive:true});
  w.addEventListener('load',rimisura);
  w.addEventListener('pageshow',function(e){if(e.persisted){correva=false;rimisura();}});
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(rimisura);
  if('ResizeObserver' in w){
    var ro=new ResizeObserver(rimisura);
    ro.observe(d.body);
    $$('main > *').forEach(function(el){ro.observe(el);});
  }

  /* ══ scorrimento morbido: solo con mouse e trackpad, sul telefono resta quello vero ══ */
  if(!calmo&&mouse&&typeof w.Lenis==='function'){
    try{
      lenis=new w.Lenis({duration:.82,smoothWheel:true,wheelMultiplier:1});
      var vaiA=lenis.scrollTo;
      lenis.scrollTo=function(){sveglia();return vaiA.apply(lenis,arguments);};      // la rotella e chiunque chieda di muoversi svegliano il passo
      w.blLenis=lenis;
      w.Lenis=function(){return lenis;};        // chi ne chiede un altro riceve questo: due insieme si tirerebbero la pagina
      /* Tab passa all'elemento dopo: uno scorrimento ancora in corso lo porterebbe fuori dallo schermo */
      w.addEventListener('keydown',function(e){if(e.key==='Tab'&&lenis&&lenis.isScrolling==='smooth')lenis.scrollTo(w.scrollY||0,{immediate:true,force:true});},true);
    }catch(e){lenis=null;}
  }
  var dolce=function(t){return Math.min(1,1-Math.pow(1-t,4));};
  function vai(alto,fatto){
    alto=Math.max(0,Math.round(alto));
    if(lenis){lenis.scrollTo(alto,{duration:1.04,easing:dolce,onComplete:fatto});return;}
    if(fatto){
      if(Math.abs((w.scrollY||0)-alto)<2)fatto();
      else if('onscrollend' in w)w.addEventListener('scrollend',function(){fatto();},{once:true});
      else w.setTimeout(fatto,900);
    }
    w.scrollTo({top:alto,behavior:calmo?'auto':'smooth'});
  }
  /* i collegamenti dentro la stessa pagina: ci si arriva scorrendo, sotto la testata */
  d.addEventListener('click',function(e){
    if(!lenis||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    var a=e.target.closest&&e.target.closest('a[href*="#"]');
    if(!a||a.target==='_blank'||a.pathname!==w.location.pathname||a.host!==w.location.host||a.hash.length<2)return;
    var el=null;try{el=d.getElementById(decodeURIComponent(a.hash.slice(1)));}catch(err){}
    if(!el)return;
    var su=parseFloat(w.getComputedStyle(el).scrollMarginTop)||86;
    vai(el.getBoundingClientRect().top+(w.scrollY||0)-su);
  });

  /* ══ comparse: una volta sola, a gruppi, poco dopo che entrano ══
     Finita l'entrata la classe se ne va: il blocco torna com'è scritto nel suo stile. */
  var COMPARSE='.su,.reveal,.rv',occhio=null;
  function acceso(el){el.classList.add('visto','visible','is-in');}
  function pulisci(L){w.setTimeout(function(){L.forEach(function(el){el.style.transitionDelay='';el.classList.remove('su','visto');});},1900);}
  if(!calmo&&'IntersectionObserver' in w)occhio=new IntersectionObserver(function(L){
    var n=0,fatti=[];
    L.forEach(function(v){
      var el=v.target;
      if(!v.isIntersecting&&v.boundingClientRect.bottom>0)return;     // è ancora sotto: aspetta
      occhio.unobserve(el);
      if(v.isIntersecting&&n++)el.style.transitionDelay=Math.min(n-1,4)*70+'ms';
      acceso(el);fatti.push(el);
    });
    if(fatti.length)pulisci(fatti);
  },{rootMargin:'0px 0px -6% 0px'});

  /* ══ titoli: ogni lettera sale da sotto la riga ══
     Il titolo si divide solo per il tempo dell'entrata, poi torna testo normale: si seleziona, si cerca, si traduce.
     Restano <br>, <em> e <span>; ogni lettera tiene il posto che aveva nella parola intera (lo scarto si misura). */
  var LEGATE=/[\u0590-\u08ff]/,SENZA_SPAZI=/[\u3040-\u30ff\u3400-\u9fff]/;
  function lettere(p){return p.match(/[^\u0300-\u036f][\u0300-\u036f]*/g)||[p];}
  function parole(s){                           // [testo, da, a]
    var L=[],re=/\S+/g,m;
    while((m=re.exec(s))){
      var da=m.index;                            // una parola lunga può andare a capo sul trattino (.ni-l): divisa in lettere fa lo stesso
      (m[0].length>13&&m[0].match(/[^-]+-*|-+/g)||[m[0]]).forEach(function(x){L.push([x,da,da+=x.length]);});
    }
    if(!SENZA_SPAZI.test(s)||!w.Intl||!Intl.Segmenter)return L;
    var R=[],seg=new Intl.Segmenter(root.lang||'ja',{granularity:'word'});      // giapponese e cinese: si va a capo tra le parole
    L.forEach(function(p){
      var prima=null;
      Array.from(seg.segment(p[0])).forEach(function(x){
        if(prima&&!x.isWordLike){prima[0]+=x.segment;prima[2]+=x.segment.length;return;}       // la punteggiatura resta con la parola
        prima=[x.segment,p[1]+x.index,p[1]+x.index+x.segment.length];R.push(prima);
      });
    });
    return R;
  }
  function testiDi(el){
    var L=[],c=d.createTreeWalker(el,4),n;
    while((n=c.nextNode()))if(/\S/.test(n.data))L.push(n);
    return L;
  }
  function detto(el){                           // il titolo come si legge a voce: dove va a capo c'è uno spazio
    var c=el.cloneNode(true);
    $$('br',c).forEach(function(b){b.parentNode.replaceChild(d.createTextNode(' '),b);});
    return c.textContent.replace(/\s+/g,' ').trim();
  }
  function dividi(el){
    var testo=detto(el);
    if(!testo)return 0;
    var intere=LEGATE.test(testo),veri=testiDi(el),r=d.createRange(),n=0;
    /* 1. dove sta ogni lettera adesso */
    var P=veri.map(function(nodo){return parole(nodo.data).map(function(p){
      var L=(intere?[p[0]]:lettere(p[0])),da=p[1];
      n+=L.length;
      return {da:p[1],a:p[2],lettere:L.map(function(t){r.setStart(nodo,da);r.setEnd(nodo,da+t.length);da+=t.length;return {t:t,x:r.getBoundingClientRect().left};})};
    });});
    /* 2. una copia con le lettere staccate */
    var copia=el.cloneNode(true),finti=testiDi(copia),i=0,passoL=Math.min(1,34/n),C=[];
    finti.forEach(function(nodo,k){
      var f=d.createDocumentFragment(),da=0,s=nodo.data;
      P[k].forEach(function(p){
        if(p.da>da)f.appendChild(d.createTextNode(s.slice(da,p.da)));
        da=p.a;
        var W=d.createElement('span');W.className='w';W.setAttribute('aria-hidden','true');
        C.push(p.lettere.map(function(o){
          var c=d.createElement('span');c.className='c';c.textContent=o.t;
          c.style.setProperty('--i',(i++*passoL).toFixed(2));
          W.appendChild(c);o.c=c;return o;
        }));
        f.appendChild(W);
      });
      if(da<s.length)f.appendChild(d.createTextNode(s.slice(da)));
      nodo.parentNode.replaceChild(f,nodo);
    });
    el._intero=[].slice.call(el.childNodes);
    if(/^H\d$/.test(el.nodeName)&&!el.hasAttribute('aria-label')){el.setAttribute('aria-label',testo);el._voce=true;}
    el.classList.add('split');
    el.replaceChildren.apply(el,[].slice.call(copia.childNodes));
    /* 3. lo scarto tra lettera e lettera (la crenatura) si rimette, in em */
    var X=C.map(function(L){return L.map(function(o){return o.c.getBoundingClientRect().left;});});
    C.forEach(function(L,k){
      var corpo=L.length>1?parseFloat(w.getComputedStyle(L[0].c).fontSize)||16:16;
      for(var j=1;j<L.length;j++){
        var s=(L[j].x-L[j-1].x)-(X[k][j]-X[k][j-1]);
        if(Math.abs(s)>.01&&Math.abs(s)<corpo*.4)L[j].c.style.marginLeft=(s/corpo).toFixed(4)+'em';
      }
    });
    return i*passoL;
  }
  function ricomponi(el){
    w.clearTimeout(el._fine);
    if(el._intero){el.replaceChildren.apply(el,el._intero);el._intero=null;}
    if(el._voce){el.removeAttribute('aria-label');el._voce=false;}
    el.classList.remove('split');
  }
  function entra(el){
    if(el.classList.contains('is-in'))return;
    var n=dividi(el);
    if(n)void el.offsetWidth;                     // la partenza deve essere già disegnata
    el.classList.add('is-in');
    if(n)el._fine=w.setTimeout(function(){ricomponi(el);},Math.round(n*26+120+1100+90));
  }
  /* prima che sito.js riscriva i testi: un titolo che sta entrando torna ai suoi nodi veri, intero e già al suo posto.
     Se no la traduzione finirebbe nella copia divisa in lettere, e alla fine dell'entrata tornerebbe il testo di prima */
  function interi(){$$('.split').forEach(function(el){el.classList.add('is-in');ricomponi(el);});}
  var pronte=false,tradotti=false,titoli=null;
  if(occhio)titoli=new IntersectionObserver(function(L){
    L.forEach(function(v){
      if(!v.isIntersecting&&v.boundingClientRect.bottom>0)return;
      titoli.unobserve(v.target);
      if(v.isIntersecting&&!(arrivo&&y<4))entra(v.target);else v.target.classList.add('is-in');
    });
  },{rootMargin:'0px 0px -6% 0px'});

  function inVista(el){var r=el.getBoundingClientRect();return r.bottom>0&&r.top<w.innerHeight;}
  function comparse(dove){
    var C=suDi(COMPARSE,dove).filter(function(el){return !el.classList.contains('visto');});
    if(!occhio)C.forEach(acceso);
    else{
      var gia=arrivo&&dove===d?C.filter(inVista):[];
      gia.forEach(function(el){acceso(el);el.classList.remove('su');});             // la linea sta scoprendo la pagina: qui è già tutto fermo
      C.forEach(function(el){if(gia.indexOf(el)<0)occhio.observe(el);});
    }
    suDi('[data-split]:not(.is-in)',dove).forEach(function(el){
      if(!titoli)el.classList.add('is-in');
      else if(pronte&&tradotti)titoli.observe(el);
    });
  }
  /* i titoli partono quando c'è il loro carattere (se tarda, dopo un secondo con quello che c'è) e i testi sono quelli giusti (parti, in fondo) */
  function scrivi(){if(pronte)return;pronte=true;comparse(d);}
  if(titoli&&d.fonts&&d.fonts.load&&d.querySelector('[data-split]')){
    if(arrivo)scrivi();
    else Promise.all([d.fonts.load('300 1em "Open Sans"'),d.fonts.load('400 1em "Serif Titoli"')]).then(scrivi,scrivi);
    w.setTimeout(scrivi,1000);
  }else pronte=true;

  /* ══ la testata si ritira scendendo e torna risalendo, uguale dappertutto ══
     o.da      fin dove resta sempre in vista (120 pixel)
     o.piena   l'elemento da cui in giù la testata diventa nera, perché sotto non c'è più un'immagine
     o.fino    oppure l'elemento con le immagini: diventa nera quando finisce
     senza niente: nera appena la pagina si muove */
  var nav=d.getElementById('nav'),testataViva=false;
  function testata(o){
    if(!nav||testataViva)return;
    testataViva=true;o=o||{};
    var su=false,piena=false,soglia=8,ref=y,fuoco=false;
    function metti(v){if(v!==su){su=v;nav.classList.toggle('is-su',v);d.body.classList.toggle('nav-up',v);}}
    if(o.piena||o.fino)misura(function(){
      var r=(o.piena||o.fino).getBoundingClientRect(),sy=w.scrollY||0;
      soglia=o.piena?r.top+sy+8:r.top+sy+r.height*.985;
    });
    passo(function(ora){
      if(ora<=(o.da||120)){ref=ora;metti(false);}
      else if(ora>ref+4){ref=ora;if(!fuoco&&!calmo)metti(true);}
      else if(ora<ref-4){ref=ora;metti(false);}
      if((ora>soglia)!==piena){piena=!piena;nav.classList.toggle('is-piena',piena);}
    });
    /* con la tastiera: finché il fuoco è nella testata, la testata si vede */
    nav.addEventListener('focusin',function(){fuoco=!!nav.querySelector(':focus-visible');if(fuoco)metti(false);});
    nav.addEventListener('focusout',function(){fuoco=false;});
  }

  /* ══ LA HOME ══ */
  var casa=d.getElementById('home-showcase');
  if(casa)testata({fino:casa});
  else if(!d.getElementById('film')&&!d.getElementById('secs'))testata();     // scheda e collezione la accendono dal loro script

  /* i video: girano solo quelli che si vedono; prima che si muovano resta la foto, poi una dissolvenza */
  if(casa)(function(){
    var V=$$('video',casa).map(function(v){return {v:v,m:v.parentNode,s:v.closest('.rx-panel')||v.parentNode,on:false,coperto:false};});
    if(!V.length)return;
    var fermi=calmo||!!(navigator.connection&&navigator.connection.saveData);
    if(fermi){V.forEach(function(o){o.v.removeAttribute('autoplay');o.v.pause();});return;}    // meno movimento o pochi dati: restano le foto
    var bloccati=false;
    function carica(v){if(v.preload==='none'){v.preload='auto';v.load();}}
    function regola(o){
      if(o.on&&!o.coperto&&!d.hidden){
        carica(o.v);
        if(o.v.paused){var p=o.v.play();if(p&&p.catch)p.catch(function(){bloccati=true;});}
      }else if(!o.v.paused)o.v.pause();
    }
    V.forEach(function(o,i){
      o.v.muted=true;o.v.playsInline=true;
      var vivo=function(e){
        if(!(o.v.currentTime>0)&&!(e&&e.type==='playing'))return;
        o.v.removeEventListener('playing',vivo);o.v.removeEventListener('timeupdate',vivo);
        o.m.classList.add('is-live');
        if(V[i+1])w.setTimeout(function(){carica(V[i+1].v);},1200);      // mentre uno gira si prepara il successivo
      };
      o.v.addEventListener('playing',vivo);o.v.addEventListener('timeupdate',vivo);
      vivo();
    });
    if('IntersectionObserver' in w){
      var vista=new IntersectionObserver(function(L){
        L.forEach(function(e){V.forEach(function(o){if(o.s===e.target){o.on=e.isIntersecting;regola(o);}});});
      },{rootMargin:'0px'});
      V.forEach(function(o){vista.observe(o.s);});
    }else V.forEach(function(o){o.on=true;regola(o);});
    /* il secondo video resta fermo dietro ai capi: quando il primo capo lo copre tutto, si ferma */
    var vz=d.getElementById('vetrina'),capi=vz?$$('.vz-p',vz):[],dentro=vz&&V.filter(function(o){return vz.contains(o.v);})[0];
    if(dentro&&capi.length)passo(function(){
      var c=capi.some(function(p){return p.classList.contains('is-on')&&(!p.style.transform||p.style.transform==='none');});
      if(c!==dentro.coperto){dentro.coperto=c;regola(dentro);}
    });
    var tutti=function(){V.forEach(regola);};
    d.addEventListener('visibilitychange',tutti);
    w.addEventListener('pageshow',tutti);
    d.addEventListener('pointerdown',function(){if(bloccati){bloccati=false;tutti();}},{passive:true});     // risparmio energia: al primo tocco si riprova
  })();

  /* le scene dei video scorrono più piano della pagina, le parole un po' di più */
  if(casa&&!calmo)(function(){
    var stretto=w.matchMedia('(max-width:899px),(max-aspect-ratio:1/1)'),vh=1;
    var P=$$('.rx-panel',casa).map(function(p){return {el:p,media:p.querySelector('.rx-panel-media'),testo:p.querySelector('.rx-title,.rx-scene'),a:'',b:''};});
    misura(function(){
      var sy=w.scrollY||0;
      vh=w.innerHeight;
      P.forEach(function(p){
        var fermo=w.getComputedStyle(p.el).position==='sticky',b=p.el.getBoundingClientRect(),c=p.el.parentNode.getBoundingClientRect();
        p.h=b.height||vh*1.1;
        p.su=(fermo?c.top:b.top)+sy;p.giu=fermo?c.bottom+sy-p.h:null;      // quello fermo si stacca quando finisce il suo spazio
        p.t=p.testo?p.testo.offsetHeight/2:0;
      });
    });
    passo(function(y){
      P.forEach(function(p){
        var top=p.su-y;
        if(p.giu!=null&&top<0)top=Math.min(0,p.giu-y);
        if(top>vh*1.2)top=vh*1.2;else if(top<-p.h)top=-p.h;
        var a='translate3d(0,'+clamp(-top*.733333-p.h/30,-p.h*.7,p.h*.7).toFixed(2)+'px,0)';
        if(p.media&&a!==p.a){p.a=a;p.media.style.transform=a;}
        if(!p.testo)return;
        var ty=clamp(-top/p.h*p.t,-p.t,p.t);
        if(stretto.matches)ty=Math.min(ty,p.h/11);          // sul telefono la barra si ferma sul bordo del video, senza tagliarsi
        var b='translate3d(0,'+ty.toFixed(2)+'px,0)';
        if(b!==p.b){p.b=b;p.testo.style.transform=b;}
      });
    });
  })();

  /* ══ la foto che si assesta mentre entra (.pk-reveal) ══ */
  if(!calmo)$$('.pk-reveal').forEach(function(fig){
    var img=fig.querySelector('img');
    if(!img)return;
    var da=0,a=1,p=-1,scritto='';
    misura(function(){
      var r=fig.getBoundingClientRect(),sy=w.scrollY||0,vh=w.innerHeight;
      da=r.top+sy-vh;a=r.top+sy-vh*.38;
    });
    passo(function(y,dy,dt){
      var q=clamp((y-da)/(a-da||1),0,1);
      if(p<0)p=q;
      p+=(q-p)*(1-Math.exp(-dt*.00667));                      // segue lo scorrimento con poco più di mezzo secondo di ritardo
      var fermo=Math.abs(q-p)<.0008;if(fermo)p=q;
      var s='scale('+(1.12-.12*p).toFixed(4)+')';
      if(s!==scritto){scritto=s;img.style.transform=s;}
      return !fermo;
    });
  });

  /* quante righe prende il nome di un capo sul telefono. Taglia e stato ne hanno una ciascuno: se in una lingua ne prendono
     di più contano anche quelle, più basse (0,7). Il capo sale e si stringe di conseguenza (--l in pezzo.css e home.css) */
  function righe(blocco){
    var n=-1.4;
    $$('.t1,.nota',blocco).forEach(function(el,i){n+=Math.round(el.offsetHeight/parseFloat(w.getComputedStyle(el).lineHeight))*(i?.7:1);});
    return Math.round(n*10)/10;
  }

  /* da computer il nome sta accanto al capo. Se in un'altra lingua una parola è così lunga da arrivargli addosso, il nome si stringe
     quanto basta. sil: la sagoma del capo, riga per riga [da, a] in centesimi; senza, vale la sua casella (--bx --bw --by --bh) */
  var sotto=w.matchMedia('(max-width:739px),(max-width:899px) and (min-height:501px),(max-aspect-ratio:1/1)');
  function stringi(nome,capo,sil){
    if(nome.style.fontSize)nome.style.fontSize='';
    if(sotto.matches)return;                                  // sul telefono il nome sta sotto il capo
    var q=capo.getBoundingClientRect(),v=function(k){return parseFloat(capo.style.getPropertyValue(k));},rtl=root.dir==='rtl',S=sil,i,k;
    if(!S||!S.length){
      var a=(v('--bx')-v('--bw')/2)*100,b=(v('--bx')+v('--bw')/2)*100,su=v('--by')-v('--bh')/2,giu=v('--by')+v('--bh')/2;
      for(S=[],i=0;i<40;i++)S.push(i/40>=su&&i/40<=giu?[a,b]:0);
    }
    for(k=0;k<3;k++){
      /* le righe del nome: mentre entra valgono i riquadri delle parole, poi il testo. In altezza conta il corpo, uguale nei due casi */
      var o=nome.getBoundingClientRect(),corpo=parseFloat(w.getComputedStyle(nome).fontSize),r=d.createRange(),Q=$$('.w',nome).map(function(e){return e.getBoundingClientRect();}),f=1;
      if(!Q.length)testiDi(nome).forEach(function(t){r.selectNodeContents(t);Q=Q.concat([].slice.call(r.getClientRects()));});
      Q.forEach(function(p){
        if(p.width<3)return;
        S.forEach(function(s,j){
          var y=q.top+(j+.5)/S.length*q.height;
          if(!s||Math.abs(y-(p.top+p.bottom)/2)>corpo*.54)return;
          var posto=rtl?o.right-q.left-s[1]/100*q.width:q.left+s[0]/100*q.width-o.left,largo=rtl?o.right-p.left:p.right-o.left;
          if(largo>posto-4)f=Math.min(f,(posto-10)/largo);
        });
      });
      if(!(f<1))return;
      nome.style.fontSize=(corpo*Math.max(f,.6)).toFixed(2)+'px';
    }
  }

  w.Moto={righe:righe,stringi:stringi,passo:passo,misura:misura,sveglia:sveglia,rimisura:rimisura,comparse:comparse,interi:interi,vai:vai,testata:testata,calmo:calmo,mouse:mouse,lenis:lenis};
  /* si parte quando i testi giusti sono in pagina, e si torna qui ogni volta che cambiano: un titolo già entrato non ripete l'entrata */
  function parti(){tradotti=true;comparse(d);rimisura();}
  if(w.Sito&&w.Sito.quando)w.Sito.quando(parti);else parti();
})();
