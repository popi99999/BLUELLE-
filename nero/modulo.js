/* Bluèlle — i moduli: «Scrivici» (contatti) e «Vendi con noi» (vendi). Controlli, errori, foto, invio, conferma.
   La pagina scrive solo HTML, <form class="modulo" data-modulo="…">: tutto il resto è qui.

   Da dove passano i messaggi: FormSubmit, che li gira alla casella di Bluèlle.
     senza foto   formsubmit.co/ajax/…  risponde {"success":"true"} (tra virgolette: anche "false" è un testo pieno)
     con le foto  formsubmit.co/…       l'altro indirizzo perde gli allegati; questo li consegna (10 MB in tutto) e
                                        risponde con una pagina, che vale solo se dice «submitted successfully»
   La conferma compare solo se il servizio ha detto di sì. In ogni altro caso resta tutto scritto nel modulo.

   Le foto si ridisegnano nel browser prima di partire: lato lungo 1600, JPEG, niente posizione, ora o telefono. */
(function(){
  'use strict';
  var d=document,w=window;
  var moduli=[].slice.call(d.querySelectorAll('form[data-modulo]'));
  if(!moduli.length)return;

  /* ══ LA CASELLA, un punto solo ══ qui è a pezzi e si ricompone all'invio: basta contro chi raccoglie indirizzi, non è
     un segreto. Quando FormSubmit manda il codice che la sostituisce (arriva dopo l'attivazione), si scrive qui al posto
     dei pezzi, solo la parte dopo «formsubmit.co/»:  var CASELLA='codice'; */
  var CASELLA=['narb','od','otangerac.','amg@','moc.li'];
  function casella(){
    return typeof CASELLA==='string'?CASELLA:CASELLA.map(function(p){return p.split('').reverse().join('');}).join('');
  }
  var SERVIZIO='https://formsubmit.co/',INSTAGRAM='https://ig.me/m/bluelle._';

  var ATTESA=30000,                       // quanto si aspetta una risposta; con le foto si aggiunge il tempo di una linea lenta
      MINUTO=60000,PRESTO=3000,           // un invio al minuto; meno di tre secondi dall'apertura è un robot, o una svista
      LATO=1600,PESO=480*1024,            // le foto che partono: lato lungo e peso (otto stanno larghe nei 10 MB)
      FILE_MAX=60*1024*1024,FERMA=25000;  // una foto che entra: quanto può pesare e quanto può metterci ad aprirsi

  /* ══ LE PAROLE ══ */
  var T={
    manca:['form_manca','Compila questo campo.'],
    scelta:['form_manca_scelta','Scegli una delle voci.'],
    nome:['form_manca_nome','Scrivi il tuo nome.'],
    cognome:['form_manca_cognome','Scrivi il tuo cognome.'],
    email:['form_manca_email','Scrivi la tua email: ti rispondiamo lì.'],
    messaggio:['form_manca_messaggio','Scrivi il tuo messaggio.'],
    email_no:['form_email','Questa email non sembra giusta. Controllala: ti rispondiamo lì.'],
    telefono_no:['form_telefono','Questo numero non sembra giusto. Servono solo cifre, con il prefisso se non è italiano.'],
    euro_no:['form_euro','Scrivi solo la cifra, per esempio 450.'],

    invio:['contact_sending','Invio…'],
    invio_foto:['form_invio_foto','Stiamo mandando le foto. Può volerci un minuto: lascia aperta questa pagina.'],
    presto:['form_presto','Un attimo: rileggi quello che hai scritto e premi di nuovo.'],
    minuto:['form_minuto','Hai appena mandato un messaggio. Tra {s} secondi puoi mandarne un altro.'],
    senza_rete:['form_senza_rete','Non sei connesso a internet. Quello che hai scritto è ancora qui: quando torna la rete, premi di nuovo.'],
    rete:['form_rete','Il messaggio non è partito. Può essere la connessione, o un programma che blocca la pubblicità. Quello che hai scritto è ancora qui: riprova, oppure copialo e scrivici in chat.'],
    rifiuto:['form_rifiuto','Il messaggio non è partito: il servizio che ce lo consegna in questo momento non lo accetta. Quello che hai scritto è ancora qui: riprova tra qualche minuto, oppure copialo e scrivici in chat.'],
    dubbio:['form_dubbio','Non abbiamo avuto conferma, quindi non sappiamo se il messaggio è arrivato. Quello che hai scritto è ancora qui: riprova tra qualche minuto, oppure copialo e scrivici in chat.'],
    copia:['form_copia','Copia il messaggio'],
    copiato:['form_copiato','Copiato'],
    copia_no:['form_copia_no','Il browser non lo permette: copialo a mano'],
    inviato:['form_inviato','Messaggio inviato.'],
    rispondiamo:['form_rispondiamo','Ti rispondiamo a {email}'],

    foto_scegli:['form_foto_scegli','Scegli le foto'],
    foto_altre:['form_foto_altre','Aggiungi altre foto'],
    foto_scatta:['form_foto_scatta','Scatta una foto'],
    foto_trascina:['form_foto_trascina','Puoi anche trascinarle qui.'],
    foto_togli:['form_foto_togli','Togli'],
    foto_n:['form_foto_n','foto {n}'],
    foto_conta:['form_foto_conta','{n} di {max}'],
    foto_preparo:['form_foto_preparo','Prepariamo le foto…'],
    foto_manca:['form_foto_manca','Aggiungi almeno una foto.'],
    foto_poche:['form_foto_poche','Servono almeno {min} foto.'],
    foto_max:['form_foto_max','Il massimo è {max} foto: le altre sono rimaste fuori.'],
    foto_no:['form_foto_no','«{nome}» non è una foto.'],
    foto_rotta:['form_foto_rotta','«{nome}» non si apre: prova con un’altra foto.'],
    foto_grande:['form_foto_grande','«{nome}» è troppo pesante: scegline una più leggera.'],
    foto_heic:['form_foto_heic','«{nome}» è una foto HEIC e questo browser non la legge. Aggiungila dal telefono, oppure salvala in JPEG.'],
    foto_protetta:['form_foto_protetta','Questo browser protegge le foto e non ci lascia prepararle. Prova con un altro browser, oppure mandacele in chat.'],

    pezzo_di:['form_pezzo','Ci scrivi per questo pezzo'],
    pezzo_togli:['form_pezzo_togli','Non è questo']
  };
  function t(v,val){
    if(w.Sito&&w.Sito.t)return w.Sito.t(v[0],v[1],val);
    return v[1].replace(/\{(\w+)\}/g,function(_,n){return val&&val[n]!=null?val[n]:'';});
  }
  /* ogni scritta del motore ricorda che cos'è: cambiando lingua si riscrive da sola */
  var VOCI=new WeakMap();
  function scrivi(e,v,val){
    if(!v){VOCI['delete'](e);e.removeAttribute('data-form');e.textContent='';return e;}
    VOCI.set(e,[v,val]);e.setAttribute('data-form','');e.textContent=t(v,val);return e;
  }
  function riscrivi(){tutti('[data-form]').forEach(function(e){var x=VOCI.get(e);if(x)e.textContent=t(x[0],x[1]);});}

  /* ══ ATTREZZI ══ */
  function tutti(s,r){return [].slice.call((r||d).querySelectorAll(s));}
  function uno(s,r){return (r||d).querySelector(s);}
  function crea(tag,classe,figli){
    var e=d.createElement(tag);if(classe)e.className=classe;
    [].concat(figli||[]).forEach(function(f){e.appendChild(f);});return e;
  }
  function tasto(classe,v){var b=crea('button',classe);b.type='button';return v?scrivi(b,v):b;}
  function esterno(url,v){var a=crea('a','vai');a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(typeof v==='string')a.textContent=v;else scrivi(a,v);return a;}
  /* porta lo sguardo su un elemento, solo se non si vede già, con lo stesso scorrimento del resto del sito */
  function vaiA(e,fuoco){
    if(fuoco)fuoco.focus({preventScroll:true});
    var r=e.getBoundingClientRect(),alto=w.innerHeight;
    if(r.top>=80&&r.bottom<=alto-24)return;
    var y=(w.scrollY||0)+r.top-Math.max(100,Math.min((alto-r.height)/2,alto*.3));
    if(w.Moto&&w.Moto.vai)w.Moto.vai(y);else w.scrollTo(0,Math.max(0,y));
  }
  function entro(p,ms,motivo){
    return new Promise(function(si,no){
      var s=setTimeout(function(){no({motivo:motivo});},ms);
      p.then(function(v){clearTimeout(s);si(v);},function(e){clearTimeout(s);no(e);});
    });
  }

  /* ══ QUELLO CHE È SCRITTO NEI CAMPI ══ */
  /* via i caratteri che non si vedono: comandi, e i segni di direzione che si portano dietro i numeri copiati dalla rubrica */
  function pulito(v,aCapo){
    v=String(v).replace(/\r\n?/g,'\n').replace(/[\u202a-\u202e\u2066-\u2069]/g,'');
    return v.replace(aCapo?/[\u0000-\u0009\u000b-\u001f\u007f]/g:/[\u0000-\u001f\u007f]/g,' ').trim();
  }
  function stretto(v){return v.replace(/[\u200b-\u200f\u2060\ufeff]/g,'').trim();}
  function cifre(v){return stretto(v).replace(/[\u0660-\u0669\u06f0-\u06f9\uff10-\uff19]/g,function(c){return c.charCodeAt(0)&15;});}
  function eEmail(v){
    v=stretto(v);
    return v.length<=254&&!/\.\.|^\.|\.@|@[.-]/.test(v)&&/^[^\s@"(),:;<>\[\]\\]+@(?:[^\s@"(),:;<>\[\]\\.]+\.)+[^\s@"(),:;<>\[\]\\.]{2,}$/.test(v);
  }
  function eTelefono(v){
    v=cifre(v);var n=v.replace(/\D/g,'').length;
    return n>=6&&n<=15&&/^[+(\d][\d\s().\/\-\u2010-\u2015]*$/.test(v);
  }
  /* «1.200», «1 200,50», «€ 1200» sono la stessa cosa; «mille» no */
  function euro(v){
    var s=cifre(v).replace(/[\s\u00a0\u202f'’]|€|euros?|eur/gi,''),m=/^(\d+|\d{1,3}(?:[.,]\d{3})+)(?:[.,](\d{1,2}))?$/.exec(s);
    if(!m)return null;
    var n=parseFloat(m[1].replace(/[.,]/g,'')+'.'+(m[2]||'0'));
    return n>0&&n<=1e6?n:null;
  }
  function scriviEuro(n){
    var p=(Math.round(n*100)/100).toFixed(2).split('.');
    return p[0].replace(/\B(?=(\d{3})+$)/g,'.')+(p[1]==='00'?'':','+p[1])+' €';
  }

  /* ══ LE FOTO ══ */
  /* che cos'è davvero un file lo dicono i suoi primi byte, non il nome */
  function firma(file){
    return new Response(file.slice(0,32)).arrayBuffer().then(function(b){
      var u=new Uint8Array(b),s='',i;for(i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);
      if(s.slice(0,3)==='\xff\xd8\xff')return 'jpeg';
      if(s.slice(0,8)==='\x89PNG\r\n\x1a\n')return 'png';
      if(s.slice(0,4)==='RIFF'&&s.slice(8,12)==='WEBP')return 'webp';
      if(/^GIF8[79]a/.test(s))return 'gif';
      if(s.slice(4,8)==='ftyp'){s=s.slice(8);return /avi[fs]/.test(s)?'avif':/hei[cfmsx]|hev[cmsx]|mif1|msf1/.test(s)?'heic':'';}
      return '';
    });
  }
  function no(motivo){return Promise.reject({motivo:motivo});}

  /* tre modi di aprire una foto, dal più leggero. Prima di fidarsi si prova con una di 2x1 punti che dentro ha scritto
     «girami»: il primo che la rende 1x2 raddrizza anche quelle dei telefoni */
  var PROVA='/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDAFA3PEY8MlBGQUZaVVBfeMiCeG5uePWvuZHI////////////////////////////////////////////////////wAALCAABAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAABP/EABkQAAEFAAAAAAAAAAAAAAAAAAMAATNysf/aAAgBAQAAPwBQYB1bF//Z';
  function conImg(f){
    return new Promise(function(si,no){
      var i=new Image(),u=URL.createObjectURL(f);
      i.libera=function(){URL.revokeObjectURL(u);i.src='';};
      i.onload=function(){si(i);};
      i.onerror=function(){URL.revokeObjectURL(u);no();};
      i.src=u;
    });
  }
  function chiudi(b){if(b.close)b.close();else if(b.libera)b.libera();}
  var modo=null;
  function apri(file){
    if(!modo){
      var b=atob(PROVA),u=new Uint8Array(b.length),i;for(i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
      var prova=new Blob([u],{type:'image/jpeg'});
      modo=[function(f){return w.createImageBitmap(f,{imageOrientation:'from-image'});},function(f){return w.createImageBitmap(f);},conImg]
        .reduce(function(p,m){
          return p.then(null,function(){return m(prova).then(function(b){var dritta=b.height>b.width;chiudi(b);return dritta?m:Promise.reject();});});
        },Promise.reject()).then(null,function(){return conImg;});
    }
    return modo.then(function(m){return m(file).then(null,function(){return conImg(file);});});
  }
  function tela(s,W,H){
    var c=crea('canvas'),x;c.width=Math.max(1,Math.round(W));c.height=Math.max(1,Math.round(H));
    x=c.getContext('2d');if(!x)throw {motivo:'grande'};
    x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);                    // il trasparente dei PNG diventa bianco, non nero
    x.imageSmoothingQuality='high';x.drawImage(s,0,0,c.width,c.height);
    return c;
  }
  function jpeg(c,q){return new Promise(function(si,no){c.toBlob(function(b){if(b&&b.size)si(b);else no({motivo:'rotta'});},'image/jpeg',q);});}
  /* alcuni browser, per non farsi riconoscere, restituiscono disegni falsi: meglio dirlo che mandare una foto bianca */
  var sincera=null;
  function disegnaVero(){
    if(sincera===null){
      try{
        var c=crea('canvas'),x,p;c.width=c.height=4;x=c.getContext('2d');x.fillStyle='#1e6ec8';x.fillRect(0,0,4,4);
        p=x.getImageData(1,1,1,1).data;sincera=Math.abs(p[0]-30)<16&&Math.abs(p[1]-110)<16&&Math.abs(p[2]-200)<16;
      }catch(e){sincera=false;}
    }
    return sincera;
  }
  /* un file → la foto che parte e la sua anteprima piccola */
  function prepara(file){
    if(!file.size)return no('no');
    if(file.size>FILE_MAX)return no('grande');
    if(!disegnaVero())return no('protetta');
    return firma(file).then(function(tipo){
      if(!tipo)return no('no');
      return apri(file).then(function(b){
        var W=b.width,H=b.height,k=Math.min(1,LATO/Math.max(W,H)),c,m;
        if(!W||!H){chiudi(b);return no('rotta');}
        try{c=tela(b,W*k,H*k);}finally{chiudi(b);}
        k=Math.min(1,360/Math.max(c.width,c.height));m=tela(c,c.width*k,c.height*k);
        function prova(q){return jpeg(c,q[0]).then(function(x){return x.size<=PESO||q.length<2?x:prova(q.slice(1));});}
        return Promise.all([prova([.84,.74,.62,.5]),jpeg(m,.8)]).then(function(r){
          c.width=c.height=m.width=m.height=0;                              // la memoria torna subito
          return {foto:r[0],piccola:r[1]};
        });
      },function(){return no(tipo==='heic'?'heic':'rotta');});
    });
  }

  /* il campo delle foto: sceglierle, scattarle, trascinarle, toglierle */
  function album(campo,form){
    var max=Math.max(1,parseInt(campo.getAttribute('data-foto'),10)||8),min=Math.min(max,parseInt(campo.getAttribute('data-foto-min'),10)||0);
    var scelta=uno('input[type="file"]',campo),L=[],coda=Promise.resolve(),lavori=0;
    if(!scelta)return null;
    var scatto=crea('input','vh');
    scatto.type='file';scatto.accept='image/*';scatto.setAttribute('capture','environment');
    scelta.classList.add('vh');
    [scelta,scatto].forEach(function(i){i.tabIndex=-1;i.setAttribute('aria-hidden','true');i.disabled=false;});
    var bScegli=tasto('vai',T.foto_scegli),bScatta=tasto('vai foto-scatta',T.foto_scatta);
    var azioni=crea('div','foto-azioni',[bScegli,bScatta,scrivi(crea('span','nota foto-trascina'),T.foto_trascina)]);
    var fila=crea('ul','foto-fila'),conta=crea('p','nota foto-conta'),avvisi=crea('div','foto-avvisi');
    conta.setAttribute('role','status');avvisi.setAttribute('role','status');
    [scatto,fila,conta,azioni,avvisi].forEach(function(e){campo.appendChild(e);});

    [[bScegli,scelta],[bScatta,scatto]].forEach(function(x){
      x[0].addEventListener('click',function(){x[1].click();});
      x[1].addEventListener('click',function(){x[1].value='';});              // vuoto: così si può riprendere la stessa foto
      x[1].addEventListener('change',function(){aggiungi(x[1].files);});
    });

    function avvisa(motivo,file){
      var n=file?pulito(stretto(file.name||'')):'';
      avvisi.appendChild(scrivi(crea('p','errore'),T['foto_'+motivo]||T.foto_rotta,{max:max,nome:n.length>42?n.slice(0,26)+'…'+n.slice(-14):n||'foto'}));
    }
    function aggiungi(file){
      file=[].slice.call(file||[]);
      if(!file.length)return;
      avvisi.textContent='';
      var posti=max-L.length;
      file.slice(0,Math.max(0,posti)).forEach(function(f){
        var v={file:f,foto:null,url:'',li:crea('li','is-attesa'),n:crea('span','vh')};
        v.b=tasto('foto-togli');v.b.appendChild(scrivi(crea('span'),T.foto_togli));v.b.appendChild(d.createTextNode(' '));v.b.appendChild(v.n);
        v.b.addEventListener('click',function(){togli(v,true);});
        v.li.appendChild(crea('span','foto-una'));v.li.appendChild(v.b);
        fila.appendChild(v.li);L.push(v);lavori++;
        /* una alla volta: otto foto da 12 megapixel aperte insieme sono 400 MB */
        coda=coda.then(function(){return v.tolta?null:entro(prepara(v.file),FERMA,'rotta');}).then(function(p){
          v.file=null;
          if(!p||v.tolta)return;
          v.foto=p.foto;v.url=URL.createObjectURL(p.piccola);
          var i=crea('img');i.alt='';i.src=v.url;v.li.firstChild.appendChild(i);v.li.classList.remove('is-attesa');
        },function(e){
          if(!v.tolta){avvisa(e&&e.motivo||'rotta',v.file);togli(v);}
        }).then(null,function(){togli(v);}).then(function(){lavori--;aggiorna();});
      });
      if(file.length>posti)avvisa('max');
      aggiorna();
    }
    function togli(v,mano){
      var i=L.indexOf(v),accanto;
      if(i<0)return;
      L.splice(i,1);v.tolta=true;v.foto=v.file=null;
      if(v.url){URL.revokeObjectURL(v.url);v.url='';}
      v.li.remove();
      if(mano){avvisi.textContent='';accanto=L[i]||L[i-1];}
      aggiorna();
      if(mano)(accanto?accanto.b:bScegli).focus({preventScroll:true});
    }
    function aggiorna(){
      L.forEach(function(v,i){scrivi(v.n,T.foto_n,{n:i+1});});
      fila.hidden=!L.length;
      if(L.length>=max&&azioni.contains(d.activeElement))L[L.length-1].b.focus({preventScroll:true});
      azioni.hidden=L.length>=max;
      scrivi(bScegli,L.length?T.foto_altre:T.foto_scegli);
      if(lavori)scrivi(conta,T.foto_preparo);else if(L.length)scrivi(conta,T.foto_conta,{n:L.length,max:max});else scrivi(conta);
      form.dispatchEvent(new CustomEvent('modulo:foto'));
    }
    fila.hidden=true;

    /* il trascinamento: vale su tutto il modulo; fuori non succede niente (il browser aprirebbe la foto e si perderebbe tutto) */
    var luce=0;
    function conFile(e){var x=e.dataTransfer&&e.dataTransfer.types;return !!x&&[].indexOf.call(x,'Files')>=0;}
    function spento(){return !!campo.closest('[hidden]')||form.hidden;}
    function accendi(si){clearTimeout(luce);campo.classList.toggle('is-sopra',si);if(si)luce=setTimeout(function(){accendi(false);},600);}
    d.addEventListener('dragover',function(e){
      if(!conFile(e))return;
      var qui=form.contains(e.target)&&!spento();
      e.preventDefault();e.dataTransfer.dropEffect=qui?'copy':'none';accendi(qui);
    });
    d.addEventListener('drop',function(e){
      if(!conFile(e))return;
      e.preventDefault();accendi(false);
      if(form.contains(e.target)&&!spento())aggiungi(e.dataTransfer.files);
    });

    return {
      campo:campo,fuoco:bScegli,scelta:scelta,
      manca:function(){return L.length<min&&!spento()?(min===1?[T.foto_manca]:[T.foto_poche,{min:min}]):null;},
      pronte:function(){                                                    // aspetta quelle ancora in lavorazione, anche aggiunte nel frattempo
        var c=coda;return c.then(function(){return c!==coda?this.pronte():spento()?[]:L.filter(function(v){return v.foto;}).map(function(v){return v.foto;});}.bind(this));
      },
      svuota:function(){L.slice().forEach(function(v){togli(v);});avvisi.textContent='';}
    };
  }

  /* ══ L'INVIO ══ */
  function spedisci(righe,foto,oggetto,email){
    var dati=new FormData(),peso=0,ferma=w.AbortController?new AbortController():null,limite;
    righe.forEach(function(r){dati.append(r[0],r[1]);});
    dati.append('_subject',oggetto);dati.append('_template','table');dati.append('_captcha','false');
    if(email)dati.append('_replyto',email);
    foto.forEach(function(b,i){peso+=b.size;dati.append('attachment'+(i?i+1:''),b,'foto-'+(i+1)+'.jpg');});
    limite=ATTESA+Math.min(60000,peso/100);                                 // una linea lenta porta circa 100 KB al secondo
    return entro(w.fetch(SERVIZIO+(foto.length?'':'ajax/')+casella(),{
      method:'POST',body:dati,headers:foto.length?{}:{Accept:'application/json'},cache:'no-store',
      credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin',signal:ferma?ferma.signal:undefined
    }).then(function(r){return r.text().then(function(s){return esito(r,s,foto.length>0);});}),limite,'dubbio')
      .then(null,function(e){
        if(e&&e.motivo==='dubbio'){if(ferma)ferma.abort();return 'dubbio';}
        return w.navigator.onLine===false?'senza_rete':'rete';
      });
  }
  function esito(r,s,pagina){
    var j=null;
    if(!r.ok)return 'rifiuto';
    if(pagina){
      s=s.replace(/<!--[\s\S]*?-->|<(script|style|template|noscript|textarea)\b[\s\S]*?<\/\1\s*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
      var i=s.search(/(was|been) submitted successfully/i);
      if(i<0)return /activat/i.test(s)?'rifiuto':'dubbio';
      return /activat|\bnot\b|n't/i.test(s.slice(Math.max(0,i-160),i+200))?'dubbio':'si';
    }
    try{j=JSON.parse(s);}catch(e){return 'dubbio';}
    return !j||j.success==null?'dubbio':String(j.success).toLowerCase()==='true'?'si':'rifiuto';
  }
  /* quando è partito l'ultimo: solo l'ora, e solo finché la scheda è aperta */
  var ultimo=0;
  function ultimoInvio(){var x=0;try{x=+w.sessionStorage.getItem('bl_modulo')||0;}catch(e){}return Math.max(x,ultimo);}
  function segnaInvio(){ultimo=Date.now();try{w.sessionStorage.setItem('bl_modulo',String(ultimo));}catch(e){}}
  function trattieni(e){e.preventDefault();e.returnValue='';}
  /* al titolare si dice in che lingua legge chi ha scritto */
  function lingua(){
    var l=w.Sito?w.Sito.lingua:'it';
    if(l==='it')return '';
    try{return new Intl.DisplayNames(['it'],{type:'language'}).of(l)||l;}catch(e){return l;}
  }

  /* ══ UN MODULO ══ */
  var conto=0;
  function avvia(form){
    var btn=uno('[type="submit"]',form),fatto=form.nextElementSibling,io='modulo-'+(++conto);
    if(!btn)return;
    if(!fatto||!fatto.hasAttribute('data-fatto'))fatto=uno('[data-fatto]',form.parentNode);
    if(!fatto){fatto=crea('div','modulo-fatto',scrivi(crea('p','t3'),T.inviato));fatto.hidden=true;form.parentNode.insertBefore(fatto,form.nextSibling);}
    fatto.tabIndex=-1;
    var rigaEmail=crea('p','testo');rigaEmail.hidden=true;fatto.appendChild(rigaEmail);
    form.noValidate=true;

    var stato=crea('div','modulo-stato');stato.setAttribute('role','status');
    btn.parentNode.insertBefore(stato,btn.nextSibling);
    var trappola=crea('input','modulo-vuoto');
    trappola.type='text';trappola.name='_honey';trappola.tabIndex=-1;trappola.autocomplete='off';trappola.setAttribute('aria-hidden','true');
    btn.parentNode.insertBefore(trappola,btn);
    var voce=uno('span',btn),attesa=null;
    if(voce){attesa=crea('span');attesa.hidden=true;btn.appendChild(attesa);}

    var inviando=false,avvisato=false,foto=null,pezzo=null;

    /* ── i campi ── */
    function campoDi(c){return c.closest('.campo')||c.closest('.spunta')||c.parentNode;}
    function fratelli(c){return [].filter.call(form.elements,function(x){return x.type===c.type&&x.name===c.name;});}
    function controlli(){
      var visti={};
      return [].filter.call(form.elements,function(c){
        if(!/^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName)||!c.name||c.name.charAt(0)==='_'||/^(submit|button|image|reset|file)$/.test(c.type)||c.matches(':disabled'))return false;
        if(c.type==='radio'){if(visti['r-'+c.name])return false;visti['r-'+c.name]=1;}
        return true;
      });
    }
    function valore(c){
      if(c.type==='radio'){var s=fratelli(c).filter(function(x){return x.checked&&!x.disabled;})[0];return s?s.value:'';}
      if(c.type==='checkbox')return !c.checked?'':c.value==='on'?'sì':c.value;
      var v=pulito(c.value,c.tagName==='TEXTAREA');
      return c.type==='email'?stretto(v):c.type==='tel'?cifre(v):v;          // un numero scritto in cifre arabe arriva in cifre normali
    }
    function sbaglio(c){
      var v=valore(c),gruppo=c.type==='radio'?fratelli(c):[c],chi;
      if(!v){
        chi=gruppo.filter(function(x){return x.required;})[0];
        if(!chi)return null;
        if(chi.getAttribute('data-manca'))return [[chi.getAttribute('data-manca-i')||'',chi.getAttribute('data-manca')]];
        return [c.type==='radio'?T.scelta:{nome:T.nome,cognome:T.cognome,email:T.email,messaggio:T.messaggio}[c.name]||T.manca];
      }
      if(c.type==='email'&&!eEmail(v))return [T.email_no];
      if(c.type==='tel'&&!eTelefono(v))return [T.telefono_no];
      if(c.getAttribute('data-tipo')==='euro'&&euro(v)===null)return [T.euro_no];
      return null;
    }

    /* ── gli errori: sotto il campo giusto, in parole ── */
    var ERRORI=new WeakMap(),AIUTI=new WeakMap();
    function soggetto(c){return c.type==='radio'?campoDi(c):c;}
    function segna(c,e){                                                    // e: [voce, valori], oppure niente se va bene
      var chi=soggetto(c),p=ERRORI.get(chi),base=AIUTI.get(chi)||'',segno=foto&&c===foto.fuoco?foto.scelta:chi;
      if(!e){
        if(p){p.remove();ERRORI['delete'](chi);}
        segno.removeAttribute('aria-invalid');
        if(base)chi.setAttribute('aria-describedby',base);else chi.removeAttribute('aria-describedby');
        return;
      }
      if(!p){p=crea('p','errore');p.id=io+'-errore-'+(++conto);ERRORI.set(chi,p);campoDi(c).appendChild(p);}
      scrivi(p,e[0],e[1]);p.vuoto=segno===chi&&!valore(c);
      segno.setAttribute('aria-invalid','true');chi.setAttribute('aria-describedby',(base+' '+p.id).trim());
    }
    tutti('.campo',form).forEach(function(campo){
      var note=tutti('.nota',campo).map(function(n){return n.id||(n.id=io+'-nota-'+(++conto));}).join(' ');
      tutti('input:not([type="file"]),select,textarea',campo).forEach(function(c){
        var chi=soggetto(c);
        if(c.type==='radio'){chi.setAttribute('role','radiogroup');if(c.required)chi.setAttribute('aria-required','true');}
        if(note){AIUTI.set(chi,note);chi.setAttribute('aria-describedby',note);}
      });
    });
    function ricontrolla(c,uscito){
      if(!c||!c.name||c===trappola||c.type==='file'||!/^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName))return;
      var p=ERRORI.get(soggetto(c)),e=sbaglio(c);
      if(p){if(!e||(p.vuoto&&valore(c)&&!uscito))segna(c);else if(uscito)segna(c,e);}
      else if(uscito&&e&&valore(c))segna(c,e);                              // un campo lasciato vuoto non si rimprovera prima dell'invio
    }
    form.addEventListener('input',function(e){ricontrolla(e.target,false);scorre(e.target);});
    form.addEventListener('change',function(e){ricontrolla(e.target,true);});
    /* un testo più lungo del suo spazio scorre da solo: lo scorrimento morbido della pagina lo lascia stare */
    function scorre(c){if(c&&c.tagName==='TEXTAREA')c.toggleAttribute('data-lenis-prevent',c.scrollHeight>c.clientHeight+2);}

    /* ── le due strade ── */
    var strade=tutti('input[data-strada]',form),spenti=new WeakMap();
    function strada(){var r=strade.filter(function(x){return x.checked;})[0];return r?r.getAttribute('data-strada'):'';}
    function mostraSolo(dove,s){
      tutti('[data-solo]',dove).forEach(function(e){
        var si=e.getAttribute('data-solo')===s;
        e.hidden=!si;
        tutti('input,select,textarea,button',e).concat(/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName)?e:[]).forEach(function(c){
          if(si){if(spenti.has(c)){c.disabled=false;spenti['delete'](c);}}
          else if(!c.disabled){spenti.set(c,1);c.disabled=true;}            // un campo che non si vede non si controlla e non si manda
        });
      });
    }
    var prima=null;
    function sullaStrada(){
      var s=strada();
      if(s===prima)return;
      prima=s;mostraSolo(form,s);
      if(s)form.dispatchEvent(new CustomEvent('modulo:strada',{detail:{strada:s}}));
    }
    function daIndirizzo(h){
      h=String(h||'').slice(1);
      strade.forEach(function(r){if(h&&r.getAttribute('data-strada')===h&&!r.checked){r.checked=true;ricontrolla(r,true);sullaStrada();}});
    }
    if(strade.length||uno('[data-solo]',form)){
      form.addEventListener('change',sullaStrada);
      if(!strada())daIndirizzo(w.location.hash);                            // tornando indietro vale la scelta che c'era
      sullaStrada();
      w.addEventListener('hashchange',function(){daIndirizzo(w.location.hash);});
      d.addEventListener('click',function(e){                               // un collegamento già aperto non cambia l'indirizzo: si guarda anche il clic
        var a=e.target.closest&&e.target.closest('a[href]');
        if(a&&a.hash&&a.host===w.location.host&&a.pathname===w.location.pathname)daIndirizzo(a.hash);
      });
    }
    w.addEventListener('pageshow',function(){sullaStrada();tutti('textarea',form).forEach(scorre);});

    /* ── le foto ── */
    var campoFoto=uno('[data-foto]',form);
    if(campoFoto){
      foto=album(campoFoto,form);
      if(foto){
        var et=uno('label,legend',campoFoto),nf=tutti('.nota',campoFoto).filter(function(n){return n.id;})[0];
        if(et){et.id=et.id||io+'-foto';campoFoto.setAttribute('role','group');campoFoto.setAttribute('aria-labelledby',et.id);}
        if(nf){AIUTI.set(foto.fuoco,nf.id);foto.fuoco.setAttribute('aria-describedby',nf.id);}
        form.addEventListener('modulo:foto',function(){if(ERRORI.get(foto.fuoco)&&!foto.manca())segna(foto.fuoco);});
      }
    }

    /* ── di quale pezzo si parla: contatti.html?pezzo=32 ── */
    if(form.getAttribute('data-modulo')==='contatti')chePezzo();
    function chePezzo(){
      var n;try{n=new URLSearchParams(w.location.search).get('pezzo');}catch(e){}
      if(!/^[1-9]\d{0,3}$/.test(n||''))return;
      var foto=crea('img'),marca=crea('span','pezzo-marca'),nome=crea('span','pezzo-nome'),via=tasto('pezzo-togli',T.pezzo_togli);
      var box=crea('div','modulo-pezzo is-attesa',[foto,crea('div','pezzo-dati',[scrivi(crea('p','nota'),T.pezzo_di),crea('p','',[marca,nome]),via])]);
      foto.alt='';foto.width=720;foto.height=960;foto.onerror=function(){foto.remove();};foto.src='media/c/'+n+'-a.webp';
      form.insertBefore(box,form.firstChild);                               // il posto c'è da subito: quando arrivano i nomi non si sposta niente
      via.addEventListener('click',function(){pezzo=null;box.remove();var c=controlli()[0];if(c)c.focus({preventScroll:true});});
      /* la scheda di quel pezzo, letta come documento: niente si esegue e niente si scarica */
      var x=new XMLHttpRequest(),url=new URL('pezzo-'+n+'.html',d.baseURI).href;
      x.open('GET',url);x.responseType='document';x.timeout=12000;
      x.onload=function(){
        var p=x.response,b=p&&p.body;
        if(x.status!==200||!b||b.getAttribute('data-pid')!==n){box.remove();return;}
        var m=scheda(p,b);
        if(!m.nome){box.remove();return;}
        marca.textContent=m.marca;nome.textContent=m.nome;
        box.classList.remove('is-attesa');
        pezzo={numero:n,testo:n+', '+[m.marca,m.nome].filter(Boolean).join(' '),url:url};
      };
      x.onerror=x.ontimeout=function(){box.remove();};
      x.send();
    }
    function scheda(p,b){                                                   // il titolo della scheda: marca, a capo, nome
      var h=uno('#bx-name',p),m=h&&h.firstChild,n=h&&uno('em',h);
      function testo(v){return pulito(v||'').replace(/\s+/g,' ').slice(0,120);}
      return {marca:testo(m&&m.nodeType===3?m.data:''),nome:testo(n?n.textContent:b.getAttribute('data-pname'))};
    }

    /* ── i messaggi sotto il pulsante ── */
    function dici(v,val,classe){
      stato.textContent='';
      if(v)stato.appendChild(scrivi(crea('p',classe||'errore'),v,val));
    }
    function guasto(v,righe){
      dici(T[v]);
      if(v!=='senza_rete'){
        var testo=righe.map(function(r){return r[0]+': '+r[1];}).join('\n'),c=tasto('vai',T.copia),wa=w.Sito&&w.Sito.whatsapp;
        c.addEventListener('click',function(){copia(testo,c);});
        stato.appendChild(crea('div','modulo-aiuti',[c,wa?esterno('https://wa.me/'+wa+'?text='+encodeURIComponent(testo),'WhatsApp'):esterno(INSTAGRAM,'Instagram')]));
      }
      vaiA(stato);
    }
    function copia(testo,b){
      function dopo(v){scrivi(b,v);setTimeout(function(){scrivi(b,T.copia);},4000);}
      function allaVecchia(){
        var a=crea('textarea','modulo-vuoto'),si=false;a.value=testo;a.readOnly=true;b.parentNode.appendChild(a);a.select();
        try{si=d.execCommand('copy');}catch(e){}
        a.remove();b.focus({preventScroll:true});dopo(si?T.copiato:T.copia_no);
      }
      if(w.navigator.clipboard&&w.navigator.clipboard.writeText)w.navigator.clipboard.writeText(testo).then(function(){dopo(T.copiato);},allaVecchia);else allaVecchia();
    }
    function occupato(si){
      inviando=si;
      if(si){btn.setAttribute('aria-disabled','true');form.setAttribute('aria-busy','true');w.addEventListener('beforeunload',trattieni);}
      else{btn.removeAttribute('aria-disabled');form.removeAttribute('aria-busy');w.removeEventListener('beforeunload',trattieni);}
      if(voce){voce.hidden=si;attesa.hidden=!si;scrivi(attesa,si?T.invio:null);}
    }

    /* ── che cosa parte ── */
    function raccogli(quante){
      var R=[];
      controlli().forEach(function(c){
        var v=valore(c),g;
        if(!v)return;
        if(c.getAttribute('data-tipo')==='euro')v=scriviEuro(euro(v));
        if(c.maxLength>0)v=v.slice(0,c.maxLength);
        g=R.filter(function(r){return r[0]===c.name;})[0];
        if(g)g[1]+=', '+v;else R.push([c.name,v]);
      });
      if(pezzo)R.push(['pezzo',pezzo.testo],['pagina',pezzo.url]);
      if(quante)R.push(['foto',quante+' in allegato (se ne vedi meno, chiedile a chi ti scrive)']);
      var l=lingua();if(l)R.push(['lingua',l]);
      return R;
    }
    function oggetto(){
      var r=strade.filter(function(x){return x.checked&&x.getAttribute('data-oggetto');})[0];
      return (r||form).getAttribute('data-oggetto')||('Nuovo messaggio dal sito Bluèlle'+(pezzo?', pezzo '+pezzo.numero:''));
    }
    /* tutti gli errori insieme; restituisce il primo, nell'ordine della pagina */
    function controlla(){
      var C=controlli(),vuoto=!C.some(valore),L=C.map(function(c,i){var e=sbaglio(c)||(vuoto&&!i?[T.manca]:null);segna(c,e);return e?c:null;});
      if(foto){var m=foto.manca();segna(foto.fuoco,m);if(m)L.push(foto.fuoco);}
      return L.filter(Boolean).sort(function(a,b){return a.compareDocumentPosition(b)&4?-1:1;})[0]||null;
    }
    function mostraErrore(c){vaiA(campoDi(c),c);}

    form.addEventListener('submit',function(e){
      e.preventDefault();
      if(inviando)return;
      dici();
      var primo=controlla(),resta;
      if(primo){mostraErrore(primo);return;}
      if(trappola.value||(!avvisato&&w.performance.now()<PRESTO)){trappola.value='';avvisato=true;dici(T.presto);vaiA(stato);return;}
      resta=Math.ceil((MINUTO-(Date.now()-ultimoInvio()))/1000);
      if(resta>0&&resta<=MINUTO/1000){dici(T.minuto,{s:Math.max(2,resta)});vaiA(stato);return;}

      occupato(true);dici(T.invio,null,voce?'vh':'errore');
      var righe=[];
      (foto?foto.pronte():Promise.resolve([])).then(function(F){
        primo=controlla();                                                  // una foto può non essersi aperta proprio adesso
        if(primo){dici();mostraErrore(primo);return null;}
        if(F.length)dici(T.invio_foto,null,'nota');
        righe=raccogli(F.length);
        var mail=righe.filter(function(r){return r[0]==='email';})[0];
        return spedisci(righe,F,oggetto(),mail?mail[1]:'').then(function(x){return [x,mail?mail[1]:''];});
      }).then(function(x){
        occupato(false);
        if(!x)return;
        if(x[0]==='si')riuscito(x[1]);else guasto(x[0],righe);
      },function(){occupato(false);guasto('rete',raccogli(0));});
    });

    function riuscito(email){
      segnaInvio();dici();
      mostraSolo(fatto,strada());                                           // prima di svuotare: la conferma parla della strada scelta
      scrivi(rigaEmail,email?T.rispondiamo:null,{email:email});rigaEmail.hidden=!email;
      form.reset();if(foto)foto.svuota();sullaStrada();
      form.hidden=true;fatto.hidden=false;
      vaiA(fatto,fatto);
      form.dispatchEvent(new CustomEvent('modulo:inviato'));
    }

    btn.disabled=false;                                                     // spento nell'HTML: senza questo script non deve partire niente
  }

  moduli.forEach(avvia);
  if(w.Sito&&w.Sito.quando)w.Sito.quando(riscrivi);
})();
