/* Bluèlle — il filo tra le pagine. Sta in testa, subito dopo i fogli di stile, perché deve esserci al primo disegno.
   Passando da una pagina all'altra la linea Tiffany attraversa lo schermo e lascia la pagina nuova;
   se si è toccato un capo, quel capo resta e va al suo posto (data-capo = numero del pezzo).
   Dove il browser non lo sa fare la pagina cambia e basta, nero su nero. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement;
  var calmo=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(!calmo)root.classList.add('film');
  /* si arriva da un'altra pagina del sito: è la linea a scoprire la pagina, il nome non rifà la sua entrata */
  var venuto=w.navigation&&w.navigation.activation;
  if(!calmo&&'onpagereveal' in w&&venuto&&venuto.from&&venuto.navigationType!=='reload')root.classList.add('passaggio');
  var numero=function(u){var m=/pezzo-(\d+)\.html/.exec(u||'');return m?m[1]:'';};
  var toccato=null;
  d.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href*="pezzo-"]');
    toccato=a?a.querySelector('[data-capo]'):null;
  },true);
  /* la foto grande si comincia a prendere appena il dito (o il mouse) è sul capo */
  var prese={};
  function prendi(e){
    var a=e.target.closest&&e.target.closest('a[href*="pezzo-"]'),n=a&&numero(a.getAttribute('href'));
    if(!n||prese[n]||n==='102')return;prese[n]=1;
    var i=new Image();i.src='media/p/'+n+'/a.webp';
  }
  d.addEventListener('pointerover',prendi,{passive:true});
  d.addEventListener('pointerdown',prendi,{passive:true});

  /* quale capo si vede adesso, con quel numero */
  function cerca(n){
    if(!n)return null;
    var L=[].slice.call(d.querySelectorAll('[data-capo="'+n+'"]')).filter(function(el){
      var r=el.getBoundingClientRect(),c=getComputedStyle(el);
      return r.width>1&&r.bottom>0&&r.top<w.innerHeight&&r.right>0&&r.left<w.innerWidth&&c.visibility!=='hidden';
    });
    if(toccato&&L.indexOf(toccato)>-1)return toccato;
    return L.sort(function(a,b){return b.getBoundingClientRect().width-a.getBoundingClientRect().width;})[0]||null;
  }
  var url=function(x){return x&&x.url||'';};
  /* un passaggio interrotto (si tocca altro, si torna indietro in fretta) non è un errore: la pagina cambia e basta */
  function zitto(t){['ready','finished','updateCallbackDone'].forEach(function(k){if(t[k]&&t[k]['catch'])t[k]['catch'](function(){});});}
  w.addEventListener('pageswap',function(e){
    if(!e.viewTransition)return;
    zitto(e.viewTransition);
    var a=e.activation||{},el=cerca(numero(url(a.entry))||numero(location.href));
    if(el)el.style.viewTransitionName='capo';
  });
  w.addEventListener('pagereveal',function(e){
    var t=e.viewTransition;if(!t)return;
    zitto(t);
    var a=w.navigation&&w.navigation.activation||{},el=cerca(numero(location.href)||numero(url(a.from)));
    root.classList.add('cambio');
    if(el)el.style.viewTransitionName='capo';
    var fine=function(){root.classList.remove('cambio');if(el)el.style.viewTransitionName='';};
    t.finished.then(fine,fine);
  });
  /* tornando indietro la pagina può tornare com'era: il nome del capo va tolto */
  w.addEventListener('pageshow',function(e){
    if(!e.persisted)return;
    [].forEach.call(d.querySelectorAll('[data-capo]'),function(el){if(!root.classList.contains('cambio'))el.style.viewTransitionName='';});
  });
})();
