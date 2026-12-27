/* Bluèlle — il percorso dei capi. Il secondo video si ferma; scorrendo, la linea Tiffany attraversa lo schermo e scopre
   un capo, poi il successivo, nello stesso punto e alla stessa misura della sua pagina.
   Il tempo si conta in schermi (s). Mentre si scorre si scrive solo transform, e solo quando cambia: le misure le chiede
   moto.js quando servono. Senza questo script, senza moto.js o con meno movimento i capi stanno in fila (home.css). */
(function(){
  'use strict';
  var d=document,w=window,M=w.Moto,vt=d.getElementById('vetrina');
  if(!vt||!M||M.calmo||!d.documentElement.classList.contains('film'))return;
  var st=vt.querySelector('.vz-st'),P=[].slice.call(vt.querySelectorAll('.vz-p')).map(function(p){
    return {el:p,dentro:p.querySelector('.vz-in'),foto:p.querySelector('img'),capo:p.querySelector('.capo'),nome:p.querySelector('.t1'),modo:0,scritto:''};
  }),n=P.length;
  if(!st||!n)return;
  var INIZIO=.28,DURA=.62,SCORTA=.5;                  // quando parte la linea, quanto ci mette, quanto prima il capo è già pronto
  var LONTANO=0,PRONTO=1,PASSA=2,ARRIVATO=3;
  var su=0,alto=0,ricordo=0,gira=false,prese=false,coperta=false;
  var onda=function(t){return (1-Math.cos(Math.PI*t))/2;};

  /* un capo: lontano non pesa niente; pronto è già disegnato, appena fuori a sinistra; poi passa, scoperto dalla linea.
     Il riquadro va da sinistra a destra e quello che c'è dentro va al contrario: il capo resta fermo e il bordo lo scopre */
  function metti(o,modo,q){
    var resta=modo===PASSA?((1-q)*100).toFixed(3):'',k=modo+resta,cambia=modo!==o.modo;
    if(k===o.scritto)return false;
    o.scritto=k;
    if(cambia){
      o.modo=modo;
      o.el.classList.toggle('is-viva',modo>LONTANO);
      o.el.classList.toggle('is-on',modo>PRONTO);
      o.el.classList.toggle('is-passa',modo===PASSA);
    }
    o.el.style.transform=modo===PASSA?'translate3d(-'+resta+'%,0,0)':modo===PRONTO?'translate3d(-100%,0,0)':'none';
    o.dentro.style.transform=modo===PASSA?'translate3d('+resta+'%,0,0)':'none';
    return cambia;
  }
  function disegna(y){
    var s=(y-su)/alto,nuovo=false;
    if(!gira)ricordo=s;
    if(s>-.95)prendi();                               // in cima alla pagina s vale -1,1
    P.forEach(function(o,i){
      var da=s-INIZIO-i,poi=da-1,ultimo=i===n-1;      // da quanto la linea è partita per questo capo e per il successivo
      if(da<=0)nuovo=metti(o,da>-SCORTA?PRONTO:LONTANO)||nuovo;
      else if(ultimo?s>n+1.35+SCORTA:poi>=DURA)nuovo=metti(o,!ultimo&&poi<DURA+SCORTA?PRONTO:LONTANO)||nuovo;
      else if(da<DURA)nuovo=metti(o,PASSA,onda(da/DURA))||nuovo;
      else nuovo=metti(o,ARRIVATO)||nuovo;
    });
    if((s>INIZIO)!==coperta){coperta=!coperta;vt.classList.toggle('is-coperta',coperta);}
    return nuovo;                                      // un fotogramma in più: moto.js guarda se il video dietro è tutto coperto
  }
  /* nelle altre lingue un nome può prendere una riga in più o in meno: il capo si regola come nella sua scheda */
  function righe(){
    P.forEach(function(o){M.stringi(o.nome,o.capo);});
    P.map(function(o){
      return [M.righe(o.nome.parentNode),w.getComputedStyle(o.capo).getPropertyValue('--l').trim()];
    }).forEach(function(r,i){if(r[0]>0&&String(r[0])!==r[1]&&Math.max(r[0],+r[1])>2)P[i].capo.style.setProperty('--l',r[0]);});
  }
  /* finestra ridimensionata o telefono girato: si resta sullo stesso capo */
  function misura(){
    righe();
    var y=w.scrollY||0,prima=alto;
    su=vt.getBoundingClientRect().top+y;alto=st.offsetHeight||w.innerHeight;
    gira=false;
    if(!prima||Math.abs(alto-prima)<2||ricordo<=0||ricordo>=n+.35)return;
    y=Math.round(su+ricordo*alto);
    if(M.lenis){M.lenis.resize();M.lenis.scrollTo(y,{immediate:true,force:true});}
    else w.scrollTo(0,y);
  }
  w.addEventListener('resize',function(){gira=true;},{passive:true});

  /* le foto si prendono dopo il primo video, oppure appena ci si avvicina */
  function prendi(){
    if(prese)return;prese=true;
    P.forEach(function(o){if(o.foto)o.foto.loading='eager';});
  }
  if(!(navigator.connection&&navigator.connection.saveData)){
    if(d.readyState==='complete')prendi();else w.addEventListener('load',prendi);
  }

  /* con la tastiera: il capo (o le parole del video) su cui si arriva si deve vedere */
  vt.addEventListener('focusin',function(e){
    var a=e.target,vede=true,i=-1;
    try{vede=a.matches(':focus-visible');}catch(err){}
    if(!vede)return;
    P.forEach(function(o,k){if(o.el===a)i=k;});
    w.requestAnimationFrame(function(){
      var s=((w.scrollY||0)-su)/alto;
      if(i<0){if(s>INIZIO)M.vai(su);}
      else if(s<i+INIZIO+DURA||s>i+1+INIZIO)M.vai(su+(i+1.05)*alto);
    });
  });

  vt.classList.add('viva');
  M.misura(misura);
  disegna(w.scrollY||0);                               // subito: tornando indietro il capo c'è già al primo disegno
  M.passo(disegna);
})();
