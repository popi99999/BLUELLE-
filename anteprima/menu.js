/* Bluèlle — il menu: si apre su tutto lo schermo, si chiude con la X, con Esc o scegliendo una voce. */
(function(){
  'use strict';
  var d=document,root=d.documentElement,menu=d.getElementById('menu');
  if(!menu)return;
  var opener=null,hideT=0;
  // la voce della pagina in cui sei
  // nell'anteprima ogni pagina è la collezione o un suo pezzo
  [].forEach.call(menu.querySelectorAll('.mn-list a'),function(a,i){
    a.style.setProperty('--i',i);
    if(a.hasAttribute('data-here'))a.setAttribute('aria-current','page');
  });
  function open(e){
    opener=e&&e.currentTarget||d.activeElement;
    clearTimeout(hideT);
    menu.hidden=false;void menu.offsetWidth;
    menu.classList.add('is-open');root.classList.add('mn-lock');
    if(window.blLenis&&window.blLenis.stop)window.blLenis.stop();
    menu.focus({preventScroll:true});
  }
  function close(){
    menu.classList.remove('is-open');root.classList.remove('mn-lock');
    if(window.blLenis&&window.blLenis.start)window.blLenis.start();
    hideT=setTimeout(function(){menu.hidden=true;},460);
    if(opener&&opener.focus)opener.focus({preventScroll:true});
  }
  [].forEach.call(d.querySelectorAll('[data-menu-open]'),function(b){b.addEventListener('click',open);});
  [].forEach.call(menu.querySelectorAll('[data-menu-close]'),function(b){b.addEventListener('click',close);});
  d.addEventListener('keydown',function(e){
    if(menu.hidden)return;
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key==='Tab'){
      var f=[].filter.call(menu.querySelectorAll('a[href],button'),function(x){return x.offsetParent!==null;});
      if(!f.length)return;
      if(e.shiftKey&&d.activeElement===f[0]){e.preventDefault();f[f.length-1].focus();}
      else if(!e.shiftKey&&d.activeElement===f[f.length-1]){e.preventDefault();f[0].focus();}
    }
  });
})();
