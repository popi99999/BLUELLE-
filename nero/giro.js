/* Bluèlle — il capo sul manichino invisibile, che gira mentre scorri.
   Le due foto vere (davanti e retro) stanno su una forma ricavata dalla sagoma del capo: un guscio
   vuoto, aperto all'orlo, ai polsini e al collo. In cima alla pagina c'è la foto vera; appena si
   scorre (o si gira col dito) il modello prende il suo posto, nello stesso punto e alla stessa misura:
   gira, si avvicina, mostra il retro e torna davanti mentre va a posarsi sulla foto della scheda.
   Tornando in cima torna la foto. three.js, una luce sola, si disegna solo quando cambia qualcosa.
   Senza WebGL resta il film con le foto (film.js), che questo script prende e accompagna. */
(function(){
  'use strict';
  var d=document,w=window;
  var qui=(d.currentScript&&d.currentScript.src||new URL('nero/giro.js',d.baseURI).href).replace(/[^\/]*$/,'');
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return [].slice.call((r||d).querySelectorAll(s));};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};
  var outCubic=function(t){return 1-Math.pow(1-t,3);};
  var seg=function(p,a,b){return clamp((p-a)/(b-a),0,1);};

  var DATI=JSON.parse($('#filmData').textContent),FD=DATI.g3;
  var film=$('#film'),stage=$('.fl-st',film),cv=$('.t3-canvas',film),fa=$('.fl-a',film),foto=w.blFilm;
  var BEANIE=FD.model==='beanie'?FD.beanie:null;      // il berretto: una forma intera, non due gusci
  var R=FD.rect||[0,0,1000,1000],NX=FD.grid?FD.grid[0]:2,NY=FD.grid?FD.grid[1]:2;
  var WU=(R[2]-R[0])/1000,HU=(R[3]-R[1])/1000;         // 1 unità = 1000 pixel della foto
  var AX=FD.axis!=null?(FD.axis-(R[0]+R[2])/2)/1000:0; // l'asse della rotazione: il centro del busto
  if(BEANIE){WU=BEANIE.width_cm/10*1.04;HU=BEANIE.height_cm/10*1.06;AX=0;}   // 1 unità = 10 cm
  var ELEV=FD.elev||.05;                               // la camera, un poco dall'alto

  /* l'angolo (gradi) e quanto è vicino, lungo lo scorrimento (in schermi) */
  var GIRO=DATI.t.giro,VICINO=DATI.t.vicino;
  var INDOSSO=DATI.t.indosso||null;                    // il berretto: steso nella foto, indossato in 3D; cresce dopo lo scambio e torna alla misura della foto per arrivare
  function lungo(K,s){
    if(s<=K[0][0])return K[0][1];
    for(var i=0;i<K.length-1;i++){
      var A=K[i],B=K[i+1];
      if(s<=B[0])return A[1]+(B[1]-A[1])*sine((s-A[0])/(B[0]-A[0]));
    }
    return K[K.length-1][1];
  }
  function angleAt(s){return lungo(GIRO,s);}

  /* ── la scena ── */
  var gl=false,THREE=null,renderer=null,scene,camera,group,ready=false,failed=false;
  var g=null,vw=1,vh=1,lastA=null,lastSize='',ox=0,oy=0,fp=0;
  function webgl(){
    try{
      var c=d.createElement('canvas'),x=w.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')),y=x&&x.getExtension('WEBGL_lose_context');
      if(y)y.loseContext();                              // era solo una prova: il posto serve a quello vero
      return !!x;
    }catch(e){return false;}
  }
  function fallback(){
    failed=true;film.classList.remove('is-3d');film.classList.add('no-3d');
    if(cv)cv.style.display='none';
    if(fa)fa.style.opacity='';
  }
  /* three.js (600 KB) arriva solo quando la pagina è già pronta; finché non c'è, e se non arriva, resta il film con le foto */
  function accendi(){
    THREE=w.THREE;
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
      cv.addEventListener('webglcontextlost',function(e){e.preventDefault();fallback();if(V.on)closeViewer();},false);
    }catch(e){fallback();}
    if(gl){gesti();carica();}
  }
  function chiama3(){
    if(!webgl()){fallback();return;}
    import(new URL('lib/three.min.js',qui).href).then(accendi)['catch'](fallback);
  }
  if((w.navigator.connection&&w.navigator.connection.saveData)||!cv)fallback();
  else{
    var presto=function(){if(w.requestIdleCallback)w.requestIdleCallback(chiama3,{timeout:600});else w.setTimeout(chiama3,120);};
    if(d.readyState==='complete')presto();else w.addEventListener('load',presto,{once:true});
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
    // sui fianchi le altezze non arrivano proprio a zero: tolgo quel filo, così davanti e dietro si toccano e di profilo non resta una fessura
    for(var k=0;k<NX*NY;k++){pos.setX(k,pos.getX(k)-AX);pos.setZ(k,sign*Math.max(0,h[k]-.016));}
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
  /* il contorno: si legge da una copia appena più morbida della sagoma (una curva, non una scaletta) e sfuma
     su un pixel; con la coverage dell'antialias non serve mettere in ordine i gusci */
  function bordo(m){
    m.alphaToCoverage=true;m.extensions={derivatives:true};
    m.onBeforeCompile=function(s){
      s.fragmentShader=s.fragmentShader
        .replace('#include <alphatest_fragment>','float al=texture2D(map,vUv,1.4).a;diffuseColor.a=clamp((al-.5)/max(fwidth(al),.0001)+.5,0.,1.);if(diffuseColor.a<.03)discard;')
        .replace('#include <output_fragment>','gl_FragColor=vec4(outgoingLight,diffuseColor.a);');
    };
    return m;
  }
  /* si prepara un passo alla volta, un fotogramma per ciascuno: mentre la forma nasce la pagina continua a scorrere */
  function respiro(){
    return new Promise(function(ok){
      w.requestAnimationFrame(function(){w.setTimeout(ok,0);});
      w.setTimeout(ok,150);                              // in una scheda nascosta i fotogrammi non arrivano
    });
  }
  function aPassi(L){
    return L.reduce(function(prima,f){return prima.then(respiro).then(function(){if(!failed)f();});},Promise.resolve());
  }
  function prove(){renderer.compile(scene,camera);}      // i programmi della scheda grafica, prima del primo disegno

  var TEX=[];                                           // [texture, nome del file] per l'alta definizione
  function build(imH,imF,imB){
    var h,tF,tB,gF,gB;
    return aPassi([
      function(){h=heights(imH);gF=shell(h,1);},
      function(){gB=shell(h,-1);},
      function(){tF=texture(imF);renderer.initTexture(tF);},
      function(){tB=texture(imB);renderer.initTexture(tB);},
      function(){vesti(gF,gB,tF,tB);size();},
      prove,pronto]);
  }
  function vesti(gF,gB,tF,tB){
    TEX=[[tF,'front-'],[tB,'back-']];
    var out=function(t){return bordo(new THREE.MeshLambertMaterial({map:t}));};
    // l'interno del capo: la stessa maglia, in ombra (si vede dall'orlo, dai polsini, dal collo)
    var inn=function(t){return bordo(new THREE.MeshBasicMaterial({map:t,color:0x463c35,side:THREE.BackSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4}));};
    group.add(new THREE.Mesh(gF,out(tF)),new THREE.Mesh(gB,out(tB)),new THREE.Mesh(gF,inn(tF)),new THREE.Mesh(gB,inn(tB)));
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
    var tA,tN,intorno=function(im){var t=texture(im);t.wrapS=THREE.RepeatWrapping;renderer.initTexture(t);return t;};
    return aPassi([
      function(){tA=intorno(imA);},
      function(){tN=intorno(imN);TEX=[[tA,'atlas-'],[tN,'normal-']];},
      function(){beanieMeshes(BEANIE,tA,tN).forEach(function(m){group.add(m);});},
      size,prove,pronto]);
  }

  var variant=w.innerWidth<900?'m':'d';
  function carica(){
  if(BEANIE){
    Promise.all([loadImage(FD.base+'atlas-'+variant+'.webp'),loadImage(FD.base+'normal-'+variant+'.webp')])
      .then(function(r){return buildBeanie(r[0],r[1]);})
      ['catch'](function(){fallback();ready=true;});
  }else{
    Promise.all([loadImage(FD.base+'h.png'),loadImage(FD.base+'front-'+variant+'.webp'),loadImage(FD.base+'back-'+variant+'.webp')])
      .then(function(r){return build(r[0],r[1],r[2]);})
      ['catch'](function(){fallback();ready=true;});
  }
  }

  /* l'inquadratura: il capo in 3D sta esattamente dove sta quello della foto, grande uguale */
  function frame(){
    var b=FD.box,x0=g.x+b[0]*g.w,x1=g.x+b[2]*g.w,y0=g.y+b[1]*g.h,y1=g.y+b[3]*g.h;
    var k=BEANIE?Math.min((x1-x0)/WU,(y1-y0)/HU):((x1-x0)/WU+(y1-y0)/HU)/2;
    var c=FD.cal||[1,0,0];      // lo scarto misurato tra il modello visto davanti e la foto
    k*=c[0];
    var D=HU*2.5;               // sempre la stessa distanza: cambia l'obiettivo, così il capo ha le stesse forme su ogni schermo
    camera.fov=2*Math.atan(vh/(2*k*D))*180/Math.PI;
    ox=(x0+x1)/2+AX*k+c[1]*g.w;oy=(y0+y1)/2+c[2]*g.h;fp=y0+(y1-y0)*(BEANIE?.5:.2);
    camera.aspect=vw/vh;
    camera.position.set(0,D*Math.sin(ELEV),D*Math.cos(ELEV));
    camera.lookAt(0,0,0);
  }
  /* si avvicina ingrandendo la proiezione: resta fermo il punto sotto il collo */
  function vicino(z){
    camera.zoom=z;
    camera.setViewOffset(vw,vh,vw/2-ox,vh/2-(fp+(oy-fp)*z),vw,vh);
    camera.updateProjectionMatrix();
  }
  function size(){
    if(V.on||!g||!gl)return;
    var k=[g.vw,g.L,g.x,g.y,g.w].join('x');
    if(k===lastSize)return;
    lastSize=k;vw=g.vw;vh=g.L;
    renderer.setPixelRatio(clamp(w.devicePixelRatio||1,1.5,2));
    renderer.setSize(vw,vh,false);
    frame();lastA=null;
  }
  function pronto(){
    ready=true;lastA=null;size();
    film.classList.add('is-3d');
    if(curP>=0)passo(curP,curE);               // disegna già adesso, anche se non si vede: al primo scorrimento è pronto
    if(spin)spin.classList.add('on');
  }

  /* ── chi si vede: la foto vera finché la pagina è in cima, il modello da quando si comincia a scorrere ──
     Lo scambio dura un quinto di secondo e non resta mai a metà: il modello entra sopra la foto, e solo dopo
     la foto se ne va, così non c'è un buio in mezzo. mano: qualcuno lo sta girando col dito. */
  var c3=0,vuole3=0,c3Id=0,mano=false,posa3=0,lastO='',lastF='';
  function chi(){
    if(failed||!ready||V.on)return;
    var v=mano||curP>(vuole3?.012:.02)?1:0;
    if(v!==vuole3){
      vuole3=v;cancelAnimationFrame(c3Id);
      var da=c3,t0=performance.now(),ms=v?(mano?130:220):320;if(INDOSSO)ms*=1.4;
      (function step(){
        var k=clamp((performance.now()-t0)/ms,0,1);
        c3=k<1?da+(v-da)*k:v;mostra();
        if(k<1)c3Id=requestAnimationFrame(step);
      })();
    }
    mostra();
  }
  function mostra(){
    var c=seg(c3,0,BEANIE?.75:.6),f=1-seg(c3,BEANIE?.35:.55,1);
    c*=1-(BEANIE?seg(posa3,.79,.89):seg(posa3,.9,.995));      // la foto della scheda è arrivata dietro: il 3D le lascia il posto
    c=c.toFixed(3);f=f.toFixed(3);
    if(c!==lastO){lastO=c;cv.style.opacity=c;}
    if(f!==lastF){lastF=f;fa.style.opacity=f;}
  }
  function conMano(on){mano=on;chi();}

  /* ── chiamata dalla pagina a ogni passo: prima il film con le foto (serve per arrivare), poi il 3D ── */
  var curP=-1,curE=0;
  function passo(s,posa){
    curP=s;curE=posa;
    foto.passo(s,posa);
    if(failed||!ready||V.on||!g)return;
    // il giro dato col dito resta finché non scorri via, poi torna dolcemente alla storia
    if(pAtRelease!=null&&!drag&&Math.abs(s-pAtRelease)>.12){pAtRelease=null;easeHome();}
    var e=sine(clamp(posa/.82,0,1)),m=g.meta,tr='none';
    if(m&&e>0){
      var k=1+(m.w/g.w-1)*e,px=g.x+(m.x-g.x)*e,py=g.y+(m.y-g.y)*e;
      tr='translate3d('+(px-g.x*k).toFixed(2)+'px,'+(py-g.y*k).toFixed(2)+'px,0) scale('+k.toFixed(5)+')';
    }
    if(tr!==lastT){lastT=tr;cv.style.transform=tr;}
    posa3=posa;chi();
    renderFilm();
  }
  var lastT='none';
  w.blFilm={
    misura:function(m){g=m;foto.misura(m);size();},
    pronto:foto.pronto,
    passo:passo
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
    var A=filmAngle(),z=1+(lungo(VICINO,curP<0?0:curP)-1)*(g&&g.desk?clamp((g.vw/g.vh-1)/.75,0,1):.75),k;
    if(INDOSSO)z*=Math.max(lungo(INDOSSO,curP<0?0:curP),1+(INDOSSO[2][1]-1)*pieno);
    k=A.toFixed(3)+'|'+z.toFixed(4);
    if(k!==lastA){lastA=k;group.rotation.y=A*Math.PI/180;vicino(z);renderer.render(scene,camera);}
  }
  /* girato col dito mentre la pagina è in cima, il berretto prende subito la sua misura piena, e la lascia tornando alla foto */
  var pieno=0,pienoId=0;
  function riempi(on,ms){
    if(!INDOSSO)return;
    cancelAnimationFrame(pienoId);
    var da=pieno,t0=performance.now();
    (function step(){
      var k=clamp((performance.now()-t0)/ms,0,1);
      pieno=da+(on-da)*sine(k);renderFilm();
      if(k<1)pienoId=requestAnimationFrame(step);
    })();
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
    riempi(0,680);
    if(Math.abs(from-to)<.5&&!pieno){yawU=0;conMano(false);return;}
    (function step(now){
      var k=clamp((now-t0)/700,0,1);
      yawU=from+(to-from)*outCubic(k);renderFilm();
      if(k<1)homeId=requestAnimationFrame(step);else{yawU=0;lastA=null;conMano(false);}
    })(t0);
  }
  function gesti(){
    cv.addEventListener('pointerdown',function(e){
      if(!ready||failed||V.on||!e.isPrimary||e.button>0||curE>0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false};
      cancelAnimationFrame(inertiaId);cancelAnimationFrame(homeId);velU=0;
    });
    cv.addEventListener('pointermove',function(e){
      if(!drag||e.pointerId!==drag.id)return;
      var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved){
        if(Math.abs(dx)<6&&Math.abs(dy)<6)return;
        if(Math.abs(dy)>Math.abs(dx)){drag=null;return;}  // è uno scroll: lo lascio alla pagina
        drag.moved=true;cv.classList.add('is-drag');conMano(true);riempi(1,420);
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
    spin=$('.t3-spin',film);
    if(!spin)return;
    spin.addEventListener('click',function(){openViewer(spin);});
    var tools=d.querySelector('.bx-tools');
    if(tools){
      var b3=crea('button',{type:'button','class':'bx-3d'},disegno('M20 12a8 8 0 1 1-2.4-5.7','M20 4v4h-4'));
      parole(function(){b3.setAttribute('aria-label',t('pz_gira_aria','Gira il capo in 3D'));});
      tools.insertBefore(b3,$('#bxZoom'));
      b3.addEventListener('click',function(){openViewer(b3);});
    }
  }

  /* le parole del visore, nella lingua scelta; niente HTML scritto come testo */
  function t(k,it){return w.Sito?w.Sito.t(k,it):it;}
  function parole(fn){if(w.Sito)w.Sito.quando(fn);else fn();}
  function crea(tag,attr,figli){
    var e=d.createElement(tag);
    Object.keys(attr||{}).forEach(function(k){e.setAttribute(k,attr[k]);});
    [].concat(figli||[]).forEach(function(x){e.appendChild(x.nodeType?x:d.createTextNode(x));});
    return e;
  }
  function disegno(){
    var NS='http://www.w3.org/2000/svg',s=d.createElementNS(NS,'svg'),a={viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.3','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'};
    Object.keys(a).forEach(function(k){s.setAttribute(k,a[k]);});
    [].forEach.call(arguments,function(x){var p=d.createElementNS(NS,'path');p.setAttribute('d',x);s.appendChild(p);});
    return s;
  }
  function buildViewer(){
    var dito=w.matchMedia('(hover: none)').matches;
    var chiudi=crea('button',{'class':'t3-v-x',type:'button'}),aiuto=crea('p',{'class':'t3-v-hint'}),centra=crea('button',{type:'button','data-v':'home'}),
        meno=crea('button',{type:'button','data-v':'out'},'\u2212'),piu=crea('button',{type:'button','data-v':'in'},'+');
    var el=crea('div',{'class':'t3-v',role:'dialog','aria-modal':'true',tabindex:'-1','data-lenis-prevent':''},[   // tabindex: toccando il capo il fuoco resta qui, e Esc e le frecce funzionano ancora
      crea('div',{'class':'t3-v-stage'}),
      crea('div',{'class':'t3-v-top'},[crea('span',{'class':'t3-v-t'},d.body.getAttribute('data-pname')||''),chiudi]),
      aiuto,crea('div',{'class':'t3-v-bar'},[meno,centra,piu])]);
    el.hidden=true;
    parole(function(){
      el.setAttribute('aria-label',t('giro_nome','Il capo in 3D'));
      chiudi.textContent=t('common_close','Chiudi');centra.textContent=t('giro_centra','Ricentra');
      meno.setAttribute('aria-label',t('giro_meno','Rimpicciolisci'));piu.setAttribute('aria-label',t('giro_piu','Ingrandisci'));
      aiuto.textContent=dito?t('giro_aiuto_dito','Trascina per girarlo · due dita per ingrandire · doppio tocco per ricentrare'):t('giro_aiuto_mouse','Trascina per girarlo · rotella per ingrandire · doppio clic per ricentrare');
    });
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
        e.preventDefault();f[i<0?(e.shiftKey?f.length-1:0):(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();
      }
    });
    w.addEventListener('resize',function(){if(V.on){vResize();vRender();}});
  }
  function hint(show){var h=V.el&&V.el.querySelector('.t3-v-hint');if(h)h.classList.toggle('off',!show);}
  function vResize(){
    var W=V.el.clientWidth,H=V.el.clientHeight;
    renderer.setPixelRatio(clamp(w.devicePixelRatio||1,1.5,2));
    renderer.setSize(W,H,false);
    camera.fov=26;camera.aspect=W/H;camera.zoom=1;camera.clearViewOffset();camera.updateProjectionMatrix();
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
    // il capo torna nel film girato come l'hai lasciato; scorrendo torna alla sua storia, in cima torna la foto
    if(curE>.9){yawU=0;pAtRelease=null;mano=false;pieno=0;}      // aperto dalla scheda: il film è già arrivato, resta diritto
    else{yawU=V.yaw-angleAt(curP<0?0:curP);pAtRelease=curP;mano=true;pieno=INDOSSO?1:0;}
    c3=vuole3=1;cancelAnimationFrame(c3Id);
    lastSize='';size();lastA=null;if(curP>=0)passo(curP,curE);else chi();
    if(curP<.1){pAtRelease=null;easeHome();}
    setTimeout(function(){if(!V.on)V.el.hidden=true;},360);
    if(V.opener){try{V.opener.focus({preventScroll:true});}catch(err){}}
  }

})();
