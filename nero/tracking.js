/* Bluèlle — segui l'ordine. Qui non c'è nessun elenco di ordini: chi ha il codice di spedizione lo scrive, si controlla
   che sia scritto bene e si apre 17TRACK, che segue i pacchi di tutti i corrieri. Il codice non si salva, non finisce
   nell'indirizzo della nostra pagina e da qui non parte nessuna richiesta: lo riceve solo 17TRACK, quando si apre. */
(function(){
  'use strict';
  var d=document,modulo=d.getElementById('tracking'),Sito=window.Sito;
  if(!modulo||!Sito)return;
  var campo=d.getElementById('t-codice'),esito=d.getElementById('t-esito');

  var T={
    vuoto:['track_err_vuoto','Scrivi il codice di spedizione.'],
    indirizzo:['track_err_indirizzo','Questo è un indirizzo web: aprilo nel browser, oppure copia qui solo il codice.'],
    ordine:['track_err_ordine','Questo è un numero d’ordine. Serve il codice di spedizione: lo ricevi per email quando il pacco parte.'],
    segni:['track_err_segni','In un codice di spedizione ci sono solo lettere, numeri e trattini.'],
    cifre:['track_err_cifre','Un codice di spedizione ha sempre dei numeri: copialo intero dall’email.'],
    corto:['track_err_corto','È troppo corto per un codice di spedizione: copialo intero dall’email.'],
    lungo:['track_err_lungo','È troppo lungo per un codice di spedizione: copia solo il codice, senza altre parole.'],
    cifra:['track_err_cifra','Una cifra non torna: ricontrolla il codice. Se nell’email è scritto proprio così, premi di nuovo.'],
    aperto:['track_aperto','17TRACK si è aperto in un’altra scheda con il codice {codice}.'],
    apri:['track_apri','Non lo vedi? Aprilo da qui']
  };

  /* le pagine di 17TRACK nelle nostre lingue: il cinese ha un'altra sigla, l'arabo non c'è */
  var ALTRE={zh:'zh-cn',ar:'en'};
  function indirizzo(c){return 'https://t.17track.net/'+(ALTRE[Sito.lingua]||Sito.lingua)+'#nums='+encodeURIComponent(c);}

  /* quello che scrive il cliente entra come testo, dentro un <bdi>: in arabo non si mescola alle parole */
  function frase(dove,voce,codice){
    var p=Sito.t(voce[0],voce[1]).split('{codice}');
    dove.textContent=p[0];
    if(p.length>1){dove.appendChild(Sito.crea('bdi',null,codice));dove.appendChild(d.createTextNode(p[1]));}
    return dove;
  }

  /* da un'email si copiano anche spazi, segni invisibili, trattini diversi, cifre arabe */
  function pulisci(v){
    v=v.normalize('NFKC')
      .replace(/[\u0660-\u0669\u06f0-\u06f9]/g,function(c){return c.charCodeAt(0)&15;})
      .replace(/[\u2010-\u2015\u2212]/g,'-')
      .replace(/[\s\u0000-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g,'').toUpperCase();
    if(/:\/\/|^WWW\./.test(v))return v;
    return v.replace(/^.*[:=]/,'').replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g,'');         // «Codice: AB123…» e «(AB123…).» valgono AB123…
  }
  /* UPS e le poste mettono nel codice una cifra di controllo: se non torna c'è un errore di battitura */
  function cifraGiusta(c){
    var s=0,i,n;
    if(/^1Z[A-Z0-9]{15}\d$/.test(c)){
      for(i=2;i<17;i++){n=c.charCodeAt(i);n=n<58?n-48:(n-63)%10;s+=i%2?n*2:n;}
      return (10-s%10)%10===+c.charAt(17);
    }
    if(/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(c)){
      [8,6,4,2,3,5,9,7].forEach(function(p,j){s+=p*c.charAt(j+2);});
      s=11-s%11;
      return (s===10?0:s===11?5:s)===+c.charAt(10);
    }
    return true;
  }
  function sbaglio(c){
    if(!c)return 'vuoto';
    if(/:\/\/|^WWW\./.test(c))return 'indirizzo';
    if(/^BLU-?\d+$/.test(c))return 'ordine';
    if(!/^[A-Z0-9-]+$/.test(c))return 'segni';
    if(!/\d/.test(c))return 'cifre';
    if(c.length<6)return 'corto';
    if(c.length>40)return 'lungo';
    return cifraGiusta(c)?'':'cifra';
  }

  /* l'errore sta sotto il campo, e il campo lo dice anche a chi non vede (se è già lì, l'errore si annuncia da solo) */
  var errore=null,quale='',avvisato='',aperto='';
  function segna(q){
    quale=q;
    if(!q){
      if(errore){errore.remove();errore=null;}
      campo.removeAttribute('aria-invalid');campo.removeAttribute('aria-describedby');
      return;
    }
    if(!errore){errore=Sito.crea('p',{'class':'errore',id:'t-errore',role:d.activeElement===campo?'alert':null});campo.parentNode.appendChild(errore);}
    frase(errore,T[q]);
    campo.setAttribute('aria-invalid','true');campo.setAttribute('aria-describedby','t-errore');
  }
  /* sotto il pulsante: che cosa è successo, e una strada di riserva se la scheda non si è aperta */
  function racconta(c){
    aperto=c;esito.textContent='';
    if(!c)return null;
    var a=frase(Sito.crea('a',{'class':'vai',href:indirizzo(c),target:'_blank',rel:'noopener noreferrer'}),T.apri);
    esito.appendChild(frase(Sito.crea('p',{'class':'nota'}),T.aperto,c));
    esito.appendChild(Sito.crea('div',{'class':'modulo-aiuti'},a));
    return a;
  }

  modulo.addEventListener('submit',function(e){
    e.preventDefault();
    var c=pulisci(campo.value),q=sbaglio(c);
    if(q&&!(q==='cifra'&&avvisato===c)){
      avvisato=q==='cifra'?c:'';
      racconta('');segna(q);campo.focus();
      return;
    }
    segna('');campo.value=c;
    racconta(c).click();
  });
  campo.addEventListener('input',function(){if(quale)segna('');if(aperto)racconta('');});

  Sito.quando(function(){if(quale)segna(quale);if(aperto)racconta(aperto);});
  d.getElementById('t-segui').disabled=false;
})();
