/* Bluèlle — il capo sul manichino invisibile.
   Le due foto vere (davanti e retro) stanno su una forma ricavata dalla sagoma del capo:
   un guscio vuoto, aperto all'orlo, ai polsini e al collo, che si gira con lo scroll.
   Poi la forma lascia la scena e arrivano le foto. three.js, una luce sola, si disegna
   solo quando l'angolo cambia. Senza WebGL: davanti e retro in dissolvenza. */
(function(){
  'use strict';
  var d=document,w=window;
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var outCubic=function(t){return 1-Math.pow(1-t,3);};

  var FD=JSON.parse($('#filmData').textContent);
  var film=$('#film'),stage=$('.pf-stage',film),cv=$('.t3-canvas',film);
  var fbF=$('.t3-fb-f',film),fbB=$('.t3-fb-b',film);
  var layer=$('.t3-photos',film),tiles=$$('.t3-ph',film),head=$('.t3-head',film),all=$('.t3-all',film);
  var BEANIE=FD.model==='beanie'?FD.beanie:null;      // il berretto: una forma intera, non due gusci
  var R=FD.rect||[0,0,1000,1000],NX=FD.grid?FD.grid[0]:2,NY=FD.grid?FD.grid[1]:2;
  var WU=(R[2]-R[0])/1000,HU=(R[3]-R[1])/1000;         // 1 unità = 1000 pixel della foto
  var AX=FD.axis!=null?(FD.axis-(R[0]+R[2])/2)/1000:0; // l'asse della rotazione: il centro del busto
  if(BEANIE){WU=BEANIE.width_cm/10*1.04;HU=BEANIE.height_cm/10*1.06;AX=0;}   // 1 unità = 10 cm
  var ELEV=FD.elev||.05;                               // la camera, un poco dall'alto

  /* l'angolo (gradi) lungo lo scroll: si gira un poco, va sul retro, si ferma, torna davanti */
  var KEYS=FD.turn||[[0,0],[.08,0],[.18,-28],[.36,180],[.46,192],[.62,360]];
  function angleAt(p){
    if(p<=KEYS[0][0])return KEYS[0][1];
    for(var i=0;i<KEYS.length-1;i++){
      var A=KEYS[i],B=KEYS[i+1];
      if(p<=B[0])return A[1]+(B[1]-A[1])*sine((p-A[0])/(B[0]-A[0]));
    }
    return KEYS[KEYS.length-1][1];
  }
  var PH=FD.photos||{a:.62,gap:.034,dur:.17,fade:[.6,.78]};

  /* ── la scena ── */
  var gl=false,THREE=w.THREE,renderer=null,scene,camera,group,ready=false,failed=false;
  var vw=1,vh=1,desk=false,capTop=0,lastA=null,lastSize='';
  function webgl(){
    try{var c=d.createElement('canvas');return !!(w.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch(e){return false;}
  }
  function fallback(){
    failed=true;film.classList.add('t3-flat');
    if(cv)cv.style.display='none';
  }
  if(!THREE||!webgl())fallback();
  else{
    try{
      renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'});
      renderer.setClearColor(0x000000,0);
      scene=new THREE.Scene();
      camera=new THREE.PerspectiveCamera(26,1,.1,60);
      group=new THREE.Group();scene.add(group);
      scene.add(new THREE.AmbientLight(0xffffff,.56));
      var key=new THREE.DirectionalLight(0xffffff,.58);key.position.set(-.45,.55,.75);scene.add(key);
      if(FD.rim){var rim=new THREE.DirectionalLight(0xdfe8ff,FD.rim);rim.position.set(.6,.45,-.8);scene.add(rim);}
      gl=true;
      cv.addEventListener('webglcontextlost',function(e){e.preventDefault();fallback();},false);
    }catch(e){fallback();}
  }

  /* le altezze della forma: PNG a 16 bit (rosso = byte alto, verde = byte basso, centesimi di pixel) */
  function loadImage(src){
    return new Promise(function(ok,ko){var im=new Image();im.decoding='async';im.onload=function(){ok(im);};im.onerror=ko;im.src=src;});
  }
  function heights(im){
    var c=d.createElement('canvas');c.width=NX;c.height=NY;
    var x=c.getContext('2d');x.drawImage(im,0,0);
    var px=x.getImageData(0,0,NX,NY).data,h=new Float32Array(NX*NY),q=(FD.hq||.01)/1000;
    for(var i=0;i<NX*NY;i++)h[i]=(px[i*4]*256+px[i*4+1])*q;
    return h;
  }
  function shell(h,sign){
    var g=new THREE.PlaneGeometry(WU,HU,NX-1,NY-1),pos=g.attributes.position;
    for(var k=0;k<NX*NY;k++){pos.setX(k,pos.getX(k)-AX);pos.setZ(k,sign*h[k]);}
    if(sign<0){  // il retro guarda all'indietro: si girano i triangoli
      var ix=g.index.array;
      for(var t=0;t<ix.length;t+=3){var s=ix[t+1];ix[t+1]=ix[t+2];ix[t+2]=s;}
    }
    g.computeVertexNormals();
    return g;
  }
  function texture(im){
    var t=new THREE.Texture(im);
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate=true;
    return t;
  }
  var TEX=[];                                           // [texture, nome del file] per l'alta definizione
  function build(h,imF,imB){
    var tF=texture(imF),tB=texture(imB);
    TEX=[[tF,'front-'],[tB,'back-']];
    var out=function(t){var m=new THREE.MeshLambertMaterial({map:t,alphaTest:.5});m.alphaToCoverage=true;return m;};
    // l'interno del capo: la stessa maglia, in ombra (si vede dall'orlo, dai polsini, dal collo)
    var inn=function(t){var m=new THREE.MeshBasicMaterial({map:t,color:0x463c35,alphaTest:.5,side:THREE.BackSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4});m.alphaToCoverage=true;return m;};
    var gF=shell(h,1),gB=shell(h,-1);
    group.add(new THREE.Mesh(gF,out(tF)),new THREE.Mesh(gB,out(tB)),new THREE.Mesh(gF,inn(tF)),new THREE.Mesh(gB,inn(tB)));
    ready=true;lastA=null;
    if(curP>=0)w.blTurn(curP);
  }
  /* ── il berretto indossato ──────────────────────────────────────────────────
     Una forma di rivoluzione a sezione ellittica (la testa), in cm, con le misure di beanie.json:
     il risvolto (piega in basso, fascia, orlo arrotolato sopra) e, dietro l'orlo, il corpo che sale
     a cupola fino alla punta (superellisse). Le due foto stanno su un'unica mappa: U intorno alla
     testa, V lungo il meridiano con gli stessi tratti; il rilievo delle coste e della toppa è nella
     normal map. Le coste, verticali nella foto, convergono sulla punta come nella maglia vera. */
  function beanieMeshes(G,tex,nrm){
    var NU=w.innerWidth<900?160:220,PI=Math.PI;
    var a0=G.a0,b0=G.b0,ch=G.cuff_h,rf=G.fold_r,rl=G.lip_r,n=G.n,hb=G.hb,tp=G.taper;
    var act=a0-tp*ch,bct=b0-tp*ch,ab=act-2*rl,bb=bct-2*rl;
    var Z0=-rf,Z1=ch+hb,ZC=(Z0+Z1)/2;                  // altezza da cima a fondo, centrata
    function grid(rows,ncol){                           // rows: [{da,db,z,v}] lungo il meridiano; da/db per colonna
      var nr=rows.length,pos=new Float32Array((ncol+1)*nr*3),uv=new Float32Array((ncol+1)*nr*2),idx=[];
      for(var j=0;j<nr;j++){
        for(var i=0;i<=ncol;i++){
          var th=-PI/2+2*PI*i/ncol,sn=Math.sin(th),cs=Math.cos(th),r=rows[j](th);
          var k=(j*(ncol+1)+i);
          pos[k*3]=r[0]*sn/10;pos[k*3+1]=(r[2]-ZC)/10;pos[k*3+2]=r[1]*cs/10;
          uv[k*2]=i/ncol;uv[k*2+1]=r[3];
        }
      }
      for(j=0;j<nr-1;j++)for(i=0;i<ncol;i++){
        var a=j*(ncol+1)+i,b=a+1,c=a+ncol+2,d=a+ncol+1;
        idx.push(a,b,c,a,c,d);
      }
      var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(pos,3));
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();
      // la giuntura dietro (θ = -90° = 270°): le normali delle due colonne gemelle si uniscono
      var nm=g.attributes.normal;
      for(j=0;j<nr;j++){
        var p=j*(ncol+1),q=p+ncol;
        var x=nm.getX(p)+nm.getX(q),y=nm.getY(p)+nm.getY(q),z=nm.getZ(p)+nm.getZ(q),l=Math.sqrt(x*x+y*y+z*z)||1;
        nm.setXYZ(p,x/l,y/l,z/l);nm.setXYZ(q,x/l,y/l,z/l);
      }
      return g;
    }
    // il risvolto: un poco di fodera dentro, la piega in basso, la fascia, l'orlo sopra
    var R1=[],j,NF=10,NC=64,NL=12,NI=6;
    for(j=0;j<NI;j++){(function(t){R1.push(function(){return [a0-2*rf,b0-2*rf,2.4*(1-t),0];});})(j/NI);}
    for(j=0;j<=NF;j++){(function(t){R1.push(function(){
      var ph=PI+PI*t,dr=-rf+rf*Math.cos(ph);return [a0+dr,b0+dr,rf*Math.sin(ph),G.sF*t];});})(j/NF);}
    for(j=1;j<=NC;j++){(function(t){R1.push(function(){
      var z=ch*t;return [a0-tp*z,b0-tp*z,z,G.sF+(G.s1-G.sF)*t];});})(j/NC);}
    for(j=1;j<=NL;j++){(function(t){R1.push(function(){
      var ph=PI*t,dr=-rl+rl*Math.cos(ph);return [act+dr,bct+dr,ch+rl*Math.sin(ph),G.s1+(G.s2-G.s1)*t];});})(j/NL);}
    // il corpo: parte da sotto l'orlo (nascosto) e sale a cupola; tratto a lunghezza d'arco per ogni meridiano
    var NB=96,NPH=256,R2=[];
    var cache={};
    function bodyAt(th,t){
      var key=th.toFixed(5),T=cache[key];
      if(!T){
        var rho=Math.sqrt(Math.pow(ab*Math.sin(th),2)+Math.pow(bb*Math.cos(th),2));
        T={ph:new Float32Array(NPH+1),L:new Float32Array(NPH+1)};
        var px=rho,pz=0;
        for(var k=0;k<=NPH;k++){
          var ph=PI/2*k/NPH,rn=Math.pow(Math.max(0,Math.cos(ph)),2/n),zz=Math.pow(Math.max(0,Math.sin(ph)),2/n);
          var x=rho*rn,z=hb*zz;
          T.ph[k]=ph;T.L[k]=(k?T.L[k-1]+Math.hypot(x-px,z-pz):0);px=x;pz=z;
        }
        cache[key]=T;
      }
      var target=t*T.L[NPH],lo=0,hi=NPH;
      while(hi-lo>1){var mid=(lo+hi)>>1;if(T.L[mid]<target)lo=mid;else hi=mid;}
      var f=clamp((target-T.L[lo])/Math.max(1e-6,T.L[hi]-T.L[lo]),0,1),ph2=T.ph[lo]+(T.ph[hi]-T.ph[lo])*f;
      return [Math.pow(Math.max(0,Math.cos(ph2)),2/n),Math.pow(Math.max(0,Math.sin(ph2)),2/n)];
    }
    R2.push(function(){return [ab,bb,ch-1.2,G.s2];});
    for(j=0;j<=NB;j++){(function(t){R2.push(function(th){
      var q=bodyAt(th,t);return [ab*q[0],bb*q[0],ch+hb*q[1],G.s2+(1-G.s2)*t];});})(j/NB);}
    var out=new THREE.MeshLambertMaterial({map:tex,normalMap:nrm});
    out.normalScale.set(1,1);
    var inn=new THREE.MeshLambertMaterial({color:0x10142a,side:THREE.BackSide});
    var g1=grid(R1,NU),g2=grid(R2,NU);
    // la punta: un punto solo, con la normale verso l'alto (niente stella di ombre)
    var nm2=g2.attributes.normal,top=(R2.length-1)*(NU+1);
    for(j=0;j<=NU;j++)nm2.setXYZ(top+j,0,1,0);
    return [new THREE.Mesh(g1,out),new THREE.Mesh(g2,out),new THREE.Mesh(g1,inn),new THREE.Mesh(g2,inn)];
  }
  function buildBeanie(imA,imN){
    var tA=texture(imA),tN=texture(imN);
    TEX=[[tA,'atlas-'],[tN,'normal-']];
    tA.wrapS=tN.wrapS=THREE.RepeatWrapping;
    beanieMeshes(BEANIE,tA,tN).forEach(function(m){group.add(m);});
    ready=true;lastA=null;
    if(curP>=0)w.blTurn(curP);
  }

  var variant=w.innerWidth<900?'m':'d';
  if(gl&&BEANIE){
    Promise.all([loadImage(FD.base+'atlas-'+variant+'.webp'),loadImage(FD.base+'normal-'+variant+'.webp')])
      .then(function(r){buildBeanie(r[0],r[1]);})
      ['catch'](function(){fallback();ready=true;});
  }else if(gl){
    Promise.all([loadImage(FD.base+'h.png'),loadImage(FD.base+'front-'+variant+'.webp'),loadImage(FD.base+'back-'+variant+'.webp')])
      .then(function(r){build(heights(r[0]),r[1],r[2]);})
      ['catch'](function(){fallback();ready=true;});
  }

  /* l'inquadratura: dove sta il capo nello schermo (come il film: a destra sul computer,
     sopra i testi sul telefono) */
  function frame(){
    var nav=64,a;
    if(desk)a=[vw*.38,vh*.12,vw*.94,vh*.88];
    else{var bottom=Math.min(capTop>0?capTop-26:vh*.6,vh*.66);a=[vw*.04,nav+12,vw*.96,Math.max(bottom,nav+vh*.3)];}
    var cx=(a[0]+a[2])/2,cy=(a[1]+a[3])/2,aw=a[2]-a[0],ah=a[3]-a[1];
    var t=Math.tan(camera.fov*Math.PI/360);
    // la distanza che fa stare il capo nel riquadro (di fronte, con un po' di margine)
    var D=Math.max(WU*vh/(2*t*aw),HU*vh/(2*t*ah))*1.04+.32;
    camera.aspect=vw/vh;
    camera.position.set(0,D*Math.sin(ELEV),D*Math.cos(ELEV));
    camera.lookAt(0,0,0);
    camera.setViewOffset(vw,vh,vw/2-cx,vh/2-cy,vw,vh);
    camera.updateProjectionMatrix();
    stage.style.setProperty('--gx',(cx/vw*100).toFixed(1)+'%');
    stage.style.setProperty('--gy',(cy/vh*100).toFixed(1)+'%');
  }
  var lastArgs=null;
  function size(nvw,nvh,ndesk,ncap){
    lastArgs=[nvw,nvh,ndesk,ncap];
    if(V.on)return false;
    var k=nvw+'x'+nvh+(ndesk?'d':'m')+ncap;
    if(k===lastSize)return false;
    lastSize=k;vw=nvw;vh=nvh;desk=ndesk;capTop=ncap;
    if(gl){
      renderer.setPixelRatio(Math.min(w.devicePixelRatio||1,2));
      renderer.setSize(vw,vh,false);
      frame();
    }
    lastA=null;
    return true;
  }

  /* ── le foto che arrivano ── */
  var lastPh=-1;
  function photos(p){
    var v=clamp((p-PH.a+.02)/.4,0,1);
    if(v===lastPh)return;lastPh=v;
    var on=p>PH.a-.02;
    layer.style.visibility=on?'visible':'hidden';
    tiles.forEach(function(el,i){
      var q=clamp((p-(PH.a+i*PH.gap))/PH.dur,0,1),e=outCubic(q),rot=(i%2?1:-1)*(5-i*.6);
      el.style.opacity=clamp(q*2.4,0,1).toFixed(3);
      el.style.transform='translate3d(0,'+((1-e)*(vh*.72+i*vh*.05)).toFixed(1)+'px,0) rotate('+((1-e)*rot).toFixed(2)+'deg)';
      el.style.pointerEvents=q>.9?'auto':'none';
    });
    var hq=clamp((p-PH.a)/.08,0,1);
    head.style.opacity=hq.toFixed(3);head.style.transform='translateY('+((1-outCubic(hq))*18).toFixed(1)+'px)';
    var lq=clamp((p-(PH.a+tiles.length*PH.gap+PH.dur*.4))/.06,0,1);
    all.style.opacity=lq.toFixed(3);all.style.pointerEvents=lq>.9?'auto':'none';
    // la forma si allontana mentre arrivano le foto
    var f=clamp((p-PH.fade[0])/(PH.fade[1]-PH.fade[0]),0,1),s=1-.12*sine(f);
    var el=failed?film.querySelector('.t3-fb'):cv;
    if(el){
      el.style.opacity=f>0?(1-sine(f)).toFixed(3):'';
      el.style.transform=f>0?'translateY('+(-vh*.06*sine(f)).toFixed(1)+'px) scale('+s.toFixed(4)+')':'';
    }
  }

  /* ── chiamata dalla pagina a ogni passo dello scroll ── */
  var curP=-1;
  w.blTurn=function(p,nvw,nvh,ndesk,ncap){
    curP=p;
    if(nvw)size(nvw,nvh,ndesk,ncap||0);
    photos(p);
    var A=angleAt(p);
    if(failed){
      // senza WebGL: davanti e retro in dissolvenza, seguendo l'angolo
      var b=clamp((Math.cos(A*Math.PI/180)*-1+1)/2,0,1);
      if(fbB)fbB.style.opacity=sine(b).toFixed(3);
      return true;
    }
    if(!ready)return false;
    if(spin)spin.classList.toggle('on',p<PH.a-.04);
    if(V.on)return true;
    // il giro dato col dito resta finché non scorri via, poi torna dolcemente alla storia
    if(pAtRelease!=null&&!drag&&Math.abs(p-pAtRelease)>.035){pAtRelease=null;easeHome();}
    renderFilm();
    return true;
  };
  /* ── giralo tu ────────────────────────────────────────────────────────────────
     Sul palco: trascini in orizzontale e il capo gira sotto il dito (lo scroll in verticale resta
     dello scroll), con l'inerzia; quando riprendi a scorrere torna alla sua storia.
     "Giralo tu" apre il visore a tutto schermo: giri, inclini, ingrandisci (due dita, rotella),
     doppio tocco per ricentrare; sul telefono le texture passano in alta definizione. */
  var V={on:false,el:null,stage:null,yaw:0,pitch:0,zoom:1,vy:0,vp:0,raf:0,ptrs:{},pinch:null,lastTap:0,opener:null,home:null,next:null,hd:false};
  var PMIN=BEANIE?-14:-8,PMAX=BEANIE?62:16,ZMAX=BEANIE?2.8:2.2;
  var yawU=0,velU=0,drag=null,inertiaId=0,homeId=0,pAtRelease=null,spin=null;
  function filmAngle(){return angleAt(curP<0?0:curP)+yawU;}
  function renderFilm(){
    if(!ready||failed||V.on)return;
    var A=filmAngle();
    if(A!==lastA){lastA=A;group.rotation.y=A*Math.PI/180;renderer.render(scene,camera);}
  }
  function degPx(W){return 270/Math.max(320,W);}         // tutta la larghezza: tre quarti di giro
  function inertia(){
    cancelAnimationFrame(inertiaId);
    (function step(){
      if(Math.abs(velU)<.04){velU=0;return;}
      yawU+=velU;velU*=.93;renderFilm();
      inertiaId=requestAnimationFrame(step);
    })();
  }
  function easeHome(){
    cancelAnimationFrame(homeId);cancelAnimationFrame(inertiaId);velU=0;
    var from=yawU,to=Math.round(yawU/360)*360,t0=performance.now();
    if(Math.abs(from-to)<.5){yawU=0;return;}
    (function step(now){
      var k=clamp((now-t0)/700,0,1);
      yawU=from+(to-from)*outCubic(k);renderFilm();
      if(k<1)homeId=requestAnimationFrame(step);else{yawU=0;lastA=null;}
    })(t0);
  }
  if(gl&&cv){
    cv.addEventListener('pointerdown',function(e){
      if(!ready||failed||V.on||!e.isPrimary||e.button>0||curP>PH.a)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false};
      cancelAnimationFrame(inertiaId);cancelAnimationFrame(homeId);velU=0;
    });
    cv.addEventListener('pointermove',function(e){
      if(!drag||e.pointerId!==drag.id)return;
      var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved){
        if(Math.abs(dx)<6&&Math.abs(dy)<6)return;
        if(Math.abs(dy)>Math.abs(dx)){drag=null;return;}  // è uno scroll: lo lascio alla pagina
        drag.moved=true;cv.classList.add('is-drag');
        try{cv.setPointerCapture(e.pointerId);}catch(err){}
      }
      var now=performance.now(),dd=dx*degPx(vw);
      yawU+=dd;velU=dd/Math.max(8,now-drag.t)*16;
      drag.x=e.clientX;drag.y=e.clientY;drag.t=now;
      renderFilm();
    });
    var endDrag=function(e){
      if(!drag||e.pointerId!==drag.id)return;
      var moved=drag.moved;drag=null;cv.classList.remove('is-drag');
      if(moved){pAtRelease=curP;inertia();}
    };
    cv.addEventListener('pointerup',endDrag);
    cv.addEventListener('pointercancel',endDrag);
    // il bottone sul palco e quello accanto alla lente nella scheda
    spin=d.createElement('button');spin.type='button';spin.className='t3-spin';
    spin.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/><ellipse cx="12" cy="12" rx="3.2" ry="8" opacity=".55"/></svg><span>Giralo tu</span>';
    spin.setAttribute('aria-label','Gira il capo in 3D come vuoi');
    stage.appendChild(spin);
    spin.addEventListener('click',function(){openViewer(spin);});
    var tools=d.querySelector('.bx-tools');
    if(tools){
      var b3=d.createElement('button');b3.type='button';b3.className='bx-3d';
      b3.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4h-4"/></svg><span>3D</span>';
      b3.setAttribute('aria-label','Gira il capo in 3D');
      tools.insertBefore(b3,tools.firstChild);
      b3.addEventListener('click',function(){openViewer(b3);});
    }
  }

  function buildViewer(){
    var el=d.createElement('div');el.className='t3-v';el.hidden=true;
    el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Il capo in 3D');
    var name=(d.body.getAttribute('data-pname')||'');
    el.innerHTML='<div class="t3-v-stage"></div>'+
      '<div class="t3-v-top"><span class="t3-v-t"></span><button class="t3-v-x" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>Chiudi</button></div>'+
      '<p class="t3-v-hint">Trascina per girarlo · due dita per ingrandire · doppio tocco per ricentrare</p>'+
      '<div class="t3-v-bar"><button type="button" data-v="out" aria-label="Rimpicciolisci">−</button><button type="button" data-v="home">Ricentra</button><button type="button" data-v="in" aria-label="Ingrandisci">+</button></div>';
    el.querySelector('.t3-v-t').textContent=name;
    d.body.appendChild(el);
    V.el=el;V.stage=el.querySelector('.t3-v-stage');
    el.querySelector('.t3-v-x').addEventListener('click',closeViewer);
    el.querySelector('[data-v="home"]').addEventListener('click',function(){vHome();});
    el.querySelector('[data-v="in"]').addEventListener('click',function(){vZoomTo(V.zoom*1.35);});
    el.querySelector('[data-v="out"]').addEventListener('click',function(){vZoomTo(V.zoom/1.35);});
    // i gesti: un dito gira e inclina, due dita ingrandiscono
    V.stage.addEventListener('pointerdown',function(e){
      V.ptrs[e.pointerId]={x:e.clientX,y:e.clientY};
      try{V.stage.setPointerCapture(e.pointerId);}catch(err){}
      cancelAnimationFrame(V.raf);V.vy=V.vp=0;
      var ids=Object.keys(V.ptrs);
      if(ids.length===2){var a=V.ptrs[ids[0]],b=V.ptrs[ids[1]];V.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:V.zoom};}
      if(ids.length===1){
        var now=performance.now();
        if(e.pointerType!=='mouse'&&now-V.lastTap<300){vHome();V.lastTap=0;}else V.lastTap=now;
        V.t=now;
      }
      hint(false);
    });
    V.stage.addEventListener('pointermove',function(e){
      var p=V.ptrs[e.pointerId];if(!p)return;
      var ids=Object.keys(V.ptrs);
      if(ids.length>=2&&V.pinch){
        p.x=e.clientX;p.y=e.clientY;
        var a=V.ptrs[ids[0]],b=V.ptrs[ids[1]];
        V.zoom=clamp(V.pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/Math.max(1,V.pinch.d),1,ZMAX);
        vRender();return;
      }
      var dx=e.clientX-p.x,dy=e.clientY-p.y,now=performance.now(),dt=Math.max(8,now-(V.t||now));
      p.x=e.clientX;p.y=e.clientY;V.t=now;
      if(Math.abs(dx)+Math.abs(dy)>2)V.lastTap=0;
      var k=degPx(V.el.clientWidth)/Math.sqrt(V.zoom);
      V.yaw+=dx*k;V.pitch=clamp(V.pitch+dy*k*.8,PMIN,PMAX);
      V.vy=dx*k/dt*16;V.vp=dy*k*.8/dt*16;
      vRender();
    });
    var up=function(e){
      if(!V.ptrs[e.pointerId])return;
      delete V.ptrs[e.pointerId];
      var n=Object.keys(V.ptrs).length;
      if(n<2)V.pinch=null;
      if(n===0)vInertia();
    };
    V.stage.addEventListener('pointerup',up);V.stage.addEventListener('pointercancel',up);
    V.stage.addEventListener('dblclick',function(){vHome();});
    el.addEventListener('wheel',function(e){
      e.preventDefault();e.stopPropagation();
      V.zoom=clamp(V.zoom*Math.exp(-e.deltaY*.0016),1,ZMAX);vRender();hint(false);
    },{passive:false});
    el.addEventListener('keydown',function(e){
      var k=e.key;
      if(k==='Escape'){e.preventDefault();closeViewer();}
      else if(k==='ArrowLeft'){V.yaw-=15;vRender();}
      else if(k==='ArrowRight'){V.yaw+=15;vRender();}
      else if(k==='ArrowUp'){V.pitch=clamp(V.pitch-8,PMIN,PMAX);vRender();}
      else if(k==='ArrowDown'){V.pitch=clamp(V.pitch+8,PMIN,PMAX);vRender();}
      else if(k==='+'||k==='='){vZoomTo(V.zoom*1.35);}
      else if(k==='-'){vZoomTo(V.zoom/1.35);}
      else if(k==='Tab'){                                 // il fuoco resta nel visore
        var f=[].slice.call(el.querySelectorAll('button')),i=f.indexOf(d.activeElement);
        e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();
      }
    });
    w.addEventListener('resize',function(){if(V.on){vResize();vRender();}});
  }
  function hint(show){var h=V.el&&V.el.querySelector('.t3-v-hint');if(h)h.classList.toggle('off',!show);}
  function vResize(){
    var W=V.el.clientWidth,H=V.el.clientHeight;
    renderer.setPixelRatio(Math.min(w.devicePixelRatio||1,2));
    renderer.setSize(W,H,false);
    camera.aspect=W/H;camera.clearViewOffset();camera.updateProjectionMatrix();
    V.W=W;V.H=H;
  }
  function vRender(){
    var W=V.W,H=V.H,t=Math.tan(camera.fov*Math.PI/360);
    var aw=W*(W<700?.86:.56),ah=H*.62;
    var D=(Math.max(WU*H/(2*t*aw),HU*H/(2*t*ah))*1.04+.32)/V.zoom,pr=V.pitch*Math.PI/180;
    camera.position.set(0,D*Math.sin(pr),D*Math.cos(pr));camera.lookAt(0,0,0);
    group.rotation.y=V.yaw*Math.PI/180;
    renderer.render(scene,camera);
  }
  function vInertia(){
    cancelAnimationFrame(V.raf);
    (function step(){
      if(Math.abs(V.vy)<.04&&Math.abs(V.vp)<.04)return;
      V.yaw+=V.vy;V.pitch=clamp(V.pitch+V.vp,PMIN,PMAX);V.vy*=.93;V.vp*=.85;vRender();
      V.raf=requestAnimationFrame(step);
    })();
  }
  function vAnim(toYaw,toPitch,toZoom,ms){
    cancelAnimationFrame(V.raf);
    var y0=V.yaw,p0=V.pitch,z0=V.zoom,t0=performance.now();
    (function step(now){
      var k=outCubic(clamp((now-t0)/ms,0,1));
      V.yaw=y0+(toYaw-y0)*k;V.pitch=p0+(toPitch-p0)*k;V.zoom=z0+(toZoom-z0)*k;vRender();
      if(k<1)V.raf=requestAnimationFrame(step);
    })(t0);
  }
  function vHome(){vAnim(Math.round(V.yaw/360)*360,ELEV*180/Math.PI,1,650);}
  function vZoomTo(z){vAnim(V.yaw,V.pitch,clamp(z,1,ZMAX),320);hint(false);}
  function upgrade(){                                    // sul telefono: le texture del computer, più nitide da vicino
    if(V.hd||variant==='d'||!TEX.length)return;V.hd=true;
    TEX.forEach(function(t){
      loadImage(FD.base+t[1]+'d.webp').then(function(im){
        // una texture nuova al posto della vecchia (la memoria della scheda grafica ha misure fisse)
        var old=t[0],nt=texture(im);nt.wrapS=old.wrapS;nt.wrapT=old.wrapT;
        group.traverse(function(o){
          var m=o.material;if(!m)return;
          if(m.map===old)m.map=nt;
          if(m.normalMap===old)m.normalMap=nt;
        });
        old.dispose();t[0]=nt;
        if(V.on)vRender();else{lastA=null;renderFilm();}
      })['catch'](function(){});
    });
  }
  function openViewer(opener){
    if(!ready||failed||V.on)return;
    if(!V.el)buildViewer();
    cancelAnimationFrame(inertiaId);cancelAnimationFrame(homeId);velU=0;
    V.on=true;V.opener=opener||null;V.home=cv.parentNode;V.next=cv.nextSibling;
    var a=((filmAngle()%360)+360)%360;V.yaw=a>180?a-360:a;
    V.pitch=ELEV*180/Math.PI;V.zoom=1;V.ptrs={};V.pinch=null;
    V.el.hidden=false;V.stage.appendChild(cv);
    d.documentElement.classList.add('t3-v-open');
    vResize();vRender();hint(true);
    requestAnimationFrame(function(){V.el.classList.add('on');});
    var x=V.el.querySelector('.t3-v-x');try{x.focus({preventScroll:true});}catch(err){x.focus();}
    upgrade();
  }
  function closeViewer(){
    if(!V.on)return;
    cancelAnimationFrame(V.raf);
    V.el.classList.remove('on');d.documentElement.classList.remove('t3-v-open');
    V.home.insertBefore(cv,V.next);
    V.on=false;
    // il capo torna nel film girato come l'hai lasciato; scorrendo torna alla sua storia
    yawU=V.yaw-angleAt(curP<0?0:curP);pAtRelease=curP;
    lastSize='';if(lastArgs)size(lastArgs[0],lastArgs[1],lastArgs[2],lastArgs[3]);
    lastA=null;renderFilm();
    setTimeout(function(){if(!V.on)V.el.hidden=true;},360);
    if(V.opener){try{V.opener.focus({preventScroll:true});}catch(err){}}
  }

  w.addEventListener('resize',function(){lastSize='';});
})();
