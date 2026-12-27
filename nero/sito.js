/* Bluèlle — il motore del sito, uno solo per tutte le pagine: lingua, valuta, prezzi, WhatsApp.
   L'italiano e gli euro stanno già nell'HTML: chi legge così non scarica niente. Le altre lingue sono in
   lingue/<sigla>.json e i cambi del giorno in assets/rates.js, presi solo quando servono.
   Gli script di pagina parlano con window.Sito (in fondo). */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,io=d.currentScript;
  var qui=(io&&io.src||new URL('nero/sito.js',d.baseURI).href).replace(/[^\/]*$/,'');      // la cartella di questo file: la 404 si apre a qualunque profondità
  var ver=io&&io.getAttribute('data-lingue');

  /* il numero vero va qui, con il 39 davanti e senza spazi: finché c'è il segnaposto i collegamenti non compaiono */
  var NUMERO='393000000000';

  /* sigla, nome nella propria lingua, come si scrivono i numeri */
  var LINGUE=[['it','Italiano','it-IT'],['en','English','en-GB'],['fr','Français','fr-FR'],['es','Español','es-ES'],['de','Deutsch','de-DE'],
    ['pt','Português','pt-PT'],['nl','Nederlands','nl-NL'],['pl','Polski','pl-PL'],['ro','Română','ro-RO'],['sv','Svenska','sv-SE'],
    ['no','Norsk','no-NO'],['da','Dansk','da-DK'],['el','Ελληνικά','el-GR'],['tr','Türkçe','tr-TR'],['ar','العربية','ar'],
    ['zh','中文','zh-CN'],['ja','日本語','ja-JP'],['ko','한국어','ko-KR'],['ru','Русский','ru-RU']];

  /* le valute, con il cambio di riserva (quanto vale un euro): vale finché non arriva quello del giorno, o senza rete */
  var RISERVA={EUR:1,USD:1.159921,GBP:0.856066,CHF:0.937361,JPY:185.579708,CNY:7.805641,AUD:1.618643,CAD:1.61099,NZD:1.958228,
    SEK:11.126138,NOK:10.853487,DKK:7.474583,ISK:140.604959,PLN:4.340941,CZK:24.139323,HUF:365.313701,RON:5.258664,BGN:1.95583,
    TRY:55.937756,RUB:99.81579,UAH:51.783944,AED:4.258903,SAR:4.348778,QAR:4.221214,KWD:0.357974,BHD:0.436037,ILS:3.469438,
    INR:110.61391,IDR:20521.452298,MYR:4.671909,SGD:1.477309,HKD:9.092109,TWD:36.697629,KRW:1598.404538,THB:38.412269,
    PHP:72.102215,VND:30051.69797,ZAR:18.683455,EGP:58.473625,MAD:10.764633,BRL:6.011054,MXN:19.739176,ARS:1754.627804,
    CLP:1078.236935,COP:3686.991602,PEN:3.893404};
  /* un cambio del giorno lontano più del 30% dalla riserva è un guasto e non si usa; queste quattro si muovono davvero tanto */
  var MOSSE={TRY:1,RUB:1,EGP:1,ARS:1};

  var ha=function(o,k){return Object.prototype.hasOwnProperty.call(o,k);};
  var VALUTE=Object.keys(RISERVA),CAMBI={},L={};
  VALUTE.forEach(function(v){CAMBI[v]=RISERVA[v];});
  LINGUE.forEach(function(x){L[x[0]]=x;});
  var eLingua=function(x){return typeof x==='string'&&ha(L,x);},eValuta=function(x){return typeof x==='string'&&ha(CAMBI,x);};
  var tutti=function(s){return [].slice.call(d.querySelectorAll(s));};

  /* la memoria del browser può essere bloccata: allora la scelta vale per la pagina aperta e basta */
  function legge(k){try{return w.localStorage.getItem(k);}catch(e){return null;}}
  function salva(k,v){try{w.localStorage.setItem(k,v);return true;}catch(e){return false;}}

  var lingua='it',valuta='EUR',voluta='it',diz=null,pronto=false,ascolta=[];

  /* ── parole ── */
  /* Dentro un testo valgono solo queste etichette, e nude. Indirizzi e classi sono quelli scritti nella pagina: si riusano
     i suoi stessi nodi, in ordine, quindi un dizionario non può cambiare un collegamento né portare codice.
     Tutto il resto esce come testo. Niente innerHTML, qui e negli altri script. */
  var PEZZI=/(<\/?(?:a|em|span|b|strong|sup|br)(?:\s[^<>]*)?\/?>)/i,TAGLI=new RegExp(PEZZI.source,'gi'),LECITE=/^(a|em|span|b|strong|sup|br)$/;
  var NODI=new WeakMap(),TESTI=new WeakMap(),VALORI=new WeakMap();
  function nodi(el){
    var o=NODI.get(el);
    if(!o){
      NODI.set(el,o={});
      [].forEach.call(el.getElementsByTagName('*'),function(x){var t=x.nodeName.toLowerCase();if(LECITE.test(t))(o[t]=o[t]||[]).push(x);});
    }
    return o;
  }
  /* nei titoli le parole con il trattino (T-Shirt, pouvons-nous) restano intere. Le lunghe (ni-l) accanto a un capo possono andare
     a capo sul trattino; oltre 16 lettere sempre, altrimenti su un telefono stretto uscirebbero dallo schermo */
  function parole(su,p,titolo){
    if(!titolo){su.appendChild(d.createTextNode(p));return;}
    p.split(/(\S+-\S+)/).forEach(function(x,i){if(x)su.appendChild(i%2&&x.length<17?crea('span',{'class':x.length>13?'ni ni-l':'ni'},x):d.createTextNode(x));});
  }
  function scrivi(el,testo){
    var o=nodi(el),n={},f=d.createDocumentFragment(),pila=[f],titolo=/\S-\S/.test(testo)&&!!el.closest('.t1,.t2,.t3');
    String(testo).split(PEZZI).forEach(function(p,i){
      var su=pila[pila.length-1],t,x;
      if(!p)return;
      if(i%2===0){parole(su,p,titolo);return;}
      t=/\w+/.exec(p)[0].toLowerCase();
      if(p.charAt(1)==='/'){if(pila.length>1&&su.nodeName.toLowerCase()===t)pila.pop();return;}
      n[t]=(n[t]||0)+1;
      x=o[t]&&o[t][n[t]-1]||d.createElement(t);
      if(t!=='br')x.textContent='';
      su.appendChild(x);
      if(t!=='br')pila.push(x);
    });
    el.textContent='';el.appendChild(f);
  }
  /* il contenuto di un elemento come lo vuole scrivi(): il testo con le etichette nude */
  function nudo(el){
    var s='';
    [].forEach.call(el.childNodes,function(x){
      var t=x.nodeName.toLowerCase();
      if(x.nodeType===3)s+=x.data;
      else if(x.nodeType===1)s+=t==='br'?'<br>':LECITE.test(t)?'<'+t+'>'+nudo(x)+'</'+t+'>':nudo(x);
    });
    return s;
  }
  function solo(v){return v.indexOf('<')<0?v:v.replace(/ *<br\s*\/?> */gi,' ').replace(TAGLI,'');}
  function voce(k,o){o=o||diz;return o&&ha(o,k)&&typeof o[k]==='string'?o[k]:null;}
  function riempi(s,val){return val?s.replace(/\{(\w+)\}/g,function(_,n){return ha(val,n)&&val[n]!=null?String(val[n]):'';}):s;}
  function t(k,it,val){
    var v=voce(k);
    return riempi(solo(v===null?(it==null?'':String(it)):v),val);
  }
  /* un elemento senza passare dall'HTML: crea('a',{href:'pezzo-7.html','class':'pc'},['Testo',altroElemento]) */
  function crea(tag,attr,figli){
    var e=d.createElement(tag),k;
    for(k in attr||{})if(attr[k]!=null&&attr[k]!==false)e.setAttribute(k,attr[k]===true?'':attr[k]);
    [].concat(figli==null?[]:figli).forEach(function(x){if(x!=null&&x!==false)e.appendChild(x.nodeType?x:d.createTextNode(x));});
    return e;
  }

  /* l'italiano della pagina si mette da parte prima di toccarlo (e prima che moto.js spezzi i titoli):
     tornando all'italiano si riscrive quello, negli stessi nodi */
  var ATT=[['data-i-aria','aria-label'],['data-i-alt','alt'],['data-i-placeholder','placeholder'],['data-i-title','title'],['data-i-content','content'],['data-i-wa','data-wa']];
  function ricorda(){
    if(w.Moto&&w.Moto.interi)w.Moto.interi();                             // un titolo diviso in lettere torna intero: si scrive nei nodi veri
    tutti('[data-i]').forEach(function(el){
      var o=TESTI.get(el),k=el.getAttribute('data-i');
      if(o&&(lingua!=='it'||o.k===k))return;
      nodi(el);o={k:k,it:nudo(el)};o.ora=o.it;TESTI.set(el,o);
    });
    ATT.forEach(function(p){tutti('['+p[0]+']').forEach(function(el){
      var o=VALORI.get(el);if(!o)VALORI.set(el,o={});
      if(!ha(o,p[1]))o[p[1]]=el.getAttribute(p[1]);
    });});
  }
  function testi(){
    root.lang=lingua;
    if(lingua==='ar')root.dir='rtl';else root.removeAttribute('dir');
    tutti('[data-i]').forEach(function(el){
      var o=TESTI.get(el),v=voce(el.getAttribute('data-i'));
      if(v===null)v=o.it;
      if(v===o.ora)return;
      o.ora=v;
      if(el.nodeName==='TITLE'||el.nodeName==='OPTION')el.textContent=solo(v);else scrivi(el,v);
    });
    ATT.forEach(function(p){tutti('['+p[0]+']').forEach(function(el){
      var v=voce(el.getAttribute(p[0]));
      v=v===null?VALORI.get(el)[p[1]]:solo(v);
      if(v==null)el.removeAttribute(p[1]);else if(el.getAttribute(p[1])!==v)el.setAttribute(p[1],v);
    });});
  }
  var FILE={};
  function dizionario(l){                                                 // l è già stato controllato con eLingua
    if(l==='it')return Promise.resolve(null);
    if(!ha(FILE,l)){
      FILE[l]=w.fetch(qui+'lingue/'+l+'.json'+(ver?'?v='+encodeURIComponent(ver):'')).then(function(r){if(!r.ok)throw new Error(l);return r.json();})
        .then(function(o){if(!o||typeof o!=='object'||Array.isArray(o))throw new Error(l);return o;});
      FILE[l]['catch'](function(){delete FILE[l];});                      // la prossima volta si riprova
    }
    return FILE[l];
  }

  /* ── prezzi ── */
  var FORMATI={};
  function formato(v){
    var k=lingua+v;if(ha(FORMATI,k))return FORMATI[k];
    /* se la lingua si parla nel paese della valuta si scrive come là ($397 in inglese, CHF 1’234 in tedesco), se no come nella lingua */
    var l=L[lingua][2],p=lingua+'-'+v.slice(0,2);
    try{if(lingua!=='it'&&v!=='EUR'&&new Intl.NumberFormat(p).resolvedOptions().locale===p)l=p;}catch(e){}
    return FORMATI[k]=new Intl.NumberFormat(l+'-u-nu-latn',{style:'currency',currency:v,minimumFractionDigits:0,maximumFractionDigits:0,useGrouping:lingua==='it'?'always':true});
  }
  function prezzo(euro){
    if(euro==null||euro===''||typeof euro==='boolean'||!isFinite(euro))return '';
    var s=formato(valuta).format(Math.round(euro*CAMBI[valuta]));
    if(lingua==='it')s=s.replace(/^(\D*\d)(\d{3})(?=\D*$)/,'$1.$2');       // i browser più vecchi scrivono 1800 €
    return s.replace(/ /g,'\u00a0');
  }
  function prezzi(){
    tutti('[data-eur]').forEach(function(el){var p=prezzo(el.getAttribute('data-eur'));if(p&&el.textContent!==p)el.textContent=p;});
    tutti('[data-paga-euro],[data-cambio]').forEach(function(el){el.hidden=valuta==='EUR';});
  }
  /* i cambi del giorno: risponde true se sono diversi da quelli già usati */
  var giorno=null;
  function cambi(){
    if(valuta==='EUR')return Promise.resolve(false);
    if(!giorno)giorno=(w.BL_RATES?Promise.resolve():import(new URL('../assets/rates.js',qui).href))
      .then(function(){return w.BL_RATES.getRates();})
      .then(function(r){
        var nuovi=false;
        VALUTE.forEach(function(v){
          var k=r[v]/RISERVA[v],largo=ha(MOSSE,v);
          if(v==='EUR'||!(k>=(largo?.5:.7)&&k<=(largo?4:1.3))||r[v]===CAMBI[v])return;
          CAMBI[v]=r[v];nuovi=true;
        });
        return nuovi;
      })['catch'](function(){giorno=null;return false;});                 // senza rete restano quelli di riserva
    return giorno;
  }

  /* ── WhatsApp ── */
  var whatsapp=/^[1-9]\d{7,14}$/.test(NUMERO)&&!/0{6}/.test(NUMERO)?NUMERO:'';
  function chat(){
    tutti('[data-wa]').forEach(function(a){
      var m=a.getAttribute('data-wa');
      a.hidden=!whatsapp;
      if(whatsapp)a.href='https://wa.me/'+whatsapp+(m?'?text='+encodeURIComponent(m):'');else a.removeAttribute('href');
    });
  }

  /* ── si scrive tutto e si avvisano le pagine ── */
  function chiama(fn){try{fn();}catch(e){w.setTimeout(function(){throw e;},0);}}      // l'errore di uno non ferma gli altri, ma si vede
  function avvisa(){
    ascolta.slice().forEach(chiama);
    try{d.dispatchEvent(new CustomEvent('bl:languagechange',{detail:{language:lingua,currency:valuta}}));}catch(e){}
  }
  function aggiorna(soloPrezzi){
    if(!soloPrezzi){ricorda();testi();}
    prezzi();chat();etichette();
    root.classList.remove('attesa','attesa-eur');
    pronto=true;avvisa();
  }
  function entro(p,ms){return Promise.race([p,new Promise(function(r){w.setTimeout(r,ms);})]);}

  /* La lingua cambia solo quando il suo file c'è davvero: testi, verso di lettura e prezzi vanno sempre insieme.
     Rispondono true a cosa fatta, false se non si può o se intanto ne è stata scelta un'altra. */
  function setLingua(l){
    if(!eLingua(l))return Promise.resolve(false);
    voluta=l;
    return dizionario(l).then(function(o){
      if(voluta!==l)return false;
      ricorda();diz=o;lingua=l;
      salva('bl_lang',l);risposto();aggiorna();
      return true;
    },function(){if(voluta===l)voluta=lingua;return false;});              // il file non arriva: resta quella di prima
  }
  function setValuta(v){
    if(!eValuta(v))return Promise.resolve(false);
    valuta=v;salva('bl_curr',v);risposto();
    var c=cambi(),fatto=false;
    c.then(function(nuovi){if(fatto&&nuovi&&valuta===v)aggiorna(true);});
    return entro(c,700).then(function(){
      if(valuta!==v)return false;
      fatto=true;aggiorna(true);return true;
    });
  }

  /* ══ LA SCELTA, in fondo al menu ══ un campo per cercare e un elenco: tastiera, dito e lettori di schermo */
  var bottoni=null,pannello,campo,lista,stato,modo='',righe=[],attuale=null,indietro=null;
  function nomi(l,tipo){
    var n=null;try{n=new Intl.DisplayNames([l],{type:tipo});}catch(e){}
    return function(k){try{return n&&n.of(k)||'';}catch(e){return '';}};
  }
  function grande(s,l){return s.charAt(0).toLocaleUpperCase(l)+s.slice(1);}
  function simbolo(v){
    if(v==='EUR')return '€ ';
    try{
      var s=new Intl.NumberFormat('en',{style:'currency',currency:v,currencyDisplay:'narrowSymbol'}).formatToParts(0).filter(function(x){return x.type==='currency';})[0].value;
      return s.length<3&&s!==v?s+' ':'';
    }catch(e){return '';}
  }
  /* per cercare: senza accenti e senza maiuscole */
  function piano(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ł/g,'l').replace(/ø/g,'o').replace(/ı/g,'i').replace(/ß/g,'ss').trim();}

  function etichette(){
    if(!bottoni)return;
    var l=lingua.toUpperCase(),v=simbolo(valuta)+valuta,n=nomi(L[lingua][2],'currency')(valuta);
    function metti(b,x,nome){
      var s=b.querySelector('span')||b;
      if(s.textContent!==x)s.textContent=x;
      b.setAttribute('aria-label',nome+', '+x);                       // quello che si vede sta anche nel nome letto ad alta voce
    }
    metti(bottoni.lang,l,t('picker_language_aria','Scegli lingua')+': '+L[lingua][1]);
    metti(bottoni.curr,v,t('picker_currency_aria','Scegli valuta')+(n?': '+grande(n,L[lingua][2]):''));
  }
  function attiva(r,segui){
    if(attuale)attuale.el.classList.remove('is-attiva');
    attuale=r||null;
    [campo,lista].forEach(function(x){if(r)x.setAttribute('aria-activedescendant',r.el.id);else x.removeAttribute('aria-activedescendant');});
    if(!r)return;
    r.el.classList.add('is-attiva');
    if(!segui)return;
    var a=r.el.offsetTop,b=a+r.el.offsetHeight,h=lista.clientHeight;
    if(segui==='centro')lista.scrollTop=a-(h-r.el.offsetHeight)/2;
    else if(a<lista.scrollTop)lista.scrollTop=a;
    else if(b>lista.scrollTop+h)lista.scrollTop=b-h;
  }
  function viste(){return righe.filter(function(r){return !r.el.hidden;});}
  function filtra(){
    var q=piano(campo.value),V;
    righe.forEach(function(r){r.el.hidden=!!q&&r.testo.indexOf(q)<0;});
    V=viste();
    stato.textContent=V.length?'':t('picker_empty','Nessun risultato');
    lista.scrollTop=0;
    attiva(V.filter(function(r){return r.k.toLowerCase()===q;})[0]||V[0],true);
  }
  function apri(m,tocco){
    var lang=m==='lang',l=L[lingua][2],tipo=lang?'language':'currency',locali=nomi(l,tipo),inglesi=nomi('en',tipo),ora=lang?lingua:valuta;
    var cerca=lang?t('picker_language_search','Cerca lingua…'):t('picker_currency_search','Cerca valuta…');
    var nome=lang?t('picker_language_aria','Scegli lingua'):t('picker_currency_aria','Scegli valuta');
    chiudi();
    modo=m;lista.textContent='';attuale=null;
    righe=(lang?Object.keys(L):VALUTE).map(function(k){
      var n=lang?L[k][1]:grande(locali(k)||k,l);
      var el=crea('div',{id:'pick-'+k,role:'option','class':'pick-row','aria-selected':k===ora?'true':'false'},[
        crea('span',{'class':'pick-name',lang:lang?k:null},n),crea('span',{'class':'pick-code'},k.toUpperCase())]);
      lista.appendChild(el);
      return {k:k,el:el,testo:piano([k,n,locali(k),inglesi(k),lang?'':simbolo(k)].join(' '))};
    });
    campo.value='';campo.placeholder=cerca;campo.setAttribute('aria-label',cerca.replace(/…$/,''));
    pannello.setAttribute('aria-label',nome);lista.setAttribute('aria-label',nome);pannello.setAttribute('data-mode',m);
    pannello.hidden=false;
    bottoni[m].classList.add('on');
    [bottoni[m],campo].forEach(function(x){x.setAttribute('aria-expanded','true');});
    misura();
    attiva(righe.filter(function(r){return r.k===ora;})[0],'centro');
    (tocco?lista:campo).focus({preventScroll:true});                      // col dito niente tastiera finché non si tocca il campo
    try{if(w.CloseWatcher){indietro=new w.CloseWatcher();indietro.onclose=function(){chiudi(true);};}}catch(e){}      // il tasto indietro di Android chiude l'elenco, non la pagina
  }
  function chiudi(fuoco){
    if(!modo)return;
    var b=bottoni[modo];modo='';
    if(fuoco)b.focus({preventScroll:true});
    pannello.hidden=true;
    b.classList.remove('on');
    [b,campo].forEach(function(x){x.setAttribute('aria-expanded','false');});
    stato.textContent='';lista.removeAttribute('aria-busy');
    if(indietro){indietro.destroy();indietro=null;}
  }
  function scegli(r){
    var m=modo;
    if(!r||!m)return;
    attiva(r);stato.textContent='';lista.setAttribute('aria-busy','true');
    (m==='lang'?setLingua(r.k):setValuta(r.k)).then(function(ok){
      if(modo!==m)return;
      if(ok){chiudi(true);return;}
      if(voluta!==lingua)return;                                          // ne è stata scelta un'altra, che sta arrivando
      lista.removeAttribute('aria-busy');
      stato.textContent=t('picker_error','Questa lingua adesso non si carica. Riprova tra poco.');
    });
  }
  /* la tastiera del telefono copre il fondo dello schermo: l'elenco le sta sopra */
  function misura(){
    var v=w.visualViewport;
    if(!modo||!v||v.scale>1.02)return;
    pannello.style.setProperty('--tasti',Math.max(0,Math.round(w.innerHeight-v.height-v.offsetTop))+'px');
    pannello.style.setProperty('--vista',Math.round(v.height)+'px');
  }
  function tasti(e){
    if(!modo||e.isComposing||e.defaultPrevented)return;
    var k=e.key,V,i;
    if(k==='Escape'){e.preventDefault();e.stopPropagation();chiudi(true);return;}      // chiude l'elenco, non il menu
    if(!pannello.contains(e.target)||e.ctrlKey||e.metaKey||e.altKey)return;
    if(k==='Tab'){chiudi(true);return;}                                   // il fuoco torna al pulsante e il Tab prosegue da lì
    if(k==='Enter'||(k===' '&&e.target!==campo)){e.preventDefault();scegli(attuale);return;}
    if(k==='ArrowDown'||k==='ArrowUp'||k==='PageDown'||k==='PageUp'||((k==='Home'||k==='End')&&(e.target!==campo||!campo.value))){
      e.preventDefault();
      V=viste();i=V.indexOf(attuale);
      if(!V.length)return;
      i=k==='Home'?0:k==='End'?V.length-1:k==='ArrowDown'?(i+1)%V.length:k==='ArrowUp'?(i>0?i:V.length)-1:
        k==='PageDown'?Math.min(V.length-1,i+7):Math.max(0,i-7);
      attiva(V[i],true);return;
    }
    if(e.target!==campo&&k.length===1)campo.focus({preventScroll:true});   // si comincia a scrivere: la lettera finisce nel campo
  }
  function riga(e){var el=e.target.closest&&e.target.closest('.pick-row');return el?righe.filter(function(r){return r.el===el;})[0]:null;}
  function prepara(){
    var B={lang:d.getElementById('langBtn'),curr:d.getElementById('currBtn')};
    pannello=d.getElementById('pickerPanel');campo=d.getElementById('pickerSearch');lista=d.getElementById('pickerList');
    if(!B.lang||!B.curr||!pannello||!campo||!lista)return;
    bottoni=B;
    function attr(el,o){for(var k in o)el.setAttribute(k,o[k]);}
    ['lang','curr'].forEach(function(m){
      attr(B[m],{'aria-haspopup':'dialog','aria-expanded':'false','aria-controls':'pickerPanel'});
      B[m].addEventListener('click',function(e){
        if(modo===m)chiudi(true);else apri(m,e.pointerType==='touch'||w.matchMedia('(hover: none)').matches);
      });
    });
    attr(pannello,{role:'dialog','data-lenis-prevent':''});
    attr(campo,{type:'text',role:'combobox','aria-expanded':'false','aria-controls':'pickerList','aria-autocomplete':'list',
      autocomplete:'off',autocapitalize:'none',autocorrect:'off',spellcheck:'false',inputmode:'search',enterkeyhint:'done'});
    attr(lista,{role:'listbox',tabindex:'-1','data-lenis-prevent':''});
    stato=pannello.appendChild(crea('p',{'class':'pick-empty',role:'status'}));
    campo.addEventListener('input',filtra);
    lista.addEventListener('click',function(e){scegli(riga(e));});
    lista.addEventListener('mousemove',function(e){var r=riga(e);if(r&&r!==attuale)attiva(r);});
    d.addEventListener('keydown',tasti,true);
    d.addEventListener('click',function(e){if(modo&&!pannello.contains(e.target)&&!bottoni[modo].contains(e.target))chiudi();});
    if(w.visualViewport)['resize','scroll'].forEach(function(x){w.visualViewport.addEventListener(x,misura);});
    w.addEventListener('pagehide',function(){chiudi();});
  }

  /* ══ LA PRIMA VISITA con un browser in un'altra lingua ══ una finestra piccola, una volta sola, con la lingua e la valuta di chi legge.
     Non chiede la posizione a nessuno: guarda le lingue del browser e il fuso orario, che restano qui. */
  var FUSI={USD:'New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Boise|Indiana|Kentucky|North_Dakota|Honolulu|Puerto_Rico',
    CAD:'Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Montreal|Moncton',GBP:'London|Belfast|Jersey|Guernsey|Isle_of_Man',
    CHF:'Zurich|Vaduz',JPY:'Tokyo',CNY:'Shanghai|Urumqi',AUD:'Australia',NZD:'Auckland',SEK:'Stockholm',NOK:'Oslo',DKK:'Copenhagen',
    PLN:'Warsaw',CZK:'Prague',HUF:'Budapest',RON:'Bucharest',TRY:'Istanbul',UAH:'Kyiv|Kiev',AED:'Dubai',SAR:'Riyadh',QAR:'Qatar',
    RUB:'Moscow|Kaliningrad|Samara|Yekaterinburg|Omsk|Novosibirsk|Krasnoyarsk|Irkutsk|Yakutsk|Vladivostok|Volgograd',
    KWD:'Kuwait',BHD:'Bahrain',ILS:'Jerusalem|Tel_Aviv',INR:'Kolkata|Calcutta',IDR:'Jakarta|Makassar',MYR:'Kuala_Lumpur|Kuching',
    SGD:'Singapore',HKD:'Hong_Kong',TWD:'Taipei',KRW:'Seoul',THB:'Bangkok',PHP:'Manila',VND:'Ho_Chi_Minh|Saigon',ZAR:'Johannesburg',
    EGP:'Cairo',MAD:'Casablanca',BRL:'Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Cuiaba|Campo_Grande',MXN:'Mexico_City|Monterrey|Tijuana|Cancun|Merida',
    ARS:'Argentina|Buenos_Aires',CLP:'Santiago',COP:'Bogota',PEN:'Lima'};
  var proposta=null;
  function delBrowser(){
    var N=w.navigator,A=N.languages&&N.languages.length?N.languages:[N.language||'it'],i,x;
    for(i=0;i<A.length;i++){
      x=String(A[i]).toLowerCase().split('-')[0];
      if(x==='nb'||x==='nn')x='no';
      if(eLingua(x))return x;
    }
    return 'en';
  }
  function delFuso(){
    var z='',v;
    try{z=new Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch(e){}
    for(v in FUSI)if(new RegExp('(^|/)('+FUSI[v]+')(/|$)').test(z))return v;
    return 'EUR';
  }
  function ferma(si){
    var x=w.Moto&&w.Moto.lenis;
    if(x&&!si)x.start();
    root.classList.toggle('is-locked',si);
    if(x&&si)x.stop();
  }
  function via(){
    var p=proposta;if(!p)return;
    proposta=null;if(p.open)p.close();
    p.remove();ferma(false);
  }
  function risposto(){salva('bl_region_set','1');via();}
  function proponi(){
    if(legge('bl_region_set')||legge('bl_lang')||legge('bl_curr'))return;
    if(/bot\b|crawl|spider|inspection|lighthouse/i.test(w.navigator.userAgent))return;      // i motori di ricerca leggono la pagina, non rispondono
    if(!salva('bl_prova','1'))return;                                     // memoria bloccata: la domanda tornerebbe a ogni pagina
    try{w.localStorage.removeItem('bl_prova');}catch(e){}
    var l=delBrowser(),v=delFuso();
    if(l==='it')return;
    dizionario(l).then(function mostra(o){
      var frase=voce(v==='EUR'?'picker_proposta':'picker_proposta_valuta',o),si=voce('picker_proposta_si',o),no=voce('picker_proposta_no',o),p,fuori=false;
      if(!frase||!si||!no||proposta||legge('bl_region_set'))return;
      if(/\b(intro-on|mn-lock|is-locked)\b/.test(root.className)){w.setTimeout(function(){mostra(o);},600);return;}      // prima finisce quello che c'è sopra
      p=crea('dialog',{'class':'proposta','aria-labelledby':'proposta-dice',tabindex:'-1',autofocus:true,'data-lenis-prevent':'',lang:l,dir:l==='ar'?'rtl':'ltr'},[
        crea('p',{id:'proposta-dice'},riempi(solo(frase),{valuta:v})),
        crea('button',{type:'button','class':'barra'},[crea('span',{},solo(si)),crea('span',{'class':'n'},L[l][1]+(v==='EUR'?'':' · '+v))]),
        crea('button',{type:'button','class':'vai'},solo(no))]);
      if(typeof p.showModal!=='function')return;                          // un browser che non sa fare le finestre: la lingua si sceglie dal menu
      proposta=p;
      p.children[1].addEventListener('click',function(){risposto();setLingua(l);if(v!=='EUR')setValuta(v);});
      p.children[2].addEventListener('click',risposto);
      p.addEventListener('pointerdown',function(e){fuori=e.target===p;});
      p.addEventListener('click',function(e){                             // un tocco fuori dalla finestra vale «no, grazie»
        var r=p.getBoundingClientRect();
        if(fuori&&e.target===p&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))risposto();
      });
      p.addEventListener('close',function(){if(proposta===p)risposto();});      // Esc
      d.body.appendChild(p);p.showModal();p.focus({preventScroll:true});ferma(true);
    },function(){});
  }

  function avvio(){
    ricorda();chat();prepara();
    var l=legge('bl_lang'),v=legge('bl_curr'),c,parole;
    if(eValuta(v))valuta=v;
    if(!eLingua(l))l='it';
    if(l==='it'&&valuta==='EUR'){
      root.classList.remove('attesa','attesa-eur');pronto=true;avvisa();      // le etichette di lingua e valuta sono già scritte nella pagina
      if(d.readyState==='complete')w.setTimeout(proponi,900);else w.addEventListener('load',function(){w.setTimeout(proponi,900);},{once:true});
      return;
    }
    voluta=l;
    parole=dizionario(l).then(function(o){
      if(voluta!==l)return;
      ricorda();diz=o;lingua=l;if(pronto)aggiorna();
    },function(){if(voluta===l)voluta='it';});
    c=cambi();
    c.then(function(nuovi){if(pronto&&nuovi)aggiorna(true);});
    /* prima.js tiene nascosti i testi per 1,2 secondi dall'inizio della pagina: allo scadere si va avanti con quello che c'è */
    entro(Promise.all([parole,c]),Math.max(250,1200-(w.performance?w.performance.now():0))).then(function(){if(!pronto)aggiorna();});
  }
  /* si torna indietro su una pagina rimasta in memoria: se intanto la scelta è cambiata, si riallinea */
  w.addEventListener('pageshow',function(e){
    if(!e.persisted)return;
    var l=legge('bl_lang'),v=legge('bl_curr');
    if(eValuta(v)&&v!==valuta)setValuta(v);
    if(eLingua(l)&&l!==lingua)setLingua(l);
    if(legge('bl_region_set'))via();
  });

  var Sito={
    lingue:Object.keys(L),valute:VALUTE.slice(),whatsapp:whatsapp,
    t:t,prezzo:function(e){return prezzo(e);},scrivi:scrivi,crea:crea,
    quando:function(fn){if(typeof fn!=='function')return;ascolta.push(fn);if(pronto)chiama(fn);},
    setLingua:setLingua,setValuta:setValuta
  };
  Object.defineProperty(Sito,'lingua',{enumerable:true,get:function(){return lingua;}});
  Object.defineProperty(Sito,'valuta',{enumerable:true,get:function(){return valuta;}});
  w.Sito=Object.freeze(Sito);
  w.fmt=Sito.prezzo;                                                      // ponte: si toglie quando nessuno lo usa più

  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',avvio,{once:true});else avvio();
})();
