/* Bluèlle — scheda prodotto (polo GG Jacquard, shorts in tweed GG, ...).
   Il film è fatto con le foto vere: quattro scatti messi a registro nello stesso spazio
   (davanti, primo piano, macro, retro) e disegnati su canvas mentre si scorre.
   Ogni pagina porta i suoi dati nel JSON #filmData: livelli, inquadrature, tempi.
   Fluidità: nessuna lettura del layout durante lo scroll (posizioni misurate una volta),
   il film segue lo scroll senza ritardi aggiunti, ogni foto ha versioni dimezzate
   (si disegna sempre quella della misura giusta), si salta ciò che è coperto,
   Lenis solo con mouse e trackpad: sul telefono lo scroll resta quello nativo. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,body=d.body;
  var reduced=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var finePointer=!!(w.matchMedia&&w.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var ease=function(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var sstep=function(a,b,v){var t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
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

  /* ── PALETTE: i colori del film e della fascia arrivano dal CSS ── */
  var PAL={};
  function rgbOf(str){
    str=(str||'').trim();
    var m=str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if(m){var h=m[1];if(h.length===3)h=h.replace(/./g,'$&$&');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),1];}
    m=str.match(/rgba?\(([^)]+)\)/i);
    if(m){var p=m[1].split(',').map(function(x){return parseFloat(x);});return [p[0],p[1],p[2],p.length>3?p[3]:1];}
    return [0,0,0,1];
  }
  function readPalette(){
    var cs=getComputedStyle(root);
    var v=function(n){return cs.getPropertyValue(n);};
    PAL={stage:rgbOf(v('--stage')),stageInk:rgbOf(v('--stage-ink')),stageInk2:rgbOf(v('--stage-ink-2')),band:rgbOf(v('--band')),bandInk:rgbOf(v('--band-ink')),bandInk2:rgbOf(v('--band-ink-2')),ribbon:rgbOf(v('--ribbon')),shadow:parseFloat(v('--shadow'))||0};
    /* per il colore del velo: un nastro chiaro su fondo scuro ha un alone più tenue */
    var lum=(PAL.stage[0]*.3+PAL.stage[1]*.59+PAL.stage[2]*.11)/255;
    PAL.halo=lum<.3?.08:.2;
    ribbonSprite=null;
  }

  /* ══ IL FILM ══════════════════════════════════════════════════════════
     "mondo" = i pixel della foto di fronte (1932 × 2576). Ogni livello ha il suo
     rettangolo nel mondo: L0 davanti scontornato, L1 primo piano, L2 macro dei
     bottoni, L3 retro scontornato sulla stessa sagoma; S0 e S3 le ombre morbide. */
  var film=$('#film'),stage=$('.pf-stage',film),canvas=$('.pf-canvas',film);
  var FD=JSON.parse($('#filmData').textContent);
  /* "3d": la pagina disegna il capo con turn.js (manichino invisibile); qui restano tempi e testi */
  var MODE=FD.mode||'film';
  var ctx=MODE==='film'?canvas.getContext('2d'):null;
  var caps=$$('.pf-cap',film).map(function(el){return {el:el,a:+el.getAttribute('data-in'),b:+el.getAttribute('data-out'),o:-1,y:999};});
  var cue=$('.pf-cue',film),tFill=$('.pf-thread i',film),tKnot=$('.pf-thread b',film),tWrap=$('.pf-thread',film),chapter=$('.pf-chapter b',film);

  /* il capo intero, il punto dove arriva lo zoom, i tempi del film (dalla pagina; i valori
     di riserva sono quelli della polo) */
  var BOX=FD.box||[57,373,1853,2033];
  var MAC=FD.mac||[882,690,1092,1016];
  var T=FD.t||{breath:.06,inB:.33,hold:.45,outB:.57,swA:.6,swB:.84};
  /* sfumature ai bordi dei livelli, in pixel del mondo: sotto questa fascia il livello è pieno */
  var FEATHER=FD.feather||{L1:[60,60,60,60],L2:[38,38,38,84]};
  var BASE=FD.base||'media/film/';

  var variant='',lv={},rects={};
  if(FD.v)Object.keys(FD.v.d).forEach(function(k){rects[k]=FD.v.d[k].rect;});
  if(FD.shadows){Object.keys(FD.shadows).forEach(function(k){rects[k]=FD.shadows[k].rect;});}

  /* versioni dimezzate di ogni foto, create una volta sola quando il browser è libero */
  function levelsOf(src,then){
    var out=[{s:src,w:src.width||src.naturalWidth,h:src.height||src.naturalHeight}];
    var idle=w.requestIdleCallback?function(f){w.requestIdleCallback(f,{timeout:3000});}:function(f){setTimeout(f,120);};
    var step=function(dl){
      /* solo quando il browser è davvero libero: mai mentre si scorre */
      if(dl&&dl.timeRemaining&&!dl.didTimeout&&dl.timeRemaining()<14){idle(step);return;}
      if(w.performance&&performance.now()-lastScrollT<400){idle(step);return;}
      var last=out[out.length-1];
      if(Math.min(last.w,last.h)<360){then(out);return;}
      var c=d.createElement('canvas');c.width=Math.round(last.w/2);c.height=Math.round(last.h/2);
      var x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
      x.drawImage(last.s,0,0,c.width,c.height);
      out.push({s:c,w:c.width,h:c.height});
      idle(step);
    };
    then(out);
    idle(step);
  }
  function load(path,key,then){
    var im=new Image();im.decoding='async';
    im.onload=function(){
      var done=function(src){levelsOf(src,function(levels){lv[key]=levels;dirty=true;});if(then)then();};
      (im.decode?im.decode():Promise.resolve())['catch'](function(){}).then(function(){
        if(w.createImageBitmap){w.createImageBitmap(im).then(done,function(){done(im);});}else done(im);
      });
    };
    im.onerror=function(){if(then)then();};
    im.src=path;
  }
  function useVariant(v){
    if(v===variant)return;variant=v;
    if(!lv.L0)load(BASE+'xs/L0.webp','L0');
    load(BASE+v+'/L0.webp','L0',function(){
      if(FD.shadows)['S0','S3'].forEach(function(k){if(!lv[k]&&FD.shadows[k])load(BASE+k+'.webp',k);});
      ['L3','L1','L2'].forEach(function(k){load(BASE+v+'/'+k+'.webp',k);});
    });
  }

  var cw=0,ch=0,dpr=1,vw=1,vh=1,keys=[],K0=null,KM=null,cur=-1,dirty=true,desk=false,capTop=0,isDeep=false;
  var heroCap=$('.pf-hero',film);
  function area(){
    var nav=64;
    if(desk)return [vw*.36,vh*.1,vw*.935,vh*.9];
    var bottom=Math.min(capTop>0?capTop-22:vh*.62,vh*.7);
    return [vw*.035,nav+8,vw*.965,Math.max(bottom,nav+vh*.3)];
  }
  function fit(r,a,mul){
    var s=Math.min((a[2]-a[0])/(r[2]-r[0]),(a[3]-a[1])/(r[3]-r[1]))*(mul||1);
    var cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2;
    return {s:s,tx:(a[0]+a[2])/2-s*cx,ty:(a[1]+a[3])/2-s*cy};
  }
  function shift(r,dx,dy){return [r[0]+dx,r[1]+dy,r[2]+dx,r[3]+dy];}
  function keyframes(){
    var a=area(),mh=MAC[3]-MAC[1];
    K0=fit(BOX,a,1);KM=fit(MAC,a,1);
    keys=[
      {p:0,c:K0},
      {p:T.breath,c:fit(BOX,a,1.03)},
      {p:T.inB,c:fit(shift(MAC,0,-mh*.05),a,1)},
      {p:T.hold,c:fit(shift(MAC,0,mh*.05),a,1.06)},
      {p:T.outB,c:fit(BOX,a,1)},
      {p:T.swB,c:fit(BOX,a,1.02)},
      {p:1,c:fit(BOX,a,1.05)}
    ];
    /* la luce del palcoscenico sta dove riposa la polo */
    var cx=(K0.tx+K0.s*(BOX[0]+BOX[2])/2)/vw*100,cy=(K0.ty+K0.s*(BOX[1]+BOX[3])/2)/vh*100;
    stage.style.setProperty('--gx',cx.toFixed(1)+'%');stage.style.setProperty('--gy',cy.toFixed(1)+'%');
  }
  /* tra due inquadrature: zoom logaritmico attorno al punto fisso della trasformazione */
  function camAt(p){
    for(var i=0;i<keys.length-1;i++){
      var A=keys[i],B=keys[i+1];
      if(p<=B.p||i===keys.length-2){
        var u=clamp((p-A.p)/(B.p-A.p),0,1),a=A.c,b=B.c;
        u=(i===1||i===3)?sine(u):ease(u);
        var s=a.s*Math.pow(b.s/a.s,u);
        if(Math.abs(a.s-b.s)>1e-6){
          var fx=(b.tx-a.tx)/(a.s-b.s),fy=(b.ty-a.ty)/(a.s-b.s);
          return {s:s,tx:a.s*fx+a.tx-s*fx,ty:a.s*fy+a.ty-s*fy};
        }
        return {s:s,tx:a.tx+(b.tx-a.tx)*u,ty:a.ty+(b.ty-a.ty)*u};
      }
    }
    return keys[0].c;
  }
  function screenRect(key,cam){
    var r=rects[key],S=cam.s*dpr;
    return [(cam.tx+r[0]*cam.s)*dpr,(cam.ty+r[1]*cam.s)*dpr,(r[2]-r[0])*S,(r[3]-r[1])*S];
  }
  /* il livello copre tutto lo schermo con la sua parte piena? allora quello sotto non serve */
  function covers(key,cam){
    var f=FEATHER[key];if(!f||!lv[key])return false;
    var q=screenRect(key,cam),S=cam.s*dpr;
    return q[0]+f[0]*S<=0&&q[1]+f[1]*S<=0&&q[0]+q[2]-f[2]*S>=cw&&q[1]+q[3]-f[3]*S>=ch;
  }
  function layer(key,cam,alpha){
    var L=lv[key];if(!L||alpha<=.003)return !!L;
    var q=screenRect(key,cam),x=q[0],y=q[1],W=q[2],H=q[3];
    var x0=Math.max(x,0),y0=Math.max(y,0),x1=Math.min(x+W,cw),y1=Math.min(y+H,ch);
    if(x1<=x0||y1<=y0)return true;
    /* la versione più piccola che non va ingrandita più di 1,25 volte */
    var pick=L[0];
    for(var i=L.length-1;i>=0;i--){if(L[i].w*1.25>=W){pick=L[i];break;}}
    var kx=pick.w/W,ky=pick.h/H;
    ctx.globalAlpha=alpha;
    ctx.drawImage(pick.s,(x0-x)*kx,(y0-y)*ky,(x1-x0)*kx,(y1-y0)*ky,x0,y0,x1-x0,y1-y0);
    return true;
  }
  function screenBox(cam){
    return [(cam.tx+BOX[0]*cam.s)*dpr,(cam.ty+BOX[1]*cam.s)*dpr,(cam.tx+BOX[2]*cam.s)*dpr,(cam.ty+BOX[3]*cam.s)*dpr];
  }
  function draw(p){
    if(MODE!=='film'){
      var hook=w.blStage||w.blTurn;
      var ready=!!(hook&&hook(p,vw,vh,desk,capTop));
      if(ready&&!film.classList.contains('is-ready'))film.classList.add('is-ready');
      return ready;
    }
    var cam=camAt(p);
    ctx.globalAlpha=1;ctx.clearRect(0,0,cw,ch);
    var z=clamp(Math.log(cam.s/K0.s)/Math.log(KM.s/K0.s),0,1.2);
    var a1=sstep(.2,.48,z),a2=sstep(.52,.84,z);
    var sw=clamp((p-T.swA)/(T.swB-T.swA),0,1);
    var ok,shadowA=PAL.shadow*(1-sstep(.05,.3,z));
    /* sui primi piani la foto riempie lo schermo: testi bianchi su un velo scuro */
    var deep=p<T.swA&&z>.3;
    if(deep!==isDeep){isDeep=deep;film.classList.toggle('is-deep',deep);body.classList.toggle('is-deep',deep);}
    if(p<T.swA){
      var skip0=a2>=1&&covers('L2',cam),skip1=skip0;
      if(!skip0&&a1>=1&&covers('L1',cam))skip0=true;
      if(!skip0){if(shadowA>0)layer('S0',cam,shadowA);ok=layer('L0',cam,1);}else ok=true;
      if(!skip1)layer('L1',cam,a1);
      layer('L2',cam,a2);
    }else if(sw>=1){
      if(shadowA>0)layer('S3',cam,shadowA);
      ok=layer('L3',cam,1)||layer('L0',cam,1);
    }else{
      /* il nastro attraversa la polo: a sinistra il retro, a destra il davanti */
      var bx=screenBox(cam),e=sine(sw),pad=40*dpr,X=bx[0]-pad+(bx[2]-bx[0]+pad*2)*e;
      if(shadowA>0)layer('S0',cam,shadowA);
      ctx.save();ctx.beginPath();ctx.rect(X,0,cw-X,ch);ctx.clip();
      ok=layer('L0',cam,1);
      ctx.restore();
      ctx.save();ctx.beginPath();ctx.rect(0,0,Math.max(X,0),ch);ctx.clip();
      if(!layer('L3',cam,1))layer('L0',cam,1);
      ctx.restore();
      ribbon(X,bx,Math.min(1,sw*7,(1-sw)*7));
    }
    ctx.globalAlpha=1;
    if(ok&&!film.classList.contains('is-ready'))film.classList.add('is-ready');
    return ok;
  }
  /* il nastro: disegnato una volta in un piccolo sprite (raso + sfumatura alle estremità) */
  var ribbonSprite=null,ribbonW=0;
  function makeRibbon(wpx){
    var halo=Math.round(wpx*5),c=d.createElement('canvas');
    c.width=wpx+halo*2;c.height=256;
    var x=c.getContext('2d'),r=PAL.ribbon,col=function(k,a){return 'rgba('+Math.round(r[0]*k)+','+Math.round(r[1]*k)+','+Math.round(r[2]*k)+','+a+')';};
    var hl=x.createLinearGradient(0,0,c.width,0);
    hl.addColorStop(0,col(1,0));hl.addColorStop(.5,col(1,PAL.halo));hl.addColorStop(1,col(1,0));
    x.fillStyle=hl;x.fillRect(0,0,c.width,256);
    var g=x.createLinearGradient(halo,0,halo+wpx,0);
    var lite=function(a){return 'rgba('+Math.round(r[0]+(255-r[0])*.35)+','+Math.round(r[1]+(255-r[1])*.35)+','+Math.round(r[2]+(255-r[2])*.35)+','+a+')';};
    g.addColorStop(0,col(.86,1));g.addColorStop(.35,lite(1));g.addColorStop(.55,col(1,1));g.addColorStop(1,col(.8,1));
    x.fillStyle=g;x.fillRect(halo,0,wpx,256);
    /* sfuma le estremità */
    x.globalCompositeOperation='destination-in';
    var v=x.createLinearGradient(0,0,0,256);
    v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(.14,'rgba(0,0,0,1)');v.addColorStop(.86,'rgba(0,0,0,1)');v.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=v;x.fillRect(0,0,c.width,256);
    return c;
  }
  function ribbon(X,bx,o){
    if(o<=0)return;
    var wpx=Math.round(clamp((bx[2]-bx[0])*.011,5*dpr,13*dpr));
    if(!ribbonSprite||ribbonW!==wpx){ribbonSprite=makeRibbon(wpx);ribbonW=wpx;}
    var top=bx[1]-70*dpr,bot=bx[3]+70*dpr;
    ctx.globalAlpha=o;
    ctx.drawImage(ribbonSprite,X-ribbonSprite.width/2,top,ribbonSprite.width,bot-top);
    ctx.globalAlpha=1;
  }

  /* ── misure: lette una volta (e quando cambia il layout), mai durante lo scroll ── */
  var filmTop=0,filmH=1,filmRange=1,luceTop=0,buyBottom=0;
  var luce=$('#luce'),seam=$('.lt-seam',luce),buyBox=$('#bxBuy'),bar=$('#ppBar');
  function measure(){
    dpr=Math.min(w.devicePixelRatio||1,2);
    vw=stage.clientWidth||w.innerWidth;vh=stage.offsetHeight||w.innerHeight;
    desk=vw>=900&&vw>=vh;
    capTop=heroCap?heroCap.offsetTop:0;
    cw=Math.max(1,Math.round(vw*dpr));ch=Math.max(1,Math.round(vh*dpr));
    if(ctx){
      if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
    }
    var sy=w.scrollY||w.pageYOffset||0;
    filmTop=film.getBoundingClientRect().top+sy;filmH=film.offsetHeight;
    filmRange=Math.max(1,filmH-vh);
    luceTop=luce.getBoundingClientRect().top+sy;
    buyBottom=buyBox.getBoundingClientRect().bottom+sy;
    if(ctx){keyframes();useVariant(vw<900?'m':'d');}
    dirty=true;lastY=-1;
  }
  function captions(p){
    for(var i=0;i<caps.length;i++){
      var c=caps[i],fi=.028,o,y;
      if(p<c.a){o=0;y=24;}
      else if(p<c.a+fi){var t=ease((p-c.a)/fi);o=t;y=24*(1-t);}
      else if(p<c.b-fi){o=1;y=0;}
      else if(p<c.b){var u=ease((c.b-p)/fi);o=u;y=-24*(1-u);}
      else{o=0;y=-24;}
      if(Math.abs(o-c.o)>.001||Math.abs(y-c.y)>.05){
        c.o=o;c.y=y;
        c.el.style.opacity=o.toFixed(3);
        c.el.style.visibility=o>.001?'visible':'hidden';
        c.el.style.setProperty('--cy',y.toFixed(1)+'px');
        c.el.classList.toggle('is-live',o>.6);
      }
    }
  }
  var lastChapter='',threadH=0;
  function hud(p){
    if(cue)cue.style.opacity=(1-clamp(p/.025,0,1)).toFixed(3);
    if(desk&&tFill){
      if(!threadH)threadH=tWrap.offsetHeight;
      tFill.style.transform='scaleY('+p.toFixed(4)+')';
      tKnot.style.transform='translateY('+(p*threadH).toFixed(1)+'px)';
    }
    var CH=FD.chap||[.12,.52,.86];
    var n=p<CH[0]?'01':p<CH[1]?'02':p<CH[2]?'03':'04';
    if(chapter&&n!==lastChapter){lastChapter=n;chapter.textContent=n;}
  }

  /* ── la fascia firma: dal palcoscenico al suo colore ── */
  var mix=function(a,b,t){return 'rgba('+Math.round(a[0]+(b[0]-a[0])*t)+','+Math.round(a[1]+(b[1]-a[1])*t)+','+Math.round(a[2]+(b[2]-a[2])*t)+','+(a[3]+(b[3]-a[3])*t).toFixed(3)+')';};
  var lastLit=-1,litOn=null;
  function lights(y){
    var top=luceTop-y;
    var t=clamp((vh*.92-top)/(vh*.6),0,1);
    if(Math.abs(t-lastLit)>.002){
      lastLit=t;
      var tf=t<.35?0:t>.65?1:ease((t-.35)/.3);
      luce.style.setProperty('--lt-bg',mix(PAL.stage,PAL.band,t));
      luce.style.setProperty('--lt-ink',mix(PAL.stageInk,PAL.bandInk,tf));
      luce.style.setProperty('--lt-ink2',mix(PAL.stageInk2,PAL.bandInk2,tf));
      if(seam)seam.style.setProperty('--seam',clamp((vh-top)/(vh*.55),0,1).toFixed(3));
    }
    var on=top<70;
    if(on!==litOn){litOn=on;body.classList.toggle('is-lit',on);}
  }

  /* ── il menu sparisce scendendo e torna risalendo ── */
  var nav=$('#nav'),navUp=false;
  function navDir(y,dy){
    var up=y>220&&dy>3&&!body.classList.contains('is-modal');
    var down=dy<-3||y<=220;
    if(up&&!navUp){navUp=true;nav.classList.add('is-up');}
    else if(down&&navUp){navUp=false;nav.classList.remove('is-up');}
  }
  /* ── la barra d'acquisto compare quando il riquadro esce di scena ── */
  var barOn=false;
  function buyBar(y){
    var on=buyBottom-y<70&&!body.classList.contains('is-modal');
    if(on!==barOn){barOn=on;bar.classList.toggle('is-on',on);body.classList.toggle('has-bar',on);bar.setAttribute('aria-hidden',on?'false':'true');$('button',bar).tabIndex=on?0:-1;}
  }

  var lastY=-1,lastScrollT=0;
  function tick(){
    var y=w.scrollY||w.pageYOffset||0;
    if(y!==lastY)lastScrollT=performance.now();
    if(y!==lastY||dirty){
      var p=clamp((y-filmTop)/filmRange,0,1);
      var inView=y<filmTop+filmH;
      if(inView&&(p!==cur||dirty)){cur=p;if(draw(p))dirty=false;}
      else if(!inView)dirty=false;
      captions(p);hud(p);
      if(lastY>=0&&y!==lastY)navDir(y,y-lastY);
      lights(y);buyBar(y);
      lastY=y;
    }
    requestAnimationFrame(tick);
  }

  /* ── comparse ── */
  var io=('IntersectionObserver' in w)?new IntersectionObserver(function(es){
    es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target);}});
  },{rootMargin:'0px 0px -10% 0px',threshold:.15}):null;
  $$('.ch-item,.rv').forEach(function(el){if(io&&!reduced)io.observe(el);else el.classList.add('is-in');});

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
  bxSlides.forEach(function(li,i){li.addEventListener('click',function(){openLb(i);});li.style.cursor='zoom-in';});
  var tip=$('.bx-i');
  if(tip){
    tip.addEventListener('click',function(e){e.stopPropagation();tip.classList.toggle('is-open');});
    d.addEventListener('click',function(){tip.classList.remove('is-open');});
  }

  /* ── CARATTERISTICHE: una voce aperta alla volta ── */
  var spItems=$$('.sp-item');
  spItems.forEach(function(item){
    var btn=$('button',item);
    btn.addEventListener('click',function(){
      var open=!item.classList.contains('is-open');
      spItems.forEach(function(o){o.classList.remove('is-open');$('button',o).setAttribute('aria-expanded','false');});
      if(open){item.classList.add('is-open');btn.setAttribute('aria-expanded','true');}
    });
  });

  /* ── MAGGIORI DETTAGLI ── */
  var crTrack=$('#crTrack')||d.createElement('ul'),crSlides=$$('li',crTrack),crDots=$$('#crDots button'),crPrev=$('.cr-prev')||d.createElement('button'),crNext=$('.cr-next')||d.createElement('button');
  function crIndex(){
    var x=crTrack.scrollLeft,bi=0,bd=1e9;
    crSlides.forEach(function(li,i){var dd=Math.abs(li.offsetLeft-crSlides[0].offsetLeft-x);if(dd<bd){bd=dd;bi=i;}});
    return bi;
  }
  function crSync(){
    if(!crSlides.length)return;
    var i=crIndex(),max=crTrack.scrollWidth-crTrack.clientWidth;
    crDots.forEach(function(b,j){b.classList.toggle('is-on',j===i);});
    crPrev.disabled=crTrack.scrollLeft<8;
    crNext.disabled=crTrack.scrollLeft>max-8;
  }
  function crGo(i){
    i=clamp(i,0,crSlides.length-1);
    crTrack.scrollTo({left:crSlides[i].offsetLeft-crSlides[0].offsetLeft,behavior:reduced?'auto':'smooth'});
  }
  var crT=0;
  crTrack.addEventListener('scroll',function(){if(!crT)crT=requestAnimationFrame(function(){crT=0;crSync();});},{passive:true});
  crPrev.addEventListener('click',function(){crGo(crIndex()-1);});
  crNext.addEventListener('click',function(){crGo(crIndex()+1);});
  crDots.forEach(function(b,i){b.addEventListener('click',function(){crGo(i);});});
  $$('[data-zoom]').forEach(function(b){b.addEventListener('click',function(){openLb(+b.getAttribute('data-zoom'));});});
  $$('[data-photos]').forEach(function(b){b.addEventListener('click',function(){openLb(0);});});

  /* ── foto a schermo intero ── */
  var opener=null;
  function openBox(el,focusEl){
    opener=d.activeElement;
    el.hidden=false;body.classList.add('is-modal');lock(true);
    requestAnimationFrame(function(){requestAnimationFrame(function(){el.classList.add('is-open');});});
    if(focusEl)setTimeout(function(){focusEl.focus({preventScroll:true});},60);
  }
  function closeBox(el){
    el.classList.remove('is-open');body.classList.remove('is-modal');lock(false);
    setTimeout(function(){if(!el.classList.contains('is-open'))el.hidden=true;},480);
    if(opener&&opener.focus)opener.focus({preventScroll:true});
  }
  var lb=$('#lb'),lbTrack=$('.pp-lb-track',lb),lbNow=$('.pp-lb-now',lb),lbImgs=$$('img',lbTrack);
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

  /* ── acquisto (anteprima) ── */
  var toastEl=$('#toast'),toastT=0;
  function toast(msg){
    toastEl.textContent=msg;toastEl.classList.add('is-on');
    clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-on');},3200);
  }
  /* la borsa dell'anteprima: gli id dei pezzi, condivisi tra le pagine finché la scheda è aperta */
  var PID=body.getAttribute('data-pid')||'100',PNAME=body.getAttribute('data-pname')||'',PPRICE=body.getAttribute('data-pprice')||'';
  var STRIPE=body.getAttribute('data-stripe')||'',SOLD=body.hasAttribute('data-sold'),ASK=body.getAttribute('data-ask')||'';
  var bagN=$('#bagN');
  function bagIds(){try{var v=sessionStorage.getItem('bl-bag')||'';return v?v.split(','):[];}catch(e){return [];}}
  function bagShow(){if(!bagN)return;var n=bagIds().length;bagN.textContent=n;bagN.classList.toggle('is-on',n>0);}
  bagShow();
  function openOut(u){var x=w.open(u,'_blank');if(x){try{x.opener=null;}catch(e){}}else w.location.href=u;}
  $$('[data-buy]').forEach(function(b){
    b.addEventListener('click',function(){
      /* sul sito: il pagamento sicuro Stripe riservato a questo pezzo, come nella collezione */
      if(SOLD){toast('Questo pezzo è già stato venduto.');return;}
      if(STRIPE){openOut(STRIPE);return;}
      if(ASK){openOut(ASK);return;}
      var ids=bagIds();
      if(ids.indexOf(PID)>-1){toast('È un pezzo unico: è già nella tua borsa.');return;}
      ids.push(PID);
      try{sessionStorage.setItem('bl-bag',ids.join(','));}catch(e){}
      bagShow();
      toast('Nella borsa. Anteprima: il pagamento non è ancora attivo.');
    });
  });
  if($('.pp-bag'))$('.pp-bag').addEventListener('click',function(){
    var ids=bagIds();
    toast(!ids.length?'La borsa è vuota.':ids.length===1&&ids[0]===PID?'Nella borsa: '+PNAME+' · '+PPRICE+'.':'Nella borsa: '+ids.length+(ids.length===1?' pezzo.':' pezzi.'));
  });

  /* ── avvio ── */
  readPalette();
  measure();
  crSync();
  var rT=0;
  var remeasure=function(){clearTimeout(rT);rT=setTimeout(function(){measure();crSync();},80);};
  w.addEventListener('resize',remeasure);
  w.addEventListener('orientationchange',function(){setTimeout(measure,250);});
  w.addEventListener('load',measure);
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(measure);
  if('ResizeObserver' in w){var lastBodyH=0;new ResizeObserver(function(){var h=body.offsetHeight;if(Math.abs(h-lastBodyH)>2){lastBodyH=h;remeasure();}}).observe(body);}
  requestAnimationFrame(tick);
})();
