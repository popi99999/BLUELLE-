/* Bluèlle — l'account. Non c'è un server: nome, email e impronta della password stanno solo in questo browser e a noi non
   arriva niente. Per questo chi dimentica la password cancella l'account e lo rifà: nessuno può controllare chi è.
   La password non si salva mai. Se ne tiene un'impronta PBKDF2-SHA-256, lenta apposta e con un sale diverso per ogni
   account, così chi leggesse la memoria del browser non ci risale in fretta. Gli account di prima (SHA-256 senza sale)
   si avvolgono subito nell'impronta nuova, e si rifanno al primo accesso giusto. Quello che non si può proteggere bene
   non si fa: senza WebCrypto, o con la memoria bloccata, la pagina lo dice e si ferma. */
(function(){
  'use strict';
  var d=document,w=window,Sito=w.Sito,casa=d.getElementById('conto');
  if(!casa||!Sito)return;

  var CONTI='bluelle_accounts_v2',SESSIONE='bluelle_session_v2',PROVE='bluelle_prove_v2',PRIMA='bluelle_accounts_v1',
      RESTI='bluelle_session_v1 bluelle_customer'.split(' '),
      GIRI=600000,                              // quanto è lenta l'impronta: se si alza, gli account si aggiornano da soli
      FERMO=30*60000,GIORNATA=8*3600000,        // si esce dopo mezz'ora senza toccare la pagina, e comunque dopo otto ore
      ATTESE=[0,0,5,15,30,60,120,300,900];      // secondi da aspettare dopo il primo, il secondo, il terzo… errore di fila

  var T={
    nome:['account_error_name_required','Inserisci il tuo nome.'],
    email:['account_error_email_invalid','Inserisci un indirizzo email valido.'],
    password:['account_err_password','Scrivi la password.'],
    corta:['account_error_password_length','La password deve avere almeno 8 caratteri.'],
    facile:['account_err_facile','Questa password si indovina subito: scegline un’altra.'],
    uguale:['account_err_uguale','È quella di adesso: scegline una nuova.'],
    esiste:['account_err_esiste','C’è già un account con questa email su questo dispositivo.'],
    no:['account_err_accesso','Email o password non corrette.'],
    no_attesa:['account_err_attesa','Email o password non corrette. Riprova tra {tempo}.'],
    attuale:['account_error_current_password','La password attuale non è corretta.'],
    attuale_attesa:['account_err_attuale_attesa','La password attuale non è corretta. Riprova tra {tempo}.'],
    creato:['account_creato','Account creato.'],
    cambiata:['account_success_password_updated','Password aggiornata.'],
    uscito:['account_success_logout','Sei uscito dall’account.'],
    scaduta:['account_error_session_expired','Sessione scaduta. Accedi di nuovo.'],
    cancellato:['account_cancellato','Cancellato da questo dispositivo.'],
    guasto:['account_err_guasto','Qualcosa non ha funzionato. Riprova.'],
    piena:['account_err_piena','Il browser non è riuscito a salvare. Libera un po’ di spazio, oppure prova con un altro browser.'],
    memoria:['account_no_memoria','Questo browser non ci lascia salvare niente, quindi qui l’account non può funzionare. Di solito sono i cookie bloccati: si cambia nelle impostazioni.'],
    chiave:['account_no_chiave','Questo browser non sa proteggere una password, quindi qui l’account non si può usare. Aggiornalo, oppure prova con un altro.']
  };

  function id(x){return d.getElementById(x);}
  function uno(s,r){return (r||casa).querySelector(s);}
  function tutti(s,r){return [].slice.call((r||casa).querySelectorAll(s));}

  /* ══ LA MEMORIA ══ può essere bloccata o piena; e su github.io la leggono e la scrivono anche altri siti: si controlla tutto */
  function leggi(k){try{return w.localStorage.getItem(k);}catch(e){return null;}}
  function json(k){try{return JSON.parse(leggi(k));}catch(e){return null;}}
  function scrivi(k,v){try{w.localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
  function togli(k){try{w.localStorage.removeItem(k);}catch(e){}}
  function memoria(){var k='bluelle_prova',si=scrivi(k,1)&&json(k)===1;togli(k);return si;}

  function valido(c){
    return !!c&&/^[0-9a-f]{32}$/.test(c.id)&&typeof c.nome==='string'&&typeof c.email==='string'&&
      /^[0-9a-f]{32}$/.test(c.sale)&&/^[0-9a-f]{64}$/.test(c.impronta)&&c.giri>=100000&&c.giri<=5000000&&c.giri%1===0;
  }
  function conti(){var L=json(CONTI);return Array.isArray(L)?L.filter(valido):[];}
  function vecchi(){
    var L=json(PRIMA);
    return Array.isArray(L)?L.filter(function(a){return !!a&&typeof a.email==='string'&&/^[0-9a-f]{64}$/.test(a.passwordHash);}).slice(0,20):[];
  }
  function trova(email,L){return (L||conti()).filter(function(c){return c.email===email;})[0]||null;}

  /* ══ LA PASSWORD ══ */
  function hex(b){return [].map.call(new Uint8Array(b),function(x){return (x<16?'0':'')+x.toString(16);}).join('');}
  function byte(h){var u=new Uint8Array(h.length/2),i;for(i=0;i<u.length;i++)u[i]=parseInt(h.substr(i*2,2),16);return u;}
  function caso(){return hex(w.crypto.getRandomValues(new Uint8Array(16)));}
  function lettere(t){return new TextEncoder().encode(t);}
  function impronta(t,sale,giri){
    return w.crypto.subtle.importKey('raw',lettere(t),'PBKDF2',false,['deriveBits']).then(function(k){
      return w.crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:byte(sale),iterations:giri},k,256);
    }).then(hex);
  }
  function diPrima(p){return w.crypto.subtle.digest('SHA-256',lettere(p)).then(hex);}
  /* si guardano sempre tutte le cifre: dal tempo che ci mette non si capisce quante sono giuste */
  function uguali(a,b){var x=a.length^b.length,i;for(i=0;i<64;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0;}
  function nuovo(nome,email,t,avvolta){
    var sale=caso();
    return impronta(t,sale,GIRI).then(function(h){
      var c={id:caso(),nome:nome,email:email,sale:sale,giri:GIRI,impronta:h};
      if(avvolta)c.avvolta=true;
      return c;
    });
  }
  /* se l'email non c'è si fa lo stesso conto a vuoto: né le parole né l'attesa dicono chi ha un account */
  var NESSUNO={sale:'00000000000000000000000000000000',giri:GIRI,impronta:''};
  function verifica(c,p){
    var x=c||NESSUNO;
    return (x.avvolta?diPrima(p):Promise.resolve(p.normalize('NFKC'))).then(function(t){return impronta(t,x.sale,x.giri);})
      .then(function(h){return uguali(h,x.impronta)&&!!c;});
  }
  function metti(c){                            // al posto di quello con lo stesso id, se c'è ancora
    var L=conti(),i=L.map(function(x){return x.id;}).indexOf(c.id);
    if(i<0)return false;
    L[i]=c;return scrivi(CONTI,L);
  }
  function rifai(c,p){nuovo(c.nome,c.email,p.normalize('NFKC')).then(function(n){n.id=c.id;metti(n);},function(){});}

  /* gli account di prima, una volta sola. Quelli del finto «Google» non avevano una password: non c'è niente da tenere */
  function converti(){
    var testo=leggi(PRIMA);
    if(testo===null)return Promise.resolve();
    return vecchi().reduce(function(p,a){
      return p.then(function(N){
        return nuovo(pulito(a.name),a.email.trim().toLowerCase(),a.passwordHash,true).then(function(c){N.push(c);return N;});
      });
    },Promise.resolve([])).then(function(N){
      if(leggi(PRIMA)!==testo)return;           // l'ha già fatto un'altra scheda, o intanto si è cancellato tutto
      var L=conti();
      N.forEach(function(c){if(!trova(c.email,L))L.push(c);});
      if(!L.length||scrivi(CONTI,L))togli(PRIMA);
    });
  }

  /* ══ GLI ERRORI DI FILA ══ dal terzo si aspetta, ogni volta di più. Vale per il dispositivo, non per una email sola */
  function prove(){var p=json(PROVE),o=Date.now();return p&&p.n>0&&p.da<=o&&o-p.da<3600000?p:{n:0,fino:0};}
  function manca(){return Math.max(0,Math.min(900,Math.ceil((prove().fino-Date.now())/1000)))||0;}
  function tempo(s){
    var m=s>=60,n=m?Math.ceil(s/60):s;
    try{return new Intl.NumberFormat((Sito.lingua==='no'?'nb':Sito.lingua)+'-u-nu-latn',{style:'unit',unit:m?'minute':'second',unitDisplay:'long'}).format(n);}
    catch(e){return n+(m?' min':' s');}
  }

  /* ══ CHI È ENTRATO ══ nella memoria c'è solo un numero a caso, mai l'email */
  var scaduta=false;
  function inizia(c){var o=Date.now();return scrivi(SESSIONE,{id:c.id,da:o,ora:o});}
  function chi(){
    var s=json(SESSIONE),o=Date.now();
    if(!s)return null;
    if(!(s.da<=o&&s.ora<=o&&o-s.ora<FERMO&&o-s.da<GIORNATA)){scaduta=true;togli(SESSIONE);return null;}
    return conti().filter(function(c){return c.id===s.id;})[0]||null;
  }

  /* ══ QUELLO CHE SI SCRIVE ══ */
  function pulito(v){return String(v||'').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);}
  function posta(c){return c.value.replace(/[\s\u200b-\u200f\u2060\ufeff]/g,'').toLowerCase();}
  function eEmail(v){return v.length<=254&&!/\.\.|^\.|\.@|@[.-]/.test(v)&&/^[^\s@"(),:;<>\[\]\\]+@(?:[^\s@"(),:;<>\[\]\\.]+\.)+[^\s@"(),:;<>\[\]\\.]{2,}$/.test(v);}
  function facile(p,email){
    p=p.toLowerCase();
    return /^(?:(.{1,4})\1+|0?12345678(?:90?)?|9?87654321|abcd(?:efgh|1234)|qwerty(?:ui|uiop|\d{2,4})|1q2w3e4r|passw(?:or|0r)d\d{0,4}|bluelle\d{0,4}|iloveyou)$/.test(p)||p===email||p===email.split('@')[0];
  }
  function nuova(p,email){return p.length<8?p?T.corta:T.password:facile(p,email)?T.facile:null;}

  /* ══ GLI ERRORI ══ in parole, sotto il campo giusto. Chi non vede li sente arrivando sul campo; se c'è già, si annunciano da soli */
  var ERRORI=new Map(),NOTE=new Map(),conta=null,orologio=0;
  function scriviErrore(e){e.p.textContent=Sito.t(e.voce[0],e.voce[1],{tempo:tempo(manca())});}
  function segna(c,voce){
    var e=ERRORI.get(c);
    if(!NOTE.has(c))NOTE.set(c,c.getAttribute('aria-describedby')||'');
    if(!voce){
      if(e){e.p.remove();ERRORI['delete'](c);}
      c.removeAttribute('aria-invalid');
      if(NOTE.get(c))c.setAttribute('aria-describedby',NOTE.get(c));else c.removeAttribute('aria-describedby');
      return;
    }
    if(!e){e={p:Sito.crea('p',{'class':'errore',id:c.id+'-e',role:d.activeElement===c?'alert':null})};ERRORI.set(c,e);c.closest('.campo').appendChild(e.p);}
    e.voce=voce;scriviErrore(e);
    c.setAttribute('aria-invalid','true');c.setAttribute('aria-describedby',(NOTE.get(c)+' '+e.p.id).trim());
  }
  function sbagli(L){                           // [[campo, voce o niente], …]: si segnano tutti, si va sul primo
    var primo=null;
    L.forEach(function(x){segna(x[0],x[1]);if(x[1]&&!primo)primo=x[0];});
    if(primo)primo.focus();
    return !!primo;
  }
  /* il tempo che manca è scritto sotto il campo e scende; quando finisce si può riprovare */
  function aspetta(c,voci){                     // voci: con l'attesa, senza
    w.clearTimeout(orologio);
    var s=manca(),b=uno('[type="submit"]',c.form);
    conta=s?c:null;segna(c,s?voci[0]:voci[1]);
    if(!s){b.removeAttribute('aria-disabled');return;}
    b.setAttribute('aria-disabled','true');
    orologio=w.setTimeout(function(){
      var e=ERRORI.get(c);if(e)e.p.removeAttribute('role');      // si annuncia una volta, non a ogni secondo
      aspetta(c,voci);
    },1000);
  }
  function sbagliato(c,voci){
    var n=prove().n+1,o=Date.now();
    scrivi(PROVE,{n:n,da:o,fino:o+ATTESE[Math.min(n,ATTESE.length)-1]*1000});
    aspetta(c,voci);c.focus();c.select();
  }
  casa.addEventListener('input',function(e){if(ERRORI.has(e.target)&&e.target!==conta)segna(e.target);});

  /* ══ LE TRE SCHEDE ══ */
  var viste=tutti('[data-vista]'),stato=id('a-avviso'),colonna=stato.parentNode,vista='crea',giro=0,occupato=false,avviso=null,io=null,pronto=false;
  function quale(){
    var h=w.location.hash;
    return chi()?'profilo':h==='#accedi'?'accedi':h==='#crea'?'crea':conti().length||vecchi().length?'accedi':'crea';
  }
  function parole(){
    if(!pronto)return;                          // la prima volta si aspetta la lingua giusta
    stato.textContent=avviso?Sito.t(avviso[0],avviso[1]):'';
    ERRORI.forEach(scriviErrore);
    var h=id('a-ciao'),p;
    id('a-chi').textContent=io?io.email:'';id('a-utente').value=io?io.email:'';
    if(!io||!io.nome){h.textContent=io?Sito.t('account_profile_default','Ciao.'):'';return;}
    p=Sito.t('account_profile_greeting','Ciao, {name}.').split('{name}');
    h.textContent=p[0];h.appendChild(Sito.crea('bdi',null,io.nome));h.appendChild(d.createTextNode(p[1]||''));
  }
  function dici(voce){avviso=voce||null;parole();}
  function scopri(b,si){id(b.getAttribute('data-mostra')).type=si?'text':'password';b.children[0].hidden=si;b.children[1].hidden=!si;}
  function occupa(f,si){
    var b=uno('[type="submit"]',f);
    occupato=si;
    if(si)b.setAttribute('aria-disabled','true');else b.removeAttribute('aria-disabled');
    b.children[0].hidden=si;b.children[1].hidden=!si;
  }
  function svuota(){                            // lasciando una scheda non resta niente di quello che ci era scritto
    w.clearTimeout(orologio);conta=null;
    tutti('form').forEach(function(f){if(id(vista).contains(f))f.reset();occupa(f,false);});
    tutti('[data-mostra]').forEach(function(b){scopri(b,false);});
    tutti('input').forEach(function(c){if(ERRORI.has(c))segna(c);});
    tutti('details').forEach(function(x){x.open=false;});
  }
  function mostra(v,voce,fuoco){
    giro++;
    if(v!==vista){svuota();vista=v;}
    io=v==='profilo'?chi():null;
    viste.forEach(function(e){e.hidden=e.id!==v;});
    dici(voce);
    if(!fuoco)return;
    uno('h2',id(v)).focus({preventScroll:true});
    var y=colonna.getBoundingClientRect().top;
    if(y>=70&&y<w.innerHeight*.6)return;
    y=Math.max(0,y+(w.scrollY||0)-100);
    if(w.Moto&&w.Moto.vai)w.Moto.vai(y);else w.scrollTo(0,y);
  }
  function storia(come,dove){try{w.history[come](null,'',dove);}catch(e){}}
  function indirizzo(){if(w.location.hash||w.location.search)storia('replaceState',w.location.pathname);}
  function entra(voce){indirizzo();mostra('profilo',voce,true);}

  /* un conto lungo: il pulsante lo dice, un secondo clic non fa niente, e se intanto si cambia scheda il risultato si butta */
  function intanto(f,lavoro,poi){
    var g=giro;
    occupa(f,true);
    lavoro.then(function(r){if(g===giro){occupa(f,false);poi(r);}},function(){if(g===giro){occupa(f,false);dici(T.guasto);}});
  }
  function modulo(nome,fn){
    var f=id(nome);
    f.addEventListener('submit',function(e){
      e.preventDefault();
      if(occupato)return;
      tutti('[data-mostra]',f).forEach(function(b){scopri(b,false);});
      dici(null);fn(f);
    });
  }

  /* ══ SI PARTE ══ */
  RESTI.forEach(togli);
  var fermo=!memoria()?T.memoria:!(w.isSecureContext&&w.crypto&&w.crypto.subtle&&w.TextEncoder)?T.chiave:null;
  Sito.quando(function(){pronto=true;parole();});
  if(fermo){
    viste.forEach(function(e){e.hidden=true;});
    stato.className='testo forte';dici(fermo);
    return;
  }
  var pronti=converti()['catch'](function(){});

  modulo('crea',function(f){
    var n=id('n-nome'),e=id('n-email'),p=id('n-pass'),nome=pulito(n.value),email=posta(e),c=p.value;
    if(sbagli([[n,!nome&&T.nome],[e,!eEmail(email)&&T.email],[p,nuova(c,email)]]))return;
    if(trova(email)){sbagli([[e,T.esiste]]);return;}
    intanto(f,pronti.then(function(){return nuovo(nome,email,c.normalize('NFKC'));}),function(x){
      var L=conti();
      if(trova(email,L)){sbagli([[e,T.esiste]]);return;}
      L.push(x);
      if(!scrivi(CONTI,L)||!inizia(x)){dici(T.piena);return;}
      entra(T.creato);
    });
  });

  modulo('a-entra',function(f){
    var e=id('e-email'),p=id('e-pass'),email=posta(e),c=p.value,voci=[T.no_attesa,T.no];
    if(sbagli([[e,!eEmail(email)&&T.email],[p,!c&&T.password]]))return;
    if(manca()){aspetta(p,voci);p.focus();return;}
    intanto(f,pronti.then(function(){
      var x=trova(email);
      return verifica(x,c).then(function(si){return si?x:null;});
    }),function(x){
      if(!x){sbagliato(p,voci);return;}
      if(!inizia(x)){dici(T.piena);return;}
      togli(PROVE);
      if(x.avvolta||x.giri<GIRI)rifai(x,c);
      entra();
    });
  });

  modulo('a-cambio',function(f){
    var x=mio(),v=id('v-pass'),n=id('c-pass'),a=v.value,b=n.value,voci=[T.attuale_attesa,T.attuale];
    if(!x)return;
    if(sbagli([[v,!a&&T.password],[n,nuova(b,x.email)||a===b&&T.uguale]]))return;
    if(manca()){aspetta(v,voci);v.focus();return;}
    intanto(f,verifica(x,a).then(function(si){return si?nuovo(x.nome,x.email,b.normalize('NFKC')):null;}),function(y){
      if(!y){sbagliato(v,voci);return;}
      y.id=x.id;
      if(!metti(y)){dici(T.piena);return;}
      togli(PROVE);svuota();mostra('profilo',T.cambiata,true);
    });
  });

  id('a-esci').addEventListener('click',function(){[SESSIONE].concat(RESTI).forEach(togli);indirizzo();mostra('accedi',T.uscito,true);});
  id('a-cancella').addEventListener('click',function(){
    var x=mio(),L;
    if(!x)return;
    L=conti().filter(function(c){return c.id!==x.id;});
    if(!L.length||!scrivi(CONTI,L))togli(CONTI);
    [SESSIONE,PROVE].concat(RESTI).forEach(togli);
    indirizzo();mostra(quale(),T.cancellato,true);
  });
  id('a-tutto').addEventListener('click',function(){
    [CONTI,PRIMA,SESSIONE,PROVE].concat(RESTI).forEach(togli);
    indirizzo();mostra('crea',T.cancellato,true);
  });

  tutti('[data-mostra]').forEach(function(b){
    b.hidden=false;
    b.addEventListener('click',function(){scopri(b,id(b.getAttribute('data-mostra')).type==='password');});
  });
  casa.addEventListener('click',function(e){
    var a=e.target.closest('a[href="#crea"],a[href="#accedi"]');
    if(!a||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    if(w.location.hash!==a.hash)storia('pushState',a.hash);
    mostra(a.hash.slice(1),null,true);
  });
  w.addEventListener('popstate',function(){var v=quale();if(v!==vista)mostra(v,null,true);});

  /* la sessione si guarda ogni mezzo minuto, quando si torna sulla pagina e quando cambia qualcosa in un'altra scheda */
  function controlla(){
    var v=quale(),dentro=vista==='profilo';
    if(dentro&&v==='profilo'){                  // sempre dentro: ma in un'altra scheda può essere entrato un altro account
      if(!io||chi().id!==io.id){svuota();mostra(v);}
      return;
    }
    if(!dentro&&v!=='profilo')return;
    mostra(v,dentro?scaduta?T.scaduta:T.uscito:null,casa.contains(d.activeElement));
    scaduta=false;
  }
  function mio(){controlla();return vista==='profilo'?chi():null;}
  function vivo(){
    if(vista!=='profilo')return;
    if(!chi()){controlla();return;}
    var s=json(SESSIONE),o=Date.now();
    if(o-s.ora>60000){s.ora=o;scrivi(SESSIONE,s);}
  }
  w.setInterval(controlla,30000);
  d.addEventListener('visibilitychange',function(){if(!d.hidden)controlla();});
  w.addEventListener('pageshow',function(e){if(e.persisted)controlla();});
  w.addEventListener('storage',function(e){if(e.key===null||e.key===CONTI||e.key===SESSIONE)controlla();});
  d.addEventListener('pointerdown',vivo,{passive:true});
  d.addEventListener('keydown',vivo);

  tutti('[type="submit"]').forEach(function(b){b.disabled=false;});
  var prima=quale();
  mostra(prima,scaduta?T.scaduta:null,false);scaduta=false;
})();
