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
  function build(h,imF,imB){
    var tF=texture(imF),tB=texture(imB);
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
  function size(nvw,nvh,ndesk,ncap){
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
    if(A!==lastA){
      lastA=A;
      group.rotation.y=A*Math.PI/180;
      renderer.render(scene,camera);
    }
    return true;
  };
  w.addEventListener('resize',function(){lastSize='';});
})();
