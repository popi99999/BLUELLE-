/* Bluèlle — «Vendi con noi»: la strada presa nel confronto è già scelta anche nel modulo, e la scheda della strada
   scelta ha la prima riga accesa. Controlli, foto e invio sono di modulo.js, che legge anche #vendi e #affida.
   Senza questo script la pagina funziona lo stesso: si sceglie dentro il modulo. */
(function(){
  'use strict';
  var d=document,modulo=d.querySelector('form[data-modulo="vendi"]');
  if(!modulo)return;
  var strade=[].slice.call(d.querySelectorAll('.ve-strada')),voci=[].slice.call(modulo.querySelectorAll('input[data-strada]'));
  function segna(){
    var quale='';
    voci.forEach(function(v){if(v.checked)quale=v.getAttribute('data-strada');});
    strade.forEach(function(s){s.classList.toggle('is-scelta',s.id===quale);});
  }
  d.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[data-scegli]');
    if(!a)return;
    voci.forEach(function(v){
      if(v.checked||v.getAttribute('data-strada')!==a.getAttribute('data-scegli'))return;
      v.checked=true;v.dispatchEvent(new Event('change',{bubbles:true}));
    });
  });
  modulo.addEventListener('change',segna);
  modulo.addEventListener('modulo:strada',segna);
  window.addEventListener('pageshow',segna);      // anche tornando indietro, con la scelta che c'era
  segna();
})();
