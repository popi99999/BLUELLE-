/* Bluèlle — LA COLLEZIONE
   L'armadio: i capi disponibili appesi a una sola stampella, scorrono con lo scroll nativo
   (scroll-snap), quello al centro si accende, gli altri restano in penombra e dondolano
   quando li muovi (una molla per tutto l'armadio, solo transform e opacità, e solo per i
   capi visibili). Sotto, tutti i pezzi in griglia con filtri, ordinamento e scheda rapida. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement,body=d.body;
  var $=function(s,r){return (r||d).querySelector(s);};
  var $$=function(s,r){return Array.prototype.slice.call((r||d).querySelectorAll(s));};
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var RM=w.matchMedia('(prefers-reduced-motion: reduce)');
  var FINE=w.matchMedia('(hover:hover) and (pointer:fine)');
  var LIVE='https://popi99999.github.io/BLUELLE-/';
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var fmt=function(n){return Number(n).toLocaleString('it-IT')+' €';};
  var cap=function(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);};
  var pad2=function(n){return (n<10?'0':'')+n;};

  /* ── catalogo ── */
  var DATA=JSON.parse($('#catalog').textContent);
  var BY={};DATA.forEach(function(p){BY[p.id]=p;});
  var CAT_ORDER=['Maglieria','Tshirt','Felpe','Polo','Pantaloni','Giacche'];
  var CAT_LABEL={all:'Tutto',Maglieria:'Maglieria',Tshirt:'T-shirt',Felpe:'Felpe',Polo:'Polo',Pantaloni:'Pantaloni',Giacche:'Giacche'};
  var SIZE_ORDER=['XXS','XS','S','M','L','XL','XXL'];
  // stesse regole del sito (catOf in app.js)
  function catOf(p){
    var n=(p.full||p.name||'').toLowerCase();
    if(/cardigan|maglion|maglia|felpa|hoodie/.test(n)&&/felpa|hoodie/.test(n))return 'Felpe';
    if(/cardigan|maglion|maglia/.test(n))return 'Maglieria';
    if(/felpa|hoodie/.test(n))return 'Felpe';
    if(/jeans|pantalon|tuta/.test(n))return 'Pantaloni';
    if(/polo/.test(n))return 'Polo';
    if(/windbreaker|giacca|jacket/.test(n))return 'Giacche';
    return 'Tshirt';
  }
  DATA.forEach(function(p){p.cat=catOf(p);});

  var st={cat:'all',brands:[],sizes:[],avail:false,sort:'feat'};
  function has(a,v){return a.indexOf(v)>-1;}
  function match(p,ignoreCat){
    if(!ignoreCat&&st.cat!=='all'&&p.cat!==st.cat)return false;
    if(st.brands.length&&!has(st.brands,p.brand))return false;
    if(st.sizes.length&&!has(st.sizes,p.sz))return false;
    if(st.avail&&p.sold)return false;
    return true;
  }

  /* ── toast e borsa (anteprima) ── */
  var toastEl=$('#toast'),toastT=0;
  function toast(msg){
    toastEl.textContent=msg;toastEl.classList.add('is-on');
    clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-on');},3200);
  }
  var inBag=false;
  try{inBag=sessionStorage.getItem('bl-bag')==='100';}catch(e){}
  if(inBag)$('#bagN').classList.add('is-on');
  $('.pp-bag').addEventListener('click',function(){
    toast(inBag?'Nella borsa: Polo GG Jacquard · 340 €.':'La borsa è vuota.');
  });

  /* ── apertura: titolo lettera per lettera, numeri ── */
  $$('[data-split]').forEach(function(el){
    var words=el.textContent.trim().split(/\s+/),i=0;
    el.setAttribute('aria-label',words.join(' '));
    el.innerHTML=words.map(function(wd){
      return '<span class="w" aria-hidden="true">'+Array.prototype.map.call(wd,function(ch){
        return '<span class="c" style="--i:'+(i++)+'">'+esc(ch)+'</span>';
      }).join('')+'</span>';
    }).join(' ');
  });
  var splitIn=function(){$$('[data-split]').forEach(function(el){el.classList.add('is-in');});};
  if(RM.matches)splitIn();
  else{
    var splitDone=false,go=function(){if(splitDone)return;splitDone=true;requestAnimationFrame(function(){requestAnimationFrame(splitIn);});};
    if(d.fonts&&d.fonts.ready)d.fonts.ready.then(go);
    setTimeout(go,700);
  }
  $('#nAvail').textContent=DATA.filter(function(p){return !p.sold;}).length;
  $('#nSold').textContent=DATA.filter(function(p){return p.sold;}).length;

  /* ── menu: pieno quando scorri, si nasconde scendendo, torna risalendo ── */
  var hero=$('.cl-hero'),heroEnd=0,lastY=w.scrollY,navTick=false;
  function measureHero(){heroEnd=hero.offsetTop+hero.offsetHeight;}
  function onPageScroll(){
    navTick=false;
    var y=w.scrollY;
    body.classList.toggle('is-solid',y>8);
    if(y<heroEnd){body.classList.remove('nav-up');lastY=y;return;}
    if(y>lastY+6){body.classList.add('nav-up');lastY=y;}
    else if(y<lastY-6){body.classList.remove('nav-up');lastY=y;}
  }
  w.addEventListener('scroll',function(){if(!navTick){navTick=true;requestAnimationFrame(onPageScroll);}},{passive:true});

  /* ═════════ L'ARMADIO ═════════ */
  var rail=$('#rail'),info=$('#railInfo'),prevB=$('#railPrev'),nextB=$('#railNext');
  var riBrand=$('.ri-brand',info),riName=$('.ri-name',info),riMeta=$('.ri-meta',info),riNow=$('.ri-now',info),riOrig=$('.ri-orig',info),riOff=$('.ri-off',info),riCta=$('#railOpen');
  var R=[],pieces=[],slotW=1,trackW=1,act=-1,live=[];
  var HOOK='<svg class="hook" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M3 11.5V10.2C3 5.2 13 5.2 13 10.2"/></svg>';
  // ogni capo dondola un po' a modo suo
  var VAR=[1,.86,1.12,.94,1.06,.9,1.15,.97,.88,1.08];
  var ang=0,angV=0,vel=0,lastX=0,lastT=0,loop=0,idle=true;
  var K=3.2,MAXA=6.5,STIFF=118,DAMP=8.6;

  function buildRail(){
    R=DATA.filter(function(p){return !p.sold&&match(p);});
    $('#railTot').textContent=pad2(R.length);
    rail.classList.toggle('is-empty',!R.length);
    if(!R.length){
      rail.innerHTML='<li class="rail-empty">Nessun pezzo disponibile con questi filtri.</li>';
      pieces=[];live=[];act=-1;
      info.hidden=true;$('.rail-nav').hidden=true;
      return;
    }
    info.hidden=false;$('.rail-nav').hidden=false;
    rail.innerHTML=R.map(function(p,i){
      return '<li class="rail-it"><button class="rail-piece" type="button" tabindex="-1" data-i="'+i+'" aria-label="'+esc(p.brand+', '+p.name+', '+fmt(p.price))+'">'+HOOK+
        '<img src="media/c/'+p.img[0]+'" alt="" width="720" height="960" decoding="async" draggable="false"'+(i<5?'':' loading="lazy"')+'></button></li>';
    }).join('');
    pieces=$$('.rail-piece',rail);live=[];act=-1;
    rail.scrollLeft=0;lastX=0;
    measureRail();
    setActive(0,true);
    paint(0);
  }
  function measureRail(){
    var it=rail.querySelector('.rail-it');
    if(!it)return;
    slotW=it.offsetWidth||1;trackW=rail.clientWidth||1;
  }
  function paint(p){
    if(!pieces.length)return;
    var half=trackW/2/slotW+1.1;
    var lo=Math.max(0,Math.floor(p-half)),hi=Math.min(pieces.length-1,Math.ceil(p+half));
    var next=[];
    for(var j=0;j<live.length;j++){
      var k0=live[j];
      if(k0<lo||k0>hi){var o=pieces[k0];o.style.transform='';o.style.opacity='';o.classList.remove('is-live');}
    }
    for(var k=lo;k<=hi;k++){
      var el=pieces[k],dd=Math.min(1,Math.abs(k-p)),e=dd*dd*(3-2*dd);
      var a=ang*VAR[k%VAR.length];
      el.style.transform='rotate('+a.toFixed(2)+'deg) scale('+(1-.08*e).toFixed(4)+')';
      el.style.opacity=(1-.58*e).toFixed(3);
      if(!el.classList.contains('is-live'))el.classList.add('is-live');
      next.push(k);
    }
    live=next;
  }
  function kick(){
    if(loop)return;
    if(idle){lastT=0;}
    loop=requestAnimationFrame(frame);
  }
  function frame(t){
    loop=0;
    var x=rail.scrollLeft;
    var dt=lastT?Math.min(50,Math.max(8,t-lastT)):16;
    lastT=t;
    var dx=x-lastX;lastX=x;
    vel=vel*.55+(dx/dt)*.45;
    var p=x/slotW;
    var i=clamp(Math.round(p),0,R.length-1);
    if(i!==act)setActive(i);
    var moving=Math.abs(dx)>.05;
    if(!RM.matches){
      var target=clamp(-vel*K,-MAXA,MAXA),s=dt/1000;
      angV+=(STIFF*(target-ang)-DAMP*angV)*s;
      ang+=angV*s;
    }else{ang=0;angV=0;}
    paint(p);
    if(moving||Math.abs(ang)>.015||Math.abs(angV)>.05){idle=false;loop=requestAnimationFrame(frame);}
    else{idle=true;vel=0;if(ang!==0){ang=0;angV=0;paint(p);}}
  }
  rail.addEventListener('scroll',kick,{passive:true});

  var infoT=0;
  function fillInfo(p){
    riBrand.innerHTML=esc(p.brand)+(p.isNew?'<span class="tag tag-new">Nuovo arrivo</span>':'');
    riName.textContent=p.name;
    riMeta.textContent='Taglia '+p.sz+' · '+p.cond;
    riNow.textContent=fmt(p.price);
    var off=p.orig>p.price;
    riOrig.textContent=off?fmt(p.orig):'';
    riOff.textContent=off?'−'+Math.round((1-p.price/p.orig)*100)+'%':'';
    riCta.textContent=p.href?'Apri la scheda':'Scopri il pezzo';
  }
  function setActive(i,now){
    if(act>-1&&pieces[act])pieces[act].removeAttribute('aria-current');
    act=i;
    if(pieces[i])pieces[i].setAttribute('aria-current','true');
    $('#railNow').textContent=pad2(i+1);
    prevB.disabled=i<=0;nextB.disabled=i>=R.length-1;
    if(now){clearTimeout(infoT);infoT=0;info.classList.remove('is-out');fillInfo(R[i]);return;}
    if(infoT)return;
    info.classList.add('is-out');
    infoT=setTimeout(function(){infoT=0;if(R[act])fillInfo(R[act]);info.classList.remove('is-out');},170);
  }
  function goTo(i,instant){
    if(!R.length)return;
    i=clamp(i,0,R.length-1);
    rail.scrollTo({left:i*slotW,behavior:(instant||RM.matches)?'auto':'smooth'});
  }
  function openItem(p,opener){
    if(!p)return;
    if(p.href){w.location.href=p.href;return;}
    openQV(p,opener);
  }
  prevB.addEventListener('click',function(){goTo(act-1);});
  nextB.addEventListener('click',function(){goTo(act+1);});
  riCta.addEventListener('click',function(){openItem(R[act],riCta);});
  rail.addEventListener('keydown',function(e){
    if(e.key==='ArrowRight'){e.preventDefault();goTo(act+1);}
    else if(e.key==='ArrowLeft'){e.preventDefault();goTo(act-1);}
    else if(e.key==='Home'){e.preventDefault();goTo(0);}
    else if(e.key==='End'){e.preventDefault();goTo(R.length-1);}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();openItem(R[act],rail);}
  });

  // trascinare col mouse (il dito usa lo scroll nativo)
  var drag=null,suppress=false,dragEndT=0;
  rail.addEventListener('pointerdown',function(e){
    if(e.pointerType!=='mouse'||e.button!==0||!R.length)return;
    drag={id:e.pointerId,x:e.clientX,sl:rail.scrollLeft,moved:false,lx:e.clientX,lt:e.timeStamp,v:0};
  });
  w.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var dx=e.clientX-drag.x;
    if(!drag.moved){
      if(Math.abs(dx)<6)return;
      drag.moved=true;clearTimeout(dragEndT);rail.classList.add('is-drag');
    }
    rail.scrollLeft=drag.sl-dx;
    var dt=e.timeStamp-drag.lt;
    if(dt>0)drag.v=drag.v*.3+((drag.lx-e.clientX)/dt)*.7;
    drag.lx=e.clientX;drag.lt=e.timeStamp;
  });
  function endDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    var g=drag;drag=null;
    if(!g.moved)return;
    suppress=true;setTimeout(function(){suppress=false;},60);
    var proj=rail.scrollLeft+clamp(g.v,-4,4)*240;
    var i=clamp(Math.round(proj/slotW),0,R.length-1);
    rail.scrollTo({left:i*slotW,behavior:RM.matches?'auto':'smooth'});
    // lo snap torna quando il binario si è fermato sul pezzo
    var settle=function(){if(Math.abs(rail.scrollLeft-i*slotW)<1||!dragEndT){rail.classList.remove('is-drag');}};
    clearTimeout(dragEndT);
    dragEndT=setTimeout(function(){dragEndT=0;settle();},700);
    if('onscrollend' in w)rail.addEventListener('scrollend',function once(){rail.removeEventListener('scrollend',once);clearTimeout(dragEndT);dragEndT=0;rail.classList.remove('is-drag');});
  }
  w.addEventListener('pointerup',endDrag);
  w.addEventListener('pointercancel',endDrag);

  rail.addEventListener('click',function(e){
    if(suppress){e.preventDefault();e.stopPropagation();return;}
    var b=e.target.closest('.rail-piece');
    if(!b)return;
    var i=+b.getAttribute('data-i');
    if(i===act&&Math.abs(rail.scrollLeft-i*slotW)<slotW*.3)openItem(R[i],b);
    else goTo(i);
  },true);

  /* ═════════ TUTTI I PEZZI ═════════ */
  var grid=$('#grid'),io=null;
  function card(p,hov){
    var b=hov&&p.img[1];
    var href=p.href||('#p'+p.id);
    var tag=p.isNew?'<span class="tag tag-new">Nuovo arrivo</span>':p.sold?'<span class="tag tag-sold">Venduto</span>':'';
    return '<li><a class="card'+(p.sold?' is-sold':'')+(b?'':' no-b')+'" href="'+href+'" data-id="'+p.id+'">'+
      '<span class="card-fig"><img class="a" src="media/c/'+p.img[0]+'" alt="'+esc(p.brand+', '+p.name)+'" width="720" height="960" loading="lazy" decoding="async">'+
      (b?'<img class="b" src="media/c/'+p.img[1]+'" alt="" width="720" height="960" loading="lazy" decoding="async">':'')+tag+'</span>'+
      '<span class="card-meta"><span class="c-brand">'+esc(p.brand)+'</span><span class="c-name">'+esc(p.name)+'</span>'+
      '<span class="c-meta">Taglia '+esc(p.sz)+' · '+esc(p.cond)+'</span>'+
      '<span class="c-price">'+fmt(p.price)+(p.orig>p.price?' <s>'+fmt(p.orig)+'</s>':'')+'</span></span></a></li>';
  }
  function buildGrid(){
    var L=DATA.filter(function(p){return match(p);});
    var by=function(a,b){return st.sort==='asc'?a.price-b.price:st.sort==='desc'?b.price-a.price:0;};
    var av=L.filter(function(p){return !p.sold;}),so=L.filter(function(p){return p.sold;});
    if(st.sort!=='feat'){av.sort(by);so.sort(by);}
    L=av.concat(so);
    var hov=FINE.matches;
    grid.innerHTML=L.map(function(p){return card(p,hov);}).join('');
    $('#grCount').textContent=L.length===1?'1 pezzo':L.length+' pezzi';
    $('#grEmpty').hidden=L.length>0;
    var cards=$$('.card',grid);
    if(RM.matches||!('IntersectionObserver' in w)){cards.forEach(function(c){c.classList.add('is-in');});return;}
    if(io)io.disconnect();
    io=new IntersectionObserver(function(ents){
      var n=0;
      ents.forEach(function(en){
        if(!en.isIntersecting)return;
        var c=en.target;c.style.transitionDelay=(Math.min(n++,5)*70)+'ms';c.classList.add('is-in');
        io.unobserve(c);
      });
    },{rootMargin:'0px 0px -6% 0px',threshold:.08});
    cards.forEach(function(c){io.observe(c);});
  }
  grid.addEventListener('click',function(e){
    var a=e.target.closest('.card');
    if(!a)return;
    var p=BY[+a.getAttribute('data-id')];
    if(!p||p.href)return;
    e.preventDefault();
    openQV(p,a);
  });
  $('#sortSel').addEventListener('change',function(e){st.sort=e.target.value;buildGrid();});

  /* ── categorie e filtri ── */
  var cats=$('#cats');
  function buildChips(){
    var base=DATA.filter(function(p){return match(p,true);}),cnt={};
    base.forEach(function(p){cnt[p.cat]=(cnt[p.cat]||0)+1;});
    var list=['all'].concat(CAT_ORDER.filter(function(c){return DATA.some(function(p){return p.cat===c;});}));
    cats.innerHTML=list.map(function(c){
      return '<button class="chip" type="button" role="tab" data-cat="'+c+'" aria-selected="'+(st.cat===c)+'">'+CAT_LABEL[c]+' <small>'+(c==='all'?base.length:(cnt[c]||0))+'</small></button>';
    }).join('');
  }
  function centerChip(){
    var c=cats.querySelector('[aria-selected="true"]');
    if(!c)return;
    cats.scrollTo({left:c.offsetLeft-cats.clientWidth/2+c.offsetWidth/2,behavior:RM.matches?'auto':'smooth'});
  }
  var filtersEl=$('#filters'),railSec=$('.rail');
  function apply(toTop){
    // se eri già più giù, torna all'armadio per vedere subito il risultato
    // (prima di ricostruire, così la pagina non si accorcia sotto i piedi)
    if(toTop){
      var target=Math.max(0,railSec.offsetTop-filtersEl.offsetHeight-$('#nav').offsetHeight);
      if(w.scrollY>target+2)w.scrollTo({top:target,behavior:'auto'});
    }
    buildChips();buildRail();buildGrid();
    var on=st.brands.length+st.sizes.length+(st.avail?1:0);
    $('#fBadge').hidden=!on;
    $$('#fBrand button,#fSize button').forEach(function(b){
      var v=b.getAttribute('data-v'),isB=b.parentNode.id==='fBrand';
      b.setAttribute('aria-pressed',has(isB?st.brands:st.sizes,v)?'true':'false');
    });
    $('#fAvail').checked=st.avail;
  }
  cats.addEventListener('click',function(e){
    var b=e.target.closest('.chip');
    if(!b)return;
    st.cat=b.getAttribute('data-cat');
    apply(true);centerChip();
  });
  (function(){
    var brands=[];DATA.forEach(function(p){if(!has(brands,p.brand))brands.push(p.brand);});
    var sizes=[];DATA.forEach(function(p){if(p.sz&&!has(sizes,p.sz))sizes.push(p.sz);});
    sizes.sort(function(a,b){var ia=SIZE_ORDER.indexOf(a),ib=SIZE_ORDER.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib);});
    $('#fBrand').innerHTML=brands.map(function(b){return '<button type="button" data-v="'+esc(b)+'" aria-pressed="false">'+esc(b)+'</button>';}).join('');
    $('#fSize').innerHTML=sizes.map(function(s){return '<button type="button" data-v="'+esc(s)+'" aria-pressed="false">'+esc(s)+'</button>';}).join('');
  })();
  $('#fs').addEventListener('click',function(e){
    var b=e.target.closest('.fs-chips button');
    if(!b)return;
    var arr=b.parentNode.id==='fBrand'?st.brands:st.sizes,v=b.getAttribute('data-v'),i=arr.indexOf(v);
    if(i>-1)arr.splice(i,1);else arr.push(v);
    apply(false);
  });
  $('#fAvail').addEventListener('change',function(e){st.avail=e.target.checked;apply(false);});
  $('#fReset').addEventListener('click',function(){st.brands=[];st.sizes=[];st.avail=false;apply(false);});
  $('#grReset').addEventListener('click',function(){st.cat='all';st.brands=[];st.sizes=[];st.avail=false;apply(true);centerChip();});
  $('#fOpen').addEventListener('click',function(e){showDialog($('#fs'),e.currentTarget);});

  /* ═════════ SCHEDA RAPIDA ═════════ */
  var qv=$('#qv'),qvTrack=$('#qvTrack'),qvDots=$('#qvDots'),qvScroll=$('.qv-scroll',qv),qvBuy=$('#qvBuy');
  function openQV(p,opener){
    $('#qvBrand').textContent=p.brand;
    $('#qvName').textContent=p.name;
    $('#qvPrice').textContent=fmt(p.price);
    var off=p.orig>p.price;
    $('#qvOrig').textContent=off?fmt(p.orig):'';
    $('#qvSave').textContent=off?'−'+Math.round((1-p.price/p.orig)*100)+'%':'';
    $('#qvDesc').textContent=p.desc||'';
    var rows=[['Marca',p.brand],['Taglia',p.sz],['Colore',cap(p.color)],['Vestibilità',p.fit],['Condizione',p.cond],['Autenticazione','IRIS + controllo manuale']];
    $('#qvSpecs').innerHTML=rows.filter(function(r){return r[1];}).map(function(r){return '<div class="mspec"><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>';}).join('');
    qvTrack.innerHTML=p.img.map(function(f,i){
      return '<li><img src="media/c/'+f+'" alt="'+(i?'':esc(p.brand+', '+p.name))+'" decoding="async"'+(i>1?' loading="lazy"':'')+'></li>';
    }).join('');
    qvDots.innerHTML=p.img.length>1?p.img.map(function(_,i){return '<i'+(i?'':' class="is-on"')+'></i>';}).join(''):'';
    if(p.sold){
      qvBuy.classList.add('is-off');qvBuy.textContent='Venduto';qvBuy.removeAttribute('href');qvBuy.setAttribute('aria-disabled','true');
    }else{
      qvBuy.classList.remove('is-off');qvBuy.textContent='Acquista sul sito';qvBuy.href=LIVE+'collezione.html#p'+p.id;qvBuy.removeAttribute('aria-disabled');
    }
    showDialog(qv,opener);
    qvTrack.scrollLeft=0;qvScroll.scrollTop=0;
  }
  var dotT=0;
  qvTrack.addEventListener('scroll',function(){
    if(dotT)return;
    dotT=requestAnimationFrame(function(){
      dotT=0;
      var i=Math.round(qvTrack.scrollLeft/(qvTrack.clientWidth||1));
      $$('i',qvDots).forEach(function(dot,k){dot.classList.toggle('is-on',k===i);});
    });
  },{passive:true});

  /* ── finestre (scheda e filtri): apri, chiudi, focus ── */
  var openDlg=null,lastFocus=null,hideT=0;
  function showDialog(el,opener){
    if(openDlg&&openDlg!==el)closeDialog(true);
    lastFocus=opener||d.activeElement;
    clearTimeout(hideT);
    el.hidden=false;
    void el.offsetWidth;
    el.classList.add('is-open');
    root.classList.add('is-locked');
    openDlg=el;
    setTimeout(function(){var pn=$('.qv-panel,.fs-panel',el);if(pn)pn.focus({preventScroll:true});},80);
  }
  function closeDialog(silent){
    var el=openDlg;
    if(!el)return;
    openDlg=null;
    el.classList.remove('is-open');
    root.classList.remove('is-locked');
    hideT=setTimeout(function(){if(!el.classList.contains('is-open'))el.hidden=true;},560);
    if(!silent&&lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
  }
  $$('[data-close]').forEach(function(b){b.addEventListener('click',function(){closeDialog();});});
  d.addEventListener('keydown',function(e){
    if(!openDlg)return;
    if(e.key==='Escape'){e.preventDefault();closeDialog();return;}
    if(e.key==='Tab'){
      var f=$$('a[href],button:not([disabled]),select,input,[tabindex]:not([tabindex="-1"])',openDlg).filter(function(x){return x.offsetParent!==null;});
      if(!f.length)return;
      var first=f[0],last=f[f.length-1];
      if(e.shiftKey&&d.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&d.activeElement===last){e.preventDefault();first.focus();}
    }
  });

  /* ── avvio ── */
  buildChips();
  buildRail();
  buildGrid();
  measureHero();
  // #p42 apre la scheda di quel pezzo (i link "Potrebbe piacerti" della polo)
  function fromHash(delay){
    var m=(location.hash||'').match(/^#p(\d+)$/),p=m&&BY[+m[1]];
    if(p&&!p.href)setTimeout(function(){openQV(p);},delay);
  }
  fromHash(250);
  w.addEventListener('hashchange',function(){fromHash(0);});
  // all'arrivo i capi dondolano piano e si fermano
  if(!RM.matches){ang=3.4;angV=0;kick();}
  var rT=0;
  function onResize(){
    clearTimeout(rT);
    rT=setTimeout(function(){
      measureHero();measureRail();
      if(R.length){rail.scrollLeft=act*slotW;lastX=rail.scrollLeft;paint(act);}
    },80);
  }
  w.addEventListener('resize',onResize);
  if('ResizeObserver' in w){var lastRW=0;new ResizeObserver(function(){var rw=rail.clientWidth;if(rw!==lastRW){lastRW=rw;onResize();}}).observe(rail);}
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(measureHero);
  w.addEventListener('load',measureHero);
})();
