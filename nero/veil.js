/* Bluèlle — il passaggio tra le pagine, come nel resto del sito: cliccando un link interno sale
   un velo crema, e la pagina che arriva lo fa scendere via (html.ptv-pre). */
(function(){
  'use strict';
  var d=document,w=window;
  if(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var v=d.createElement('div');v.className='nv-veil';v.setAttribute('aria-hidden','true');
  d.body.appendChild(v);
  d.addEventListener('click',function(e){
    if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    var a=e.target.closest&&e.target.closest('a[href]');
    if(!a||a.target==='_blank'||a.hasAttribute('download'))return;
    var href=a.getAttribute('href')||'';
    if(!/\.html(\?|#|$)/.test(href)||/^[a-z][a-z0-9+.-]*:/i.test(href))return;
    var url;try{url=new URL(href,location.href);}catch(err){return;}
    if(url.origin!==location.origin||url.pathname===location.pathname)return;
    e.preventDefault();
    try{sessionStorage.setItem('bl_nav','1');}catch(err){}
    v.classList.add('in');
    setTimeout(function(){location.href=url.href;},520);
  });
  /* tornando indietro la pagina può tornare dalla cache così com'era: il velo va tolto */
  w.addEventListener('pageshow',function(e){if(e.persisted)v.classList.remove('in');});
})();
