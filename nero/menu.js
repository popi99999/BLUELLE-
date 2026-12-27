/* Bluèlle — il menu: si apre dalla testata; si chiude con «Chiudi», toccando la pagina dietro, con Esc, con il tasto
   indietro del telefono o scegliendo una voce. Valuta e lingua, in fondo al foglio, sono di sito.js. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,menu=d.getElementById('menu');
  if(!menu)return;
  var aperto=false,daDove=null,poi=0,indietro=null;
  var calmo=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  [].forEach.call(menu.querySelectorAll('.mn-list a'),function(a,i){a.style.setProperty('--i',i);});

  function apri(e){
    if(aperto)return;
    aperto=true;daDove=e&&e.currentTarget||d.activeElement;
    w.clearTimeout(poi);
    menu.hidden=false;void menu.offsetWidth;                  // il foglio parte da fuori, poi entra
    menu.classList.add('is-open');root.classList.add('mn-lock');
    if(w.blLenis)w.blLenis.stop();
    menu.focus({preventScroll:true});
    try{if(w.CloseWatcher){indietro=new w.CloseWatcher();indietro.onclose=function(){indietro=null;chiudi();};}}catch(err){}
  }
  /* subito: senza animazione, quando si cambia pagina o si torna indietro */
  function chiudi(subito){
    if(!aperto)return;
    aperto=false;
    menu.classList.remove('is-open');root.classList.remove('mn-lock');
    if(w.blLenis)w.blLenis.start();
    w.clearTimeout(poi);
    if(subito===true||calmo)menu.hidden=true;
    else poi=w.setTimeout(function(){menu.hidden=true;},600);
    if(indietro){var i=indietro;indietro=null;i.destroy();}
    if(subito!==true&&daDove&&daDove.focus)daDove.focus({preventScroll:true});
  }
  [].forEach.call(d.querySelectorAll('[data-menu-open]'),function(b){b.addEventListener('click',apri);});
  [].forEach.call(menu.querySelectorAll('[data-menu-close]'),function(b){b.addEventListener('click',function(){chiudi();});});

  /* la voce della pagina in cui si è già: si chiude e si torna in cima, senza ricaricare */
  menu.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('.mn-list a');
    if(!a||a.getAttribute('aria-current')!=='page'||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();chiudi();
    if(w.Moto&&w.Moto.vai)w.Moto.vai(0);else w.scrollTo(0,0);
  });

  /* con la tastiera si resta dentro il foglio */
  d.addEventListener('keydown',function(e){
    if(!aperto||e.defaultPrevented)return;                    // Esc con l'elenco delle lingue aperto: l'ha già usato sito.js
    if(e.key==='Escape'){e.preventDefault();chiudi();return;}
    if(e.key!=='Tab')return;
    var f=[].filter.call(menu.querySelectorAll('a[href],button,input'),function(x){return x.offsetParent!==null&&x.tabIndex>=0;}),ora=d.activeElement;
    if(!f.length)return;
    if(!menu.contains(ora)||ora===menu){e.preventDefault();f[e.shiftKey?f.length-1:0].focus();}
    else if(e.shiftKey&&ora===f[0]){e.preventDefault();f[f.length-1].focus();}
    else if(!e.shiftKey&&ora===f[f.length-1]){e.preventDefault();f[0].focus();}
  },true);
  w.addEventListener('pagehide',function(){chiudi(true);});   // tornando indietro la pagina è com'era, con il menu chiuso
})();
