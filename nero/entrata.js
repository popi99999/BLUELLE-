/* Bluèlle — l'entrata della home, una volta per visita. Sta subito dopo #intro, senza defer: parte al primo disegno
   e non aspetta gli altri script. Il logo compare appena il suo carattere è pronto (al massimo 0,45 s), il velo si
   alza quando il primo video si muove davvero (al massimo 2,4 s), poi il logo se ne va. Qualunque gesto la salta. */
(function(d,w){
  'use strict';
  var root=d.documentElement,intro=d.getElementById('intro'),video=false,visto=false;
  /* un video si vede solo quando si muove: prima resta la sua foto, poi una dissolvenza */
  function vivo(e){
    var v=e.target,m=v.parentNode;
    if(v.tagName!=='VIDEO'||!(v.currentTime>0||e.type==='playing')||!m.classList.contains('rx-panel-media'))return;
    m.classList.add('is-live');
    if(!video){video=true;alza();}
  }
  d.addEventListener('playing',vivo,true);
  d.addEventListener('timeupdate',vivo,true);
  if(!intro)return;
  try{visto=sessionStorage.getItem('bl_intro')==='1';}catch(e){}
  if(visto){intro.style.display='none';return;}

  var txt=intro.querySelector('.itext'),dal=0,alzato=false,fine=false,chiesto=false;
  var GESTI=['wheel','touchstart','keydown','click'];
  root.classList.add('intro-on');
  root.style.overflow='hidden';
  setTimeout(function(){if(!fine)root.style.overflow='';},700);          // la pagina sta ferma solo per il primo istante
  function via(){
    if(fine)return;fine=true;
    try{sessionStorage.setItem('bl_intro','1');}catch(e){}
    root.style.overflow='';root.classList.remove('intro-on');
    if(txt)txt.classList.add('out');
    intro.style.opacity='0';intro.style.pointerEvents='none';
    setTimeout(function(){intro.style.display='none';},600);
    GESTI.forEach(function(g){w.removeEventListener(g,via);});
  }
  function velo(){
    if(alzato||fine)return;alzato=true;
    intro.classList.add('veil-off');
    setTimeout(via,1150);
  }
  function alza(){                                                         // il logo resta almeno 0,9 s; il video ha 0,4 s per comparire sotto il velo
    if(fine===false&&dal&&!alzato)setTimeout(velo,Math.max(400,900-(Date.now()-dal)));
  }
  function mostra(){
    if(chiesto)return;chiesto=true;
    requestAnimationFrame(function(){
      if(txt)txt.classList.add('visible');
      dal=Date.now();
      if(video)alza();
      setTimeout(velo,2400);
    });
  }
  try{d.fonts.load('500 1em "Open Sans"').then(mostra,mostra);}catch(e){}
  setTimeout(mostra,450);
  GESTI.forEach(function(g){w.addEventListener(g,via,{passive:true,once:true});});
})(document,window);
