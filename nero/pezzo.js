/* Bluèlle — la pagina di un pezzo: il film, la scheda, le foto a schermo intero, il pulsante.
   Il passo è quello di moto.js (Moto.passo), uno solo per tutta la pagina: le posizioni si leggono in misura(),
   mentre si scorre si scrive e basta. Il capo lo muove film.js (o giro.js quando gira in 3D).
   Il pagamento è un collegamento scritto nella pagina: qui non passa nessun indirizzo. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,body=d.body,M=w.Moto,S=w.Sito;
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var dove=function(el){return el.getBoundingClientRect();};

  /* ══ IL FILM ══ tempi in schermi di scorrimento */
  if(!M||!w.blFilm)root.classList.remove('film');              // manca un pezzo: resta la scheda, ferma e intera
  var ATTIVO=root.classList.contains('film');
  var FD=JSON.parse($('#filmData').textContent),T=FD.t;
  var film=$('#film'),stage=$('.fl-st',film),capo=$('.capo',film),scheda=$('#scheda'),colonna=$('.sk-col',scheda);
  var ident=$('.fl-id',film),nome=$('.t1',ident),dida=$$('.fl-dida span',film),comprasu=$('.sk-buy',film),compra=$('#bxBuy'),ombra=$('.fl-sh',film);
  var bar=$('#ppBar'),track=$('#bxTrack');
  var L=1,vw=1,vh=1,desk=false,filmTop=0,schedaTop=0,fine=0,buyTop=0,buyBottom=0,A0=null,B0=null,finCol=0,sporca=true;

  /* scrive solo quello che cambia */
  var scritto={};
  function set(k,el,p,v){if(scritto[k]!==v){scritto[k]=v;el.style.setProperty(p,v);}}

  /* le righe scritte, una per una: [sinistra, su, destra, giù] rispetto al palco. Mentre il nome sta entrando
     le lettere sono spostate: valgono i riquadri delle parole, che sono già al loro posto */
  function righe(el,o){
    var W=$$('.w',el),r=d.createRange(),Q;
    if(W.length)Q=W.map(dove);else{r.selectNodeContents(el);Q=[].slice.call(r.getClientRects());}
    return Q.filter(function(q){return q.width>2;}).map(function(q){return [q.left-o.left,q.top-o.top,q.right-o.left,q.bottom-o.top];});
  }
  function misura(){
    vw=root.clientWidth;vh=w.innerHeight;desk=vw>=vh&&(vw>=900||vw>=740&&vh<=500);
    if(desk)track.removeAttribute('tabindex');else track.tabIndex=0;      // qui le foto scorrono: anche con le frecce della tastiera
    var sy=w.scrollY||0,fondo=desk?parseFloat(w.getComputedStyle(compra).bottom)||0:0;
    compra.style.position='static';                             // il suo posto vero, anche se adesso è attaccato al fondo dello schermo
    var b=dove(compra),st=dove(scheda).top;
    if(ATTIVO){
      if(!desk){                                                // il nome può prendere più righe che in italiano: il capo gli lascia il posto
        var n=Math.round(nome.offsetHeight/parseFloat(w.getComputedStyle(nome).lineHeight)),c=w.getComputedStyle(capo).getPropertyValue('--l').trim();
        if(n&&String(n)!==c&&Math.max(n,+c)>2)capo.style.setProperty('--l',n);
      }
      L=stage.offsetHeight||vh;
      filmTop=dove(film).top+sy;schedaTop=st+sy;fine=(schedaTop-filmTop)/L;
      /* la prima foto della scheda, nel punto dove si troverà ad arrivo finito */
      var li=$('li',track),im=$('img',li),r=dove(li),nw=+im.getAttribute('width')||3,nh=+im.getAttribute('height')||4;
      var fw=Math.min(r.width,r.height*nw/nh),fh=fw*nh/nw,fx=r.left+track.scrollLeft+(r.width-fw)/2,fy=r.top-st+(r.height-fh)/2;
      var R=FD.reg||[1,0,0],mw=fw/R[0],scritte=null;
      A0=null;
      if(desk){
        /* il pulsante: da dove sta nel film a dove sta nella scheda */
        scritto={};comprasu.style.width=comprasu.style.transform='';ident.style.transform='none';
        var a=dove(comprasu),s0=dove(stage),verso=w.getComputedStyle(root).direction==='rtl'?'left':'right',giu=Math.min(b.bottom-st,vh-fondo);
        A0={w:a.width};B0={w:b.width,x:b[verso]-a[verso],y:giu-(a.bottom-s0.top)};
        finCol=giu-a.height-(dove(colonna).top-st);
        /* dove stanno il nome e il prezzo: il capo, avvicinandosi, non ci passa sotto */
        scritte=[[a.left-s0.left,a.top-s0.top,a.right-s0.left,a.bottom-s0.top]].concat(righe(nome,s0));
        $$('.nota',ident).forEach(function(el){scritte=scritte.concat(righe(el,s0));});
        scritte.sort(function(p,q){return p[1]-q[1];});
      }else ombra.style.height=(L-ident.offsetTop+26)+'px';     // sul telefono il nero dietro al nome comincia sotto il capo
      w.blFilm.misura({x:capo.offsetLeft,y:capo.offsetTop,w:capo.offsetWidth,h:capo.offsetHeight,vw:vw,vh:vh,L:L,desk:desk,scritte:scritte,
        cx:vw/2,cy:desk?64+(vh-64)/2:64+(vh-64-120)/2,
        meta:{x:fx-R[1]*mw,y:fy-R[2]*mw*4/3,w:mw,h:mw*4/3},foto:{x:fx,y:fy,w:fw,h:fh}});
    }
    compra.style.position='';
    buyTop=b.top+sy;buyBottom=b.bottom+sy;
    sporca=true;
  }

  var didaOn=-1;
  function parole(s,posa){
    /* il nome resta finché il capo non parte per la scheda; sul telefono lascia il posto al capo */
    var via=desk?clamp(posa/.2,0,1):clamp((s-T.testo[0])/(T.testo[1]-T.testo[0]),0,1),n=0,i;
    set('io',ident,'opacity',(1-via).toFixed(3));
    set('iv',ident,'visibility',via>=1?'hidden':'visible');
    set('it',ident,'transform',desk?'none':'translate3d(0,'+(-18*via).toFixed(1)+'px,0)');
    set('so',ombra,'opacity',desk?'0':(clamp(s/.08,0,1)*(1-via)).toFixed(3));
    for(i=0;i<T.dida.length;i++)if(s>=T.dida[i])n=i+1;
    n=Math.min(n,dida.length-1);
    if(n!==didaOn){didaOn=n;dida.forEach(function(el,j){el.classList.toggle('is-on',j===n);});}
    if(!desk||!A0)return;
    var e=sine(clamp((posa-.12)/.7,0,1));
    set('bw',comprasu,'width',e>0?(A0.w+(B0.w-A0.w)*e).toFixed(1)+'px':'');
    set('bt',comprasu,'transform','translate3d('+(B0.x*e).toFixed(2)+'px,'+(B0.y*e).toFixed(2)+'px,0)');
    if(posa>0&&posa<1)set('cf',colonna,'--fin',(finCol-(1-posa)*L).toFixed(1)+'px');
  }

  /* sul telefono la barra resta in fondo; si toglie solo quando si vede quella della scheda */
  var barOn=null,viva=false;
  function barra(y){
    var on=!(buyTop-y<vh-30&&buyBottom-y>60&&(!ATTIVO||y>=schedaTop-vh*.5));
    if(on!==barOn){barOn=on;bar.classList.toggle('is-on',on);}
    if(!viva){viva=true;w.requestAnimationFrame(function(){w.requestAnimationFrame(function(){bar.classList.add('is-viva');});});}
  }

  var ultimaY=-1,posato=null;
  function passo(y){
    if(y===ultimaY&&!sporca)return;
    if(ATTIVO){
      var s=(y-filmTop)/L,posa=clamp(s-(fine-1),0,1),fatto=s>=fine-.004;
      if(fatto!==posato){posato=fatto;body.classList.toggle('is-posato',fatto);}
      if(s<fine+1||sporca){s=clamp(s,0,fine);w.blFilm.passo(s,posa);parole(s,posa);}
    }
    barra(y);
    ultimaY=y;sporca=false;
  }

  /* ══ LA SCHEDA ══ foto grande, miniature, segni sotto la foto */
  var foto=$$('li',track),segni=$$('#bxDots i'),mini=$$('#bxThumbs button'),zoom=$('#bxZoom'),calmo=!M||M.calmo,ora=0;
  function segna(i){
    if(i===ora)return;ora=i;
    segni.forEach(function(b,j){b.classList.toggle('is-on',j===i);});
    mini.forEach(function(b,j){b.classList.toggle('is-on',j===i);if(j===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
  }
  function vaiA(i,subito){track.scrollTo({left:i*track.clientWidth,behavior:subito||calmo?'auto':'smooth'});segna(i);}
  var qui=function(t,n){return clamp(Math.round(t.scrollLeft/(t.clientWidth||1)),0,n-1);};
  track.addEventListener('scroll',function(){segna(qui(track,foto.length));},{passive:true});
  mini.forEach(function(b,i){b.addEventListener('click',function(){vaiA(i);});});
  zoom.addEventListener('click',function(){apri(ora);});
  foto.forEach(function(li,i){li.addEventListener('click',function(){apri(i);});});

  /* ══ LE FOTO A SCHERMO INTERO ══ un <dialog>: la tastiera resta dentro, Esc chiude, sotto non si muove niente */
  var lb=$('#lb'),lbFoto=$('#lbFoto'),LI=$$('li',lbFoto),frecce=$$('.lb-v',lb),num=$('#lbNum'),adesso=0,daDove=null,aperta=false;
  function ferma(si){
    var l=w.blLenis;if(l)l[si?'stop':'start']();
    root.classList.toggle('is-locked',si);
  }
  function conta(i){
    adesso=i;num.textContent=i+1;
    frecce.forEach(function(b){b.disabled=+b.getAttribute('data-passo')<0?i===0:i===LI.length-1;});
  }
  function mostra(i,dolce){i=clamp(i,0,LI.length-1);normale();lbFoto.scrollTo({left:i*lbFoto.clientWidth,behavior:dolce&&!calmo?'smooth':'auto'});conta(i);}
  function apri(i){
    if(aperta)return;aperta=true;
    daDove=scheda.contains(d.activeElement)?d.activeElement:zoom;
    if(lb.showModal)lb.showModal();else lb.setAttribute('open','');
    ferma(true);mostra(i);
    void lb.offsetWidth;lb.classList.add('is-open');
  }
  function chiudi(){
    if(!aperta)return;aperta=false;
    normale();vaiA(adesso,true);                               // nella scheda resta la foto che si stava guardando
    lb.classList.remove('is-open');
    w.setTimeout(function(){
      if(aperta)return;
      if(lb.close)lb.close();else lb.removeAttribute('open');
      ferma(false);
      if(daDove)daDove.focus({preventScroll:true});
    },calmo?0:340);
  }
  $('#lbChiudi').addEventListener('click',chiudi);
  lb.addEventListener('cancel',function(e){e.preventDefault();chiudi();});
  lb.addEventListener('close',function(){if(aperta){aperta=false;normale();lb.classList.remove('is-open');ferma(false);}});      // chiusa dal browser
  lb.addEventListener('keydown',function(e){
    var k=e.key;
    if(k==='ArrowRight')mostra(adesso+1,true);
    else if(k==='ArrowLeft')mostra(adesso-1,true);
    else if(k==='Home')mostra(0,true);
    else if(k==='End')mostra(LI.length-1,true);
    else if(k==='Escape'&&!lb.showModal)chiudi();
    else return;
    e.preventDefault();
  });
  frecce.forEach(function(b){b.addEventListener('click',function(){mostra(adesso+ +b.getAttribute('data-passo'),true);});});
  lbFoto.addEventListener('scroll',function(){var i=qui(lbFoto,LI.length);if(i!==adesso){normale();conta(i);}},{passive:true});
  w.addEventListener('resize',function(){if(aperta)mostra(adesso);});

  /* ingrandire: un tocco o un clic sul punto che interessa, due dita per la misura che si vuole.
     z quanto, x e y di quanto è spostata; la foto ingrandita non si stacca mai dai bordi dello schermo */
  var z=1,x=0,y=0,D0=0,Z0=1,P=null,trascinata=false;
  function img(){return $('img',LI[adesso]);}
  function disegna(){
    var W=LI[adesso].clientWidth,H=LI[adesso].clientHeight,i=img(),mx=Math.max(0,(i.offsetWidth*z-W)/2),my=Math.max(0,(i.offsetHeight*z-H)/2);
    x=clamp(x,-mx,mx);y=clamp(y,-my,my);
    i.style.transform=z>1?'translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0) scale('+z.toFixed(3)+')':'';
    lb.classList.toggle('is-zoom',z>1);
  }
  function normale(){if(z>1){z=1;x=y=0;disegna();}D0=0;P=null;}
  function ingrandisci(nz,p){nz=clamp(nz,1,4);x=p.x-(p.x-x)*nz/z;y=p.y-(p.y-y)*nz/z;z=nz;disegna();}
  function punto(cx,cy){var r=dove(LI[adesso]);return {x:cx-r.left-r.width/2,y:cy-r.top-r.height/2};}
  function due(e){
    var a=e.touches[0],b=e.touches[1],p=punto((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2);
    p.d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);return p;
  }
  LI.forEach(function(li){li.addEventListener('click',function(e){
    if(trascinata){trascinata=false;return;}
    lb.classList.add('is-largo');
    if(z>1){z=1;x=y=0;disegna();}
    else if(e.target.nodeName==='IMG')ingrandisci(2.4,punto(e.clientX,e.clientY));
    else chiudi();                                             // un clic sul nero intorno
  });});
  lbFoto.addEventListener('mousemove',function(e){              // con il mouse la foto ingrandita segue la mano
    if(z<=1||!(M&&M.mouse))return;
    var p=punto(e.clientX,e.clientY),r=LI[adesso],i=img();
    x=-p.x/(r.clientWidth/2)*Math.max(0,(i.offsetWidth*z-r.clientWidth)/2);
    y=-p.y/(r.clientHeight/2)*Math.max(0,(i.offsetHeight*z-r.clientHeight)/2);
    disegna();
  });
  lbFoto.addEventListener('touchstart',function(e){
    trascinata=false;lb.classList.remove('is-largo');
    if(e.touches.length===2){P=due(e);D0=P.d;Z0=z;}
    else if(z>1)P=punto(e.touches[0].clientX,e.touches[0].clientY);
  },{passive:true});
  lbFoto.addEventListener('touchmove',function(e){
    if(!P||!e.cancelable)return;
    var p=e.touches.length===2?due(e):punto(e.touches[0].clientX,e.touches[0].clientY);
    if(e.touches.length!==2&&z<=1)return;
    e.preventDefault();
    if(Math.abs(p.x-P.x)+Math.abs(p.y-P.y)>3||p.d)trascinata=true;
    x+=p.x-P.x;y+=p.y-P.y;
    if(p.d&&D0)ingrandisci(Z0*p.d/D0,p);else disegna();
    P=p;
  },{passive:false});
  lbFoto.addEventListener('touchend',function(e){
    if(e.touches.length===1&&z>1){P=punto(e.touches[0].clientX,e.touches[0].clientY);D0=0;}
    else if(!e.touches.length){P=null;D0=0;if(z<1.08&&z>1){lb.classList.add('is-largo');z=1;x=y=0;disegna();}}
  },{passive:true});

  /* ══ IL PULSANTE ══ un collegamento vero: qui si evita solo che un doppio clic apra due pagine di pagamento */
  var vie=$$('a[data-compra]'),attesa=0;
  function libera(){w.clearTimeout(attesa);attesa=0;vie.forEach(function(a){a.classList.remove('is-via');});}
  vie.forEach(function(a){a.addEventListener('click',function(e){
    if(attesa){e.preventDefault();return;}
    attesa=w.setTimeout(libera,2500);
    vie.forEach(function(v){v.classList.add('is-via');});
  });});
  w.addEventListener('pageshow',function(e){libera();if(e.persisted)sporca=true;});

  /* ══ «Potrebbero piacerti»: la seconda foto si prende solo se il mouse ci passa sopra ══ */
  if(M&&M.mouse)$$('.pc[data-b]').forEach(function(a){a.addEventListener('pointerenter',function(){
    var i=new Image(720,960);
    i.className='b';i.alt='';i.decoding='async';
    i.onload=function(){void i.offsetWidth;i.classList.add('pronta');};
    $('.pc-foto',a).appendChild(i);i.src=a.getAttribute('data-b');
  },{once:true});});

  /* nei titoli le parole con il trattino (T-Shirt) restano intere: in italiano è già scritto nella pagina, qui per le altre lingue */
  function intere(el){
    [].slice.call(el.childNodes).forEach(function(x){
      if(x.nodeType!==3||!/\S-\S/.test(x.data))return;
      var f=d.createDocumentFragment();
      x.data.split(/(\S+-\S+)/).forEach(function(p,i){
        if(i%2){var s=d.createElement('span');s.className='ni';s.textContent=p;f.appendChild(s);}else if(p)f.appendChild(d.createTextNode(p));
      });
      el.replaceChild(f,x);
    });
  }
  /* le parole che non stanno scritte nella pagina: i numeri delle foto, i testi delle immagini, il titolo della finestra */
  if(S&&S.quando)S.quando(function(){
    var h=$('#bx-name'),chi=h.firstChild.textContent.trim()+' '+$('em',h).textContent.trim(),n=function(i){return S.t('pz_foto_n','Foto {n}',{n:i+1});};
    d.title=chi+' · Bluèlle';
    [$('em',nome),$('em',h)].forEach(intere);
    $('.fl-a img',film).alt=chi;
    mini.forEach(function(b,i){b.setAttribute('aria-label',n(i));});
    foto.concat(LI).forEach(function(li,j){$('img',li).alt=chi+', '+n(j%foto.length);});
  });

  if(M){M.testata({piena:scheda});M.misura(misura);M.passo(passo);}
})();
