/* Bluèlle — la pagina di un pezzo: scorrimento, film, scheda, foto a schermo intero, acquisto.
   Le posizioni si misurano una volta (e quando cambia lo schermo), mai mentre si scorre.
   Lo scorrimento morbido è solo per mouse e trackpad: sul telefono resta quello nativo. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,body=d.body;
  var reduced=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer=!!(w.matchMedia&&w.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};

  /* ── scorrimento morbido solo con mouse/trackpad ── */
  var lenis=null;
  if(!reduced&&finePointer&&typeof w.Lenis==='function'){
    try{
      lenis=new w.Lenis({lerp:.12,smoothWheel:true,wheelMultiplier:.95});
      w.blLenis=lenis;
      var lraf=function(t){lenis.raf(t);requestAnimationFrame(lraf);};
      requestAnimationFrame(lraf);
    }catch(e){lenis=null;}
  }
  var lock=function(on){
    if(lenis){on?lenis.stop():lenis.start();}
    root.style.overflow=on?'hidden':'';
  };

  /* ── il nome sale lettera per lettera ── */
  $$('[data-split]').forEach(function(el){
    var text=el.textContent.trim(),i=0;
    el.setAttribute('aria-label',text);
    el.innerHTML=text.split(' ').map(function(word){
      return '<span class="w" aria-hidden="true">'+word.split('').map(function(ch){return '<span class="c" style="--i:'+(i++)+'">'+ch+'</span>';}).join('')+'</span>';
    }).join(' ');
  });
  var showSplit=function(){$$('.split').forEach(function(el){el.classList.add('is-in');});};
  if(reduced)showSplit();
  else if(d.fonts&&d.fonts.ready)d.fonts.ready.then(function(){setTimeout(showSplit,80);});
  else setTimeout(showSplit,300);
  setTimeout(showSplit,1800);

  /* ══ IL FILM: tempi in schermi, il capo lo muove film.js (foto) o turn.js (3D) ══ */
  var ATTIVO=root.classList.contains('film');
  var FD=JSON.parse($('#filmData').textContent),T=FD.t;
  var film=$('#film'),stage=$('.fl-st',film),capo=$('.capo',film),scheda=$('#scheda');
  var ident=$('.fl-id',film),dida=$$('.fl-dida span',film),comprasu=$('.fl .sk-buy'),compra=$('#bxBuy'),ombra=$('.fl-sh',film);
  var bar=$('#ppBar'),nav=$('#nav');
  var L=1,vw=1,vh=1,desk=false,filmTop=0,schedaTop=0,fine=0,buyTop=0,buyBottom=0,rb0=null,rb1=null,colonna=null,finCol=0,sporca=true;

  /* le righe scritte, una per una: [sinistra, su, destra, giù] rispetto al palco */
  function righe(el,o){
    var r=d.createRange();r.selectNodeContents(el);
    return [].slice.call(r.getClientRects()).filter(function(q){return q.width>2;})
      .map(function(q){return [q.left-o.left,q.top-o.top,q.right-o.left,q.bottom-o.top];});
  }
  function dove(el){var r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};}
  function misura(){
    vw=root.clientWidth;vh=w.innerHeight;
    desk=vw>=900&&vw>=vh;
    var sy=w.scrollY||w.pageYOffset||0;
    if(ATTIVO){
      L=stage.offsetHeight||vh;
      filmTop=dove(film).y+sy;
      schedaTop=dove(scheda).y+sy;
      fine=(schedaTop-filmTop)/L;
      // il fotogramma a riposo, senza le trasformazioni in corso
      var x=capo.offsetLeft,y=capo.offsetTop,cw=capo.offsetWidth,ch=capo.offsetHeight;
      // la prima foto della scheda, nel punto dove si troverà ad arrivo finito
      var li=$('#bxTrack li'),im=$('img',li),r=dove(li),st=scheda.getBoundingClientRect().top;
      var nw=+im.getAttribute('width')||3,nh=+im.getAttribute('height')||4,fw=Math.min(r.w,r.h*nw/nh),fh=fw*nh/nw;
      var sx=$('#bxTrack').scrollLeft,fx=r.x+sx+(r.w-fw)/2,fy=r.y-st+(r.h-fh)/2;
      var R=FD.reg||[1,0,0],mw=fw/R[0];
      var scritte=null;
      if(desk&&comprasu){
        // la barra d'acquisto: da stretta, nel film, a dove sta nella scheda
        comprasu.style.width=comprasu.style.right=comprasu.style.bottom='';
        var a=comprasu.getBoundingClientRect(),s0=stage.getBoundingClientRect(),b=compra.getBoundingClientRect();
        rb0={w:a.width,r:s0.right-a.right,b:s0.bottom-a.bottom};
        rb1={w:b.width,r:s0.right-b.right,b:L-(b.bottom-st)};
        colonna=$('.sk-col',scheda);finCol=b.top-colonna.getBoundingClientRect().top+18;
        // dove stanno il nome e il prezzo: il capo, avvicinandosi, non ci passa sotto
        ident.style.transform='none';
        scritte=[[a.left-s0.left,a.top-s0.top,a.right-s0.left,a.bottom-s0.top]];
        $$('.w',ident).forEach(function(el){
          var q=el.getBoundingClientRect();
          scritte.push([q.left-s0.left,q.top-s0.top,q.right-s0.left,q.bottom-s0.top]);
        });
        $$('p',ident).forEach(function(el){scritte=scritte.concat(righe(el,s0));});
        scritte.sort(function(p,q){return p[1]-q[1];});
      }else if(ombra){
        // sul telefono il nero dietro al nome comincia sotto il capo: il capo resta in piena luce
        ombra.style.height=(L-ident.offsetTop+26)+'px';
      }
      w.blFilm.misura({x:x,y:y,w:cw,h:ch,vw:vw,vh:vh,L:L,desk:desk,scritte:scritte,
        cx:vw/2,cy:desk?64+(vh-64)/2:64+(vh-64-120)/2,
        meta:{x:fx-R[1]*mw,y:fy-R[2]*mw*4/3,w:mw,h:mw*4/3},foto:{x:fx,y:fy,w:fw,h:fh}});
    }
    var bb=compra.getBoundingClientRect();
    buyTop=bb.top+sy;buyBottom=bb.bottom+sy;
    sporca=true;
  }

  /* ── la testata sparisce scendendo e torna risalendo ── */
  var navSu=false,navPiena=false;
  function testata(y,dy){
    var su=y>120&&dy>3&&!body.classList.contains('is-modal'),giu=dy<-3||y<=120;
    if(su&&!navSu){navSu=true;nav.classList.add('is-su');}
    else if(giu&&navSu){navSu=false;nav.classList.remove('is-su');}
    var p=y>schedaTop+8;
    if(p!==navPiena){navPiena=p;nav.classList.toggle('is-piena',p);}
  }

  /* ── sul telefono la barra resta in fondo; si toglie solo quando c'è quella della scheda ── */
  var barOn=null,viva=false;
  function barra(y){
    if(!bar)return;
    var visibile=buyTop-y<vh-30&&buyBottom-y>60&&(!ATTIVO||y>=schedaTop-vh*.5);
    var on=!visibile&&!body.classList.contains('is-modal');
    if(on!==barOn){barOn=on;bar.classList.toggle('is-on',on);bar.setAttribute('aria-hidden',on?'false':'true');$('button',bar).tabIndex=on?0:-1;}
    if(!viva){viva=true;requestAnimationFrame(function(){requestAnimationFrame(function(){bar.classList.add('is-viva');});});}
  }

  var posato=false,didaOn=-1;
  function parole(s,posa){
    // il nome resta finché il capo non parte per la scheda; sul telefono lascia il posto al capo
    var via=desk?clamp(posa/.2,0,1):clamp((s-T.testo[0])/(T.testo[1]-T.testo[0]),0,1);
    ident.style.opacity=(1-via).toFixed(3);
    ident.style.visibility=via>=1?'hidden':'visible';
    if(!desk){ident.style.transform='translate3d(0,'+(-18*via).toFixed(1)+'px,0)';ombra.style.opacity=(clamp(s/.08,0,1)*(1-via)).toFixed(3);}
    else{ident.style.transform='none';ombra.style.opacity='0';}
    var n=0;
    for(var i=0;i<T.dida.length;i++)if(s>=T.dida[i])n=i+1;
    n=Math.min(n,dida.length-1);
    if(n!==didaOn){didaOn=n;dida.forEach(function(el,j){el.classList.toggle('is-on',j===n);});}
    if(desk&&rb0){
      var e=sine(clamp((posa-.12)/.7,0,1));
      comprasu.style.width=(rb0.w+(rb1.w-rb0.w)*e).toFixed(2)+'px';
      comprasu.classList.toggle('is-larga',e>.6);
      comprasu.style.right=(rb0.r+(rb1.r-rb0.r)*e).toFixed(2)+'px';
      comprasu.style.bottom=(rb0.b+(rb1.b-rb0.b)*e).toFixed(2)+'px';
      if(posa>0&&posa<1)colonna.style.setProperty('--fin',(finCol-(1-posa)*L).toFixed(1)+'px');
    }
  }

  var ultimaY=-1;
  function passo(){
    var y=w.scrollY||w.pageYOffset||0;
    if(y!==ultimaY||sporca){
      if(ATTIVO){
        var s=(y-filmTop)/L,posa=clamp(s-(fine-1),0,1),fatto=s>=fine-.004;
        if(fatto!==posato){posato=fatto;body.classList.toggle('is-posato',fatto);}
        if(s<fine+1||sporca){w.blFilm.passo(clamp(s,0,fine),posa);parole(clamp(s,0,fine),posa);}
      }
      if(ultimaY>=0&&y!==ultimaY)testata(y,y-ultimaY);
      barra(y);
      ultimaY=y;sporca=false;
    }
    requestAnimationFrame(passo);
  }

  /* ── comparse ── */
  var io=('IntersectionObserver' in w)?new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}});
  },{rootMargin:'0px 0px -10% 0px',threshold:.15}):null;
  $$('.rv').forEach(function(el){if(io&&!reduced)io.observe(el);else el.classList.add('is-in');});

  /* ── LA SCHEDA: foto grande, miniature, punti, ingrandimento ── */
  var bxTrack=$('#bxTrack'),bxSlides=$$('li',bxTrack),bxDots=$$('#bxDots button'),bxThumbs=$$('#bxThumbs button');
  var bxNow=0;
  function bxMark(i){
    if(i===bxNow&&bxThumbs[i]&&bxThumbs[i].classList.contains('is-on'))return;
    bxNow=i;
    bxDots.forEach(function(b,j){b.classList.toggle('is-on',j===i);});
    bxThumbs.forEach(function(b,j){b.classList.toggle('is-on',j===i);b.setAttribute('aria-current',j===i?'true':'false');});
  }
  function bxGo(i){bxTrack.scrollTo({left:i*bxTrack.clientWidth,behavior:reduced?'auto':'smooth'});bxMark(i);}
  bxTrack.addEventListener('scroll',function(){bxMark(clamp(Math.round(bxTrack.scrollLeft/(bxTrack.clientWidth||1)),0,bxSlides.length-1));},{passive:true});
  bxThumbs.forEach(function(b,i){b.addEventListener('click',function(){bxGo(i);});});
  bxDots.forEach(function(b,i){b.addEventListener('click',function(){bxGo(i);});});
  $('#bxZoom').addEventListener('click',function(){openLb(bxNow);});
  bxSlides.forEach(function(li,i){li.addEventListener('click',function(){openLb(i);});});

  /* ── una voce aperta alla volta ── */
  var spItems=$$('.sp-item');
  spItems.forEach(function(item){
    var btn=$('button',item);
    btn.addEventListener('click',function(){
      var open=!item.classList.contains('is-open');
      spItems.forEach(function(o){o.classList.remove('is-open');$('button',o).setAttribute('aria-expanded','false');});
      if(open){item.classList.add('is-open');btn.setAttribute('aria-expanded','true');}
    });
  });

  /* ── foto a schermo intero ── */
  var opener=null;
  function openBox(el,focusEl){
    opener=d.activeElement;
    el.hidden=false;body.classList.add('is-modal');lock(true);sporca=true;
    requestAnimationFrame(function(){requestAnimationFrame(function(){el.classList.add('is-open');});});
    if(focusEl)setTimeout(function(){focusEl.focus({preventScroll:true});},60);
  }
  function closeBox(el){
    el.classList.remove('is-open');body.classList.remove('is-modal');lock(false);sporca=true;
    setTimeout(function(){if(!el.classList.contains('is-open'))el.hidden=true;},480);
    if(opener&&opener.focus)opener.focus({preventScroll:true});
  }
  var lb=$('#lb'),lbTrack=$('.pp-lb-track',lb),lbNow=$('.pp-lb-now',lb),lbImgs=$$('img',lbTrack);
  if(lbImgs.length<2)$$('.pp-lb-nav',lb).forEach(function(b){b.style.display='none';});
  var lbIndex=function(){return clamp(Math.round(lbTrack.scrollLeft/(lbTrack.clientWidth||1)),0,lbImgs.length-1);};
  var lbGo=function(i,smooth){lbTrack.scrollTo({left:i*lbTrack.clientWidth,behavior:smooth?'smooth':'auto'});};
  function openLb(i){
    openBox(lb,$('[data-close]',lb));
    requestAnimationFrame(function(){lbGo(i,false);lbNow.textContent=i+1;});
  }
  lbTrack.addEventListener('scroll',function(){
    lbNow.textContent=lbIndex()+1;
    lbImgs.forEach(function(im){im.classList.remove('is-zoom');});
  },{passive:true});
  lbImgs.forEach(function(im){
    im.addEventListener('click',function(e){
      if(im.classList.contains('is-zoom')){im.classList.remove('is-zoom');return;}
      var r=im.getBoundingClientRect();
      im.style.transformOrigin=((e.clientX-r.left)/r.width*100).toFixed(1)+'% '+((e.clientY-r.top)/r.height*100).toFixed(1)+'%';
      im.classList.add('is-zoom');
    });
  });
  $$('[data-step]',lb).forEach(function(b){
    b.addEventListener('click',function(){lbGo(clamp(lbIndex()+(+b.getAttribute('data-step')),0,lbImgs.length-1),true);});
  });
  $('[data-close]',lb).addEventListener('click',function(){closeBox(lb);});
  d.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&lb.classList.contains('is-open'))closeBox(lb);
    if(lb.classList.contains('is-open')&&(e.key==='ArrowRight'||e.key==='ArrowLeft')){
      lbGo(clamp(lbIndex()+(e.key==='ArrowRight'?1:-1),0,lbImgs.length-1),true);
    }
  });

  /* ── acquisto: il pagamento sicuro Stripe riservato a questo pezzo, come nella collezione ── */
  var toastEl=$('#toast'),toastT=0;
  function toast(msg){
    toastEl.textContent=msg;toastEl.classList.add('is-on');
    clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-on');},3200);
  }
  var STRIPE=body.getAttribute('data-stripe')||'',SOLD=body.hasAttribute('data-sold'),ASK=body.getAttribute('data-ask')||'';
  function openOut(u){var x=w.open(u,'_blank');if(x){try{x.opener=null;}catch(e){}}else w.location.href=u;}
  $$('[data-buy]').forEach(function(b){
    b.addEventListener('click',function(){
      if(SOLD){toast('Questo pezzo è già stato venduto.');return;}
      if(STRIPE)openOut(STRIPE);
      else if(ASK)openOut(ASK);
    });
  });

  /* ── avvio ── */
  misura();
  var rT=0;
  var rimisura=function(){clearTimeout(rT);rT=setTimeout(misura,80);};
  w.addEventListener('resize',rimisura);
  w.addEventListener('orientationchange',function(){setTimeout(misura,250);});
  w.addEventListener('load',misura);
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(misura);
  if('ResizeObserver' in w){var lastH=0;new ResizeObserver(function(){var h=body.offsetHeight;if(Math.abs(h-lastH)>2){lastH=h;rimisura();}}).observe(body);}
  requestAnimationFrame(passo);
})();
