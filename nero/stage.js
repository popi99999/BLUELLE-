/* Bluèlle — il pezzo che si racconta mentre scorri.
   Il capo acceso sul nero; scorrendo la camera entra nel dettaglio (dove la foto ha più
   disegno: stampe, loghi, etichette), si ferma, esce; una linea Tiffany passa sul capo e
   lascia la seconda vista; poi il capo si allontana e arrivano le foto vere.
   Solo transform e opacity su immagini già decodificate: nessun disegno per frame, la
   scheda grafica fa tutto da sola. Lo zoom muove l'immagine stessa (non il riquadro che la
   contiene): il browser la tiene come texture alla sua risoluzione, nitida anche ingrandita. Chiamato dalla pagina a ogni passo (window.blStage). */
(function(){
  'use strict';
  var d=document,w=window;
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var outCubic=function(t){return 1-Math.pow(1-t,3);};
  var lerp=function(a,b,t){return a+(b-a)*t;};
  var seg=function(p,a,b){return clamp((p-a)/(b-a),0,1);};

  var FD=JSON.parse($('#filmData').textContent);
  var film=$('#film'),stage=$('.pf-stage',film);
  var A=$('.ps-a',film),AI=A?$('img',A):null,B=$('.ps-b',film),BI=B?$('img',B):null,RB=$('.ps-rb',film);
  var layer=$('.t3-photos',film),tiles=$$('.t3-ph',film),head=$('.t3-head',film),all=$('.t3-all',film);
  var FX=FD.focus[0],FY=FD.focus[1],ZOOM=FD.zoom||2;
  var HASB=!!B;
  /* i tempi lungo lo scroll */
  var T=FD.t||(HASB?{zin:[.07,.30],hold:[.30,.37],zout:[.37,.47],wipe:[.48,.58],push:[.58,.70],ph:.66,fade:[.64,.80]}
            :{zin:[.08,.40],hold:[.40,.50],zout:[.50,.64],wipe:[2,3],push:[2,3],ph:.66,fade:[.64,.80]});

  var vw=1,vh=1,desk=false,capTop=0,box={x:0,y:0,w:1,h:1},area=[0,0,1,1],sizeKey='',ready=false;

  /* le immagini si decodificano prima di muoversi: niente scatti al primo zoom */
  var imgs=$$('img',film).filter(function(i){return i.closest('.ps-a,.ps-b');});
  Promise.all(imgs.map(function(i){
    return (i.decode?i.decode():Promise.resolve())['catch'](function(){});
  })).then(function(){ready=true;if(curP>=0)w.blStage(curP);});

  function layout(){
    var nav=64;
    if(desk)area=[vw*.38,vh*.1,vw*.94,vh*.92];
    else{var bottom=Math.min(capTop>0?capTop-20:vh*.62,vh*.68);area=[0,nav,vw,Math.max(bottom,nav+vh*.34)];}
    var aw=area[2]-area[0],ah=area[3]-area[1];
    // il fotogramma 3:4 dentro l'area (il capo occupa l'83 % dell'altezza del fotogramma)
    var h=Math.min(ah*1.06,aw*4/3*1.06),wd=h*3/4;
    box={w:wd,h:h,x:(area[0]+area[2])/2-wd/2,y:area[1]+(ah-h)/2+(desk?0:h*.015)};
    [A,B].forEach(function(el){
      if(!el)return;
      el.style.width=box.w+'px';el.style.height=box.h+'px';
      el.style.left=box.x+'px';el.style.top=box.y+'px';
    });
    if(BI){BI.style.width=box.w+'px';BI.style.height=box.h+'px';}
    if(RB){RB.style.height=box.h+'px';RB.style.top=box.y+'px';RB.style.left=box.x+'px';}
    stage.style.setProperty('--gx',((box.x+box.w/2)/vw*100).toFixed(1)+'%');
    stage.style.setProperty('--gy',((box.y+box.h*.45)/vh*100).toFixed(1)+'%');
  }

  /* la camera: scala s attorno al punto del dettaglio, che viaggia verso il centro dell'area */
  function camera(z){
    // z: 0 = il capo intero, 1 = dentro il dettaglio
    var s=Math.exp(lerp(0,Math.log(ZOOM*(desk?1.12:1)),z));
    var fx=box.x+FX*box.w,fy=box.y+FY*box.h;                 // il dettaglio, a riposo
    var tx=lerp(fx,(area[0]+area[2])/2,z),ty=lerp(fy,(desk?(area[1]+area[3])/2:vh*.46),z);
    // dove deve finire il punto (tx,ty): l'elemento scala intorno al suo angolo in alto a sinistra
    var ox=tx-(FX*box.w)*s-box.x,oy=ty-(FY*box.h)*s-box.y;
    return 'translate3d('+ox.toFixed(2)+'px,'+oy.toFixed(2)+'px,0) scale('+s.toFixed(4)+')';
  }

  var last={};
  function set(el,k,v){if(!el||last[k]===v)return;last[k]=v;if(k.charAt(0)==='o')el.style.opacity=v;else el.style.transform=v;}

  function photos(p){
    if(!layer)return;
    var on=p>T.ph-.02;
    layer.style.visibility=on?'visible':'hidden';
    if(!on&&last.phOff)return;
    last.phOff=!on;
    tiles.forEach(function(el,i){
      var q=clamp((p-(T.ph+i*.034))/.17,0,1),e=outCubic(q),rot=(i%2?1:-1)*(5-i*.6);
      set(el,'o'+i,clamp(q*2.4,0,1).toFixed(3));
      set(el,'t'+i,'translate3d(0,'+((1-e)*(vh*.72+i*vh*.05)).toFixed(1)+'px,0) rotate('+((1-e)*rot).toFixed(2)+'deg)');
      el.style.pointerEvents=q>.9?'auto':'none';
    });
    var hq=clamp((p-T.ph)/.08,0,1);
    set(head,'oh',hq.toFixed(3));set(head,'th','translateY('+((1-outCubic(hq))*18).toFixed(1)+'px)');
    var lq=clamp((p-(T.ph+tiles.length*.034+.07))/.06,0,1);
    set(all,'oa',lq.toFixed(3));if(all)all.style.pointerEvents=lq>.9?'auto':'none';
  }

  var curP=-1;
  w.blStage=function(p,nvw,nvh,ndesk,ncap){
    curP=p;
    if(nvw){
      var k=nvw+'x'+nvh+(ndesk?'d':'m')+ncap;
      if(k!==sizeKey){sizeKey=k;vw=nvw;vh=nvh;desk=ndesk;capTop=ncap||0;layout();last={};}
    }
    if(!ready)return false;
    // lo zoom: entra, resta (con una deriva lenta), esce
    var z=sine(seg(p,T.zin[0],T.zin[1]))*(1-sine(seg(p,T.zout[0],T.zout[1])));
    var drift=1+.035*sine(seg(p,T.hold[0],T.zout[1]))*(1-seg(p,T.zout[0],T.zout[1]));
    var tA=camera(z);
    if(drift!==1)tA=tA.replace(/scale\(([\d.]+)\)/,function(m,s){return 'scale('+(+s*drift).toFixed(4)+')';});
    // la seconda vista: la linea passa sul capo e la lascia dietro di sé
    var q=HASB?sine(seg(p,T.wipe[0],T.wipe[1])):0;
    var push=HASB?1+.06*sine(seg(p,T.push[0],T.push[1])):1;
    // poi il capo si allontana mentre arrivano le foto
    var f=sine(seg(p,T.fade[0],T.fade[1])),fs=1-.1*f;
    var fadeT=f>0?' translate3d(0,'+(-vh*.05*f).toFixed(1)+'px,0)':'';
    if(q<1)set(AI,'tA',tA+(HASB?'':fadeT));
    set(A,'oA',(HASB?(q>=1?'0':'1'):(1-f).toFixed(3)));
    if(HASB){
      var W=box.w;
      // il contenitore scorre da sinistra, l'immagine dentro resta ferma: una tendina sul compositor
      set(B,'tB',(q<=0?'translate3d('+(-W).toFixed(1)+'px,0,0)':'translate3d('+(-(1-q)*W).toFixed(1)+'px,0,0)')+(f>0||push!==1?fadeT+' scale('+(push*fs).toFixed(4)+')':''));
      set(BI,'tBI','translate3d('+((1-q)*W).toFixed(1)+'px,0,0)');
      set(B,'oB',(q>0?(1-f).toFixed(3):'0'));
      set(RB,'tR','translate3d('+(q*W).toFixed(1)+'px,0,0)');
      set(RB,'oR',(q>0&&q<1?Math.min(1,Math.sin(Math.PI*q)*2.2).toFixed(3):'0'));
    }
    photos(p);
    return true;
  };
})();
