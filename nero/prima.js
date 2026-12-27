/* Bluèlle — prima del primo disegno (in testa, senza defer). Chi ha scelto un'altra lingua o un'altra valuta non deve
   veder lampeggiare l'italiano e gli euro: i testi aspettano sito.js, al massimo 1,2 secondi (html.attesa in base.css). */
(function(d){
  'use strict';
  var r=d.documentElement,c=r.classList,io=d.currentScript,ver=io&&io.getAttribute('data-lingue'),l,v,p;
  try{
    l=localStorage.getItem('bl_lang');v=localStorage.getItem('bl_curr');
    if(sessionStorage.getItem('bl_intro')==='1')c.add('visto');      // la home non rifà la sua entrata
    localStorage.removeItem('bluelle_customer');                    // i dati del vecchio modulo d'acquisto
  }catch(e){}
  if(/^(en|fr|es|de|pt|nl|pl|ro|sv|no|da|el|tr|ar|zh|ja|ko|ru)$/.test(l)){
    r.lang=l;if(l==='ar')r.dir='rtl';c.add('attesa');
    if(ver){                                                        // il suo file si comincia a prendere subito, sito.js lo trova già arrivato
      p=d.createElement('link');p.rel='preload';p.setAttribute('as','fetch');p.crossOrigin='anonymous';
      p.href=io.src.replace(/[^\/]*$/,'')+'lingue/'+l+'.json?v='+ver;d.head.appendChild(p);
    }
  }
  if(/^[A-Z]{3}$/.test(v)&&v!=='EUR')c.add('attesa-eur');
  if(/[?&](marca|taglia|disponibili|ordine)=/.test(location.search))c.add('attesa-filtri');      // in collezione: prima i filtri, poi l'elenco
  setTimeout(function(){
    if(c.contains('attesa')){r.lang='it';r.removeAttribute('dir');}   // si vede l'italiano
    c.remove('attesa','attesa-eur','attesa-filtri');
  },1200);
})(document);
