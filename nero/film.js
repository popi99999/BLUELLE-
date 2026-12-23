/* Bluèlle — il capo mentre scorri.
   Grande e al centro, da solo sul nero. Si avvicina (gli occhi vanno dal collo all'orlo), torna
   intero, la linea Tiffany passa e mostra l'altro lato, si ferma; poi la linea ripassa e il capo
   va a posarsi esattamente dove sta la prima foto della scheda (la foto sul nero e quella della
   galleria sono lo stesso scatto: lo scarto tra le due è misurato, in #filmData).
   Il tempo si conta in schermi di scorrimento. Solo transform e opacity; lo zoom muove l'immagine,
   non il riquadro, così resta nitida. Lo chiama pezzo.js a ogni passo: blFilm.passo(s, posa). */
(function(){
  'use strict';
  var d=document,w=window;
  var $=function(s,r){return (r||d).querySelector(s);};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var lerp=function(a,b,t){return a+(b-a)*t;};
  var seg=function(p,a,b){return clamp((p-a)/(b-a),0,1);};

  var FD=JSON.parse($('#filmData').textContent);
  var film=$('#film'),capo=$('.capo',film),A=$('.fl-a img',film),B=$('.fl-b',film),BI=$('.fl-b img',film);
  var C=$('.fl-c',film),CI=$('.fl-c img',film),RB=$('.fl-rb',film);
  var T=FD.t,REG=FD.reg,TONDO=!!(FD.g3&&FD.g3.model==='beanie');
  var ld={};
  function set(el,k,v){if(!el||ld[k]===v)return;ld[k]=v;var i=k.indexOf(':');el.style[k.slice(i+1)]=v;}

  var g=null;            // misure: {x,y,w,h} del fotogramma a riposo, vw, vh, desk, meta, scritte
  var Z=1.5,bx=0,by=0;   // quanto si avvicina; dove sta la seconda foto
  var SU=.1,GIU=.92,SX=1,DX=0;     // dove comincia e dove finisce il capo dentro la foto
  (FD.sil||[]).forEach(function(r,i,G){if(r){if(SU===.1&&i<G.length/2)SU=i/G.length+1e-6;GIU=(i+1)/G.length;SX=Math.min(SX,r[0]/100);DX=Math.max(DX,r[1]/100);}});
  if(DX<=SX){SX=.1;DX=.9;}
  function misura(m){
    g=m;ld={};
    if(B){
      // un particolare (ricamo, etichetta) sta al centro dello spazio libero, tutto dentro lo schermo
      var R=FD.rb,kb=1;bx=by=0;
      if(R){
        kb=Math.min(1,(g.desk?g.vw*.46:g.vw-48)/((R[2]-R[0])*g.w),(g.desk?g.vh-150:g.vh-230)/((R[3]-R[1])*g.h));
        bx=g.cx-g.x-(R[0]+R[2])/2*g.w*kb;by=g.cy-g.y-(R[1]+R[3])/2*g.h*kb;
      }
      BI.style.width=(g.w*kb).toFixed(1)+'px';BI.style.height=(g.h*kb).toFixed(1)+'px';
    }
    Z=avvicina();
    if(CI&&REG){       // la foto della galleria, messa sopra il fotogramma con lo scarto misurato
      CI.style.width=(REG[0]*g.w).toFixed(2)+'px';
      CI.style.left=(REG[1]*g.w).toFixed(2)+'px';CI.style.top=(REG[2]*g.h).toFixed(2)+'px';
    }
  }

  /* la camera: fermate [schermi, ingrandimento, punto x, punto y] e in mezzo un moto morbido */
  function punto(s){
    var K=T.cam,i=0;
    while(i<K.length-2&&s>K[i+1][0])i++;
    var a=K[i],b=K[i+1],u=sine(seg(s,a[0],b[0]));
    var za=Math.pow(Z,a[1]),zb=Math.pow(Z,b[1]),z=za*Math.pow(zb/za,u);
    var t=Math.log(z)/Math.log(Z);
    var fx=lerp(a[2],b[2],u),fy=lerp(a[3],b[3],u);
    // il punto guardato va verso il centro dello spazio libero
    var px=lerp(fx*g.w,g.cx-g.x,t),py=lerp(fy*g.h,g.cy-g.y,t);
    // cresce soltanto: l'inizio non scende e la fine non sale, così non resta mai un vuoto sopra o sotto
    return [clamp(px-fx*g.w*z,DX*g.w*(1-z),SX*g.w*(1-z)),clamp(py-fy*g.h*z,GIU*g.h*(1-z),SU*g.h*(1-z)),z];
  }
  function camera(s){var p=punto(s);return 'translate3d('+p[0].toFixed(2)+'px,'+p[1].toFixed(2)+'px,0) scale('+p[2].toFixed(4)+')';}

  /* quanto può avvicinarsi senza che il capo passi sotto il nome o sotto il prezzo: la sagoma del capo
     (FD.sil: da dove a dove arriva, riga per riga) contro il posto vero delle scritte su questo schermo */
  function avvicina(){
    var zm=FD.zoom[g.desk?0:1],W=g.scritte,G=FD.sil;
    if(!W||!G)return zm;
    for(;zm>1.02;zm-=.02){Z=zm;if(libero(W,G))return zm;}
    return 1.02;
  }
  function libero(W,G){
    for(var s=.14;s<1.62;s+=.06){
      var p=punto(s);
      for(var j=0;j<G.length;j++){
        if(!G[j])continue;
        var y=g.y+p[1]+(j+.5)/G.length*g.h*p[2];
        if(y<W[0][1]-12||y>g.vh)continue;
        var x0=g.x+p[0]+G[j][0]/100*g.w*p[2],x1=g.x+p[0]+G[j][1]/100*g.w*p[2];
        for(var i=0;i<W.length;i++)
          if(y>W[i][1]-12&&y<W[i][3]+12&&x1>W[i][0]-14&&x0<W[i][2]+14)return false;
      }
    }
    return true;
  }

  w.blFilm={
    misura:misura,
    pronto:function(){
      return Promise.all([A,BI].map(function(i){return i&&i.decode?i.decode()['catch'](function(){}):null;}));
    },
    passo:function(s,posa){
      if(!g)return;
      // la posa: da dove riposa nel film a dove sta la foto nella scheda
      var e=sine(clamp(posa/.82,0,1)),m=g.meta,k=1,tx=0,ty=0;
      if(m&&e>0){k=lerp(1,m.w/g.w,e);tx=(m.x-g.x)*e;ty=(m.y-g.y)*e;}
      set(capo,'c:transform',e>0?'translate3d('+tx.toFixed(2)+'px,'+ty.toFixed(2)+'px,0) scale('+k.toFixed(5)+')':'none');
      set(A,'a:transform',camera(s));
      if(B){
        // la linea va (mostra l'altro lato) e torna (di nuovo il davanti)
        var q=sine(seg(s,T.va[0],T.va[1]))*(1-sine(seg(posa,.04,.5)));
        var on=q>0;
        set(B,'b:visibility',on?'visible':'hidden');
        if(on){
          set(B,'b:transform','translate3d('+(-(1-q)*g.w).toFixed(1)+'px,0,0)');
          set(BI,'i:transform','translate3d('+((1-q)*g.w+bx).toFixed(1)+'px,'+by.toFixed(1)+'px,0)');
          set(RB,'r:transform','translate3d('+(q*g.w).toFixed(1)+'px,0,0)');
        }
        set(RB,'r:opacity',on&&q<1?Math.min(1,Math.sin(Math.PI*q)*4).toFixed(3):'0');
      }
      // all'arrivo la foto sul nero diventa la foto vera, nello stesso punto
      // (il berretto fa eccezione: in 3D è tondo, nella foto è piatto, quindi prima si spegne e poi si accende la foto)
      var c=seg(posa,TONDO?.88:.8,.98);
      set(C,'f:visibility',c>0?'visible':'hidden');
      set(C,'f:opacity',c.toFixed(3));
    }
  };
})();
