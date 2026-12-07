/* Bluèlle — LA COLLEZIONE
   Tutti i pezzi, divisi per famiglia come nel catalogo di un orologiaio. L'indice delle famiglie
   resta in alto e segue lo scroll; le foto stanno sul nero; in ogni famiglia c'è un dettaglio
   ingrandito che si avvicina piano mentre scorri (solo transform, solo finché è in vista).
   Filtri, ordine e scheda del pezzo; la polo e gli shorts aprono la loro pagina. */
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

  /* ── catalogo ── */
  var DATA=JSON.parse($('#catalog').textContent),BY={};
  var ZOOMS=JSON.parse($('#zooms').textContent);
  // famiglia: chiave, nome, ancora
  var CATS=[['Maglieria','Maglieria','maglieria'],['Tshirt','T-shirt','t-shirt'],['Felpe','Felpe','felpe'],['Polo','Polo','polo'],['Pantaloni','Pantaloni','pantaloni'],['Giacche','Giacche','giacche'],['Accessori','Accessori','accessori']];
  var CAT_LABEL={};CATS.forEach(function(c){CAT_LABEL[c[0]]=c[1];});
  var SIZE_ORDER=['XXS','XS','S','M','L','XL','XXL'];
  // stesse regole del sito (catOf in app.js)
  function catOf(p){
    var n=(p.full||p.name||'').toLowerCase();
    if(/berretto|cappello|beanie|sciarpa|guanti/.test(n))return 'Accessori';
    if(/cardigan|maglion|maglia|felpa|hoodie/.test(n)&&/felpa|hoodie/.test(n))return 'Felpe';
    if(/cardigan|maglion|maglia/.test(n))return 'Maglieria';
    if(/felpa|hoodie/.test(n))return 'Felpe';
    if(/jeans|pantalon|tuta|short/.test(n))return 'Pantaloni';
    if(/polo/.test(n))return 'Polo';
    if(/windbreaker|giacca|jacket/.test(n))return 'Giacche';
    return 'Tshirt';
  }
  DATA.forEach(function(p){BY[p.id]=p;p.cat=catOf(p);});

  var st={sort:'feat',brands:[],sizes:[],avail:false};
  var has=function(a,v){return a.indexOf(v)>-1;};
  function match(p){
    if(st.brands.length&&!has(st.brands,p.brand))return false;
    if(st.sizes.length&&!has(st.sizes,p.sz))return false;
    if(st.avail&&p.sold)return false;
    return true;
  }
  // prima i disponibili, poi i venduti; dentro, l'ordine scelto
  function order(L){
    var av=L.filter(function(p){return !p.sold;}),so=L.filter(function(p){return p.sold;});
    if(st.sort!=='feat'){
      // i prezzi su richiesta vanno in fondo in entrambi gli ordini
      var pv=function(p,hi){return p.price==null?(hi?-1:1e12):p.price;};
      var by=st.sort==='asc'?function(a,b){return pv(a,0)-pv(b,0);}:function(a,b){return pv(b,1)-pv(a,1);};
      av.sort(by);so.sort(by);
    }
    return av.concat(so);
  }

  /* ── scorrimento morbido col mouse, come nelle schede dei pezzi ── */
  var lenis=null;
  if(FINE.matches&&!RM.matches&&w.Lenis){
    try{
      lenis=new w.Lenis({lerp:.12,smoothWheel:true,wheelMultiplier:.95});
      w.blLenis=lenis;
      var lraf=function(t){lenis.raf(t);requestAnimationFrame(lraf);};
      requestAnimationFrame(lraf);
    }catch(e){lenis=null;}
  }
  function scrollToY(y,done){
    y=Math.max(0,Math.round(y));
    if(lenis){lenis.scrollTo(y,{duration:1.1,onComplete:done});return;}
    if(done&&'onscrollend' in w&&Math.abs(w.scrollY-y)>2)w.addEventListener('scrollend',function(){done();},{once:true});
    w.scrollTo({top:y,behavior:RM.matches?'auto':'smooth'});
  }

  /* ── avviso e borsa (anteprima) ── */
  var toastEl=$('#toast'),toastT=0;
  function toast(m){
    toastEl.textContent=m;toastEl.classList.add('is-on');
    clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('is-on');},3200);
  }
  // la borsa dell'anteprima: gli id dei pezzi aggiunti nelle schede, finché la scheda è aperta
  var bag=[];
  try{var bv=sessionStorage.getItem('bl-bag')||'';bag=bv?bv.split(','):[];}catch(e){}
  bag=bag.filter(function(id){return BY[+id];});
  var bagN=$('#bagN');
  if(bagN){bagN.textContent=bag.length;bagN.classList.toggle('is-on',bag.length>0);}
  if($('#bag'))$('#bag').addEventListener('click',function(){
    if(!bag.length){toast('La borsa è vuota.');return;}
    if(bag.length===1){var p=BY[+bag[0]];toast('Nella borsa: '+p.name+' · '+fmt(p.price)+'.');return;}
    toast('Nella borsa: '+bag.length+' pezzi.');
  });

  /* ── costruzione: una sezione per famiglia ── */
  var secsEl=$('#secs'),idx=$('#idx'),emptyEl=$('#empty');
  var hovB=FINE.matches;
  function cardHTML(p){
    var href=p.href||('#p'+p.id);
    var b=hovB&&!p.sold&&p.img[1];
    var vt=p.sold?'':p.tag?'<span class="vt">'+esc(p.tag)+'</span>':p.isNew?'<span class="vt">Nuovo arrivo</span>':'';
    var price=p.sold?'Venduto':p.price==null?'Su richiesta':esc(fmt(p.price))+(p.orig>p.price?' <s>'+esc(fmt(p.orig))+'</s>':'');
    return '<li class="cell rv"><a class="card'+(p.sold?' is-sold':'')+'" href="'+esc(href)+'" data-id="'+p.id+'">'+
      '<span class="fig"><img class="a" src="media/c/'+esc(p.img[0])+'" alt="'+esc(p.brand+', '+p.name+(p.sold?' (venduto)':''))+'" width="720" height="960" loading="lazy" decoding="async">'+
      (b?'<img class="b" src="media/c/'+esc(p.img[1])+'" alt="" width="720" height="960" loading="lazy" decoding="async">':'')+vt+'</span>'+
      '<span class="meta"><span class="brand">'+esc(p.brand)+'</span><span class="name"><span>'+esc(p.name)+'</span></span>'+
      '<span class="sz">'+(p.sz==='Unica'?'Taglia unica':'Taglia '+esc(p.sz))+(p.cond?' · '+esc(p.cond):'')+'</span><span class="price">'+price+'</span></span></a></li>';
  }
  function tileHTML(z,p){
    var href=p.href||('#p'+p.id),big=z.shape==='wide'?1200:1080;
    return '<li class="cell z z-'+z.shape+' z-'+z.side+' rv"><a class="zt" href="'+esc(href)+'" data-id="'+p.id+'">'+
      '<span class="zt-fig"><img src="media/z/'+esc(z.img)+'-s.webp" srcset="media/z/'+esc(z.img)+'-s.webp 720w, media/z/'+esc(z.img)+'-l.webp '+big+'w" sizes="(min-width:1080px) 50vw, (min-width:700px) 66vw, 100vw" alt="'+esc('Da vicino: '+p.brand+', '+p.name)+'" loading="lazy" decoding="async"></span>'+
      '<span class="zt-cap"><span class="zt-t"><small>Il dettaglio</small><b>'+esc(p.brand+' · '+p.name)+'</b></span><em>'+(p.href?'Apri la scheda':'Scopri il pezzo')+'</em></span></a></li>';
  }
  function build(){
    var html='',links='',total=0;
    CATS.forEach(function(c){
      var L=order(DATA.filter(function(p){return p.cat===c[0]&&match(p);}));
      if(!L.length)return;
      total+=L.length;
      var items=L.map(cardHTML);
      // i dettagli entrano dopo "after" pezzi; dal più lontano, così le posizioni restano giuste
      ZOOMS.filter(function(z){var p=BY[z.id];return z.cat===c[0]&&p&&match(p);})
        .sort(function(a,b){return b.after-a.after;})
        .forEach(function(z){items.splice(Math.min(z.after,items.length),0,tileHTML(z,BY[z.id]));});
      var n=L.length;
      html+='<section class="sec" id="s-'+c[2]+'" data-cat="'+c[0]+'" aria-labelledby="h-'+c[2]+'">'+
        '<header class="sec-h"><h2 id="h-'+c[2]+'">'+c[1]+'</h2><span class="sec-n">'+n+(n===1?' pezzo':' pezzi')+'</span></header>'+
        '<ul class="grid">'+items.join('')+'</ul></section>';
      links+='<a href="#s-'+c[2]+'" data-cat="'+c[0]+'">'+c[1]+' <small>'+n+'</small></a>';
    });
    secsEl.innerHTML=html;
    idx.innerHTML=links;
    emptyEl.hidden=total>0;
    live=[];
    if(zio){zio.disconnect();$$('.zt',secsEl).forEach(function(t){zio.observe(t);});}
    reveal();
    measure();
    curCat='';spy(w.scrollY);
  }

  /* ── entrata dei pezzi: salgono e compaiono, a gruppi ── */
  var rio=null;
  function reveal(){
    var els=$$('.rv',secsEl);
    if(RM.matches||!('IntersectionObserver' in w)){els.forEach(function(e){e.classList.add('is-in');});return;}
    if(rio)rio.disconnect();
    rio=new IntersectionObserver(function(ents){
      var n=0;
      ents.forEach(function(en){
        if(!en.isIntersecting)return;
        var e=en.target;
        e.style.transitionDelay=(Math.min(n++,4)*70)+'ms';
        e.classList.add('is-in');
        rio.unobserve(e);
        setTimeout(function(){e.style.transitionDelay='';},1500);
      });
    },{rootMargin:'0px 0px -5% 0px',threshold:.05});
    els.forEach(function(e){rio.observe(e);});
  }

  /* ── il dettaglio si avvicina mentre scorri ── */
  var live=[];
  var zio=('IntersectionObserver' in w)?new IntersectionObserver(function(ents){
    ents.forEach(function(en){
      var t=en.target,i=live.indexOf(t);
      if(en.isIntersecting){if(i<0)live.push(t);t.classList.add('is-live');}
      else{if(i>-1)live.splice(i,1);t.classList.remove('is-live');}
    });
    zoom();
  },{rootMargin:'12% 0px 12% 0px'}):null;
  function zoom(){
    if(RM.matches||!live.length)return;
    var vh=w.innerHeight;
    var v=live.map(function(t){var r=t.getBoundingClientRect();return clamp((vh-r.top)/(vh+r.height),0,1);});
    live.forEach(function(t,k){t.firstChild.firstChild.style.transform='scale('+(1+.16*v[k]).toFixed(4)+')';});
  }

  /* ── barra che si nasconde scendendo, indice che segue lo scroll ── */
  var nav=$('#nav'),bar=$('#bar'),intro=$('.intro');
  var introEnd=0,secTops=[],curCat='',spyLock=0,lastY=w.scrollY,NH=60,BH=52;
  var navH=function(){return NH;},barH=function(){return BH;};
  function measure(){
    NH=nav.offsetHeight;BH=bar.offsetHeight;
    introEnd=intro.offsetTop+intro.offsetHeight;
    secTops=$$('.sec',secsEl).map(function(s){return {cat:s.getAttribute('data-cat'),top:s.getBoundingClientRect().top+w.scrollY};});
  }
  function onNav(y){
    if(y<introEnd-navH()){body.classList.remove('nav-up');lastY=y;return;}
    if(y>lastY+6){body.classList.add('nav-up');lastY=y;}
    else if(y<lastY-6){body.classList.remove('nav-up');lastY=y;}
  }
  function markIdx(center){
    var on=null;
    $$('a',idx).forEach(function(a){
      var m=a.getAttribute('data-cat')===curCat;
      a.setAttribute('aria-current',m?'true':'false');
      if(m)on=a;
    });
    if(center&&on&&idx.scrollWidth>idx.clientWidth+2){
      idx.scrollTo({left:on.offsetLeft-idx.clientWidth/2+on.offsetWidth/2,behavior:RM.matches?'auto':'smooth'});
    }
  }
  function spy(y){
    if(!secTops.length)return;
    var line=y+(body.classList.contains('nav-up')?0:NH)+BH+48,c=secTops[0].cat;
    for(var i=0;i<secTops.length;i++){if(secTops[i].top<=line)c=secTops[i].cat;}
    if(y+w.innerHeight>=root.scrollHeight-4)c=secTops[secTops.length-1].cat;
    if(c!==curCat){curCat=c;markIdx(true);}
  }
  idx.addEventListener('click',function(e){
    var a=e.target.closest('a');
    if(!a)return;
    e.preventDefault();
    var s=d.getElementById(a.getAttribute('href').slice(1));
    if(!s)return;
    var top=s.getBoundingClientRect().top+w.scrollY;
    var y=top-barH()-6;
    // salendo, o vicino all'apertura, la barra in alto torna visibile: lascia spazio anche a lei
    if(y<w.scrollY||y<introEnd)y-=navH();
    curCat=a.getAttribute('data-cat');markIdx(true);
    spyLock=Date.now()+2200;
    scrollToY(y,function(){spyLock=0;spy(w.scrollY);});
  });

  var tick=false;
  function frame(){
    tick=false;
    var y=w.scrollY;
    onNav(y);
    if(Date.now()>spyLock)spy(y);
    zoom();
  }
  w.addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(frame);}},{passive:true});

  /* ── scheda del pezzo ── */
  var qv=$('#qv'),qvTrack=$('#qvTrack'),qvDots=$('#qvDots'),qvScroll=$('#qvScroll'),qvBuy=$('#qvBuy'),qvPrev=$('#qvPrev'),qvNext=$('#qvNext');
  function openQV(p,opener){
    $('#qvTop').textContent=CAT_LABEL[p.cat]||'Il pezzo';
    $('#qvBrand').textContent=p.brand;
    $('#qvName').textContent=p.name;
    $('#qvPrice').textContent=p.sold?'Venduto':fmt(p.price);
    var off=!p.sold&&p.orig>p.price;
    $('#qvOrig').textContent=off?fmt(p.orig):'';
    $('#qvSave').textContent=off?'−'+Math.round((1-p.price/p.orig)*100)+'%':'';
    $('#qvDesc').textContent=p.desc||'';
    var rows=[['Marca',p.brand],['Taglia',p.sz],['Colore',cap(p.color)],['Vestibilità',p.fit],['Condizione',p.cond],['Autenticazione','IRIS e controllo manuale']];
    $('#qvSpecs').innerHTML=rows.filter(function(r){return r[1];}).map(function(r){return '<div><dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd></div>';}).join('');
    qvTrack.innerHTML=p.img.map(function(f,i){
      return '<li><img src="media/c/'+esc(f)+'" alt="'+esc(p.brand+', '+p.name+(i?', foto '+(i+1):''))+'" decoding="async"'+(i>1?' loading="lazy"':'')+'></li>';
    }).join('');
    qvDots.innerHTML=p.img.length>1?p.img.map(function(_,i){return '<i'+(i?'':' class="is-on"')+'></i>';}).join(''):'';
    qvPrev.hidden=qvNext.hidden=p.img.length<2;
    if(p.sold){
      qvBuy.classList.add('is-off');qvBuy.textContent='Venduto';qvBuy.removeAttribute('href');qvBuy.setAttribute('aria-disabled','true');
    }else{
      qvBuy.classList.remove('is-off');qvBuy.textContent='Acquista sul sito';qvBuy.href=LIVE+'collezione.html#p'+p.id;qvBuy.removeAttribute('aria-disabled');
    }
    showDialog(qv,opener);
    qvTrack.scrollLeft=0;qvScroll.scrollTop=0;galState();
  }
  function galIndex(){return Math.round(qvTrack.scrollLeft/(qvTrack.clientWidth||1));}
  function galState(){
    var i=galIndex(),n=qvTrack.children.length;
    $$('i',qvDots).forEach(function(dot,k){dot.classList.toggle('is-on',k===i);});
    qvPrev.disabled=i<=0;qvNext.disabled=i>=n-1;
  }
  function galGo(dir){
    var i=clamp(galIndex()+dir,0,qvTrack.children.length-1);
    qvTrack.scrollTo({left:i*qvTrack.clientWidth,behavior:RM.matches?'auto':'smooth'});
  }
  qvPrev.addEventListener('click',function(){galGo(-1);});
  qvNext.addEventListener('click',function(){galGo(1);});
  var gT=0;
  qvTrack.addEventListener('scroll',function(){if(gT)return;gT=requestAnimationFrame(function(){gT=0;galState();});},{passive:true});
  secsEl.addEventListener('click',function(e){
    var a=e.target.closest('a[data-id]');
    if(!a)return;
    var p=BY[+a.getAttribute('data-id')];
    if(!p||p.href)return;          // polo e shorts: si apre la loro pagina
    e.preventDefault();
    openQV(p,a);
  });

  /* ── filtri e ordine ── */
  var fsEl=$('#fs'),filtersChanged=false;
  (function(){
    var brands=[];DATA.forEach(function(p){if(!has(brands,p.brand))brands.push(p.brand);});
    var sizes=[];DATA.forEach(function(p){if(p.sz&&!has(sizes,p.sz))sizes.push(p.sz);});
    sizes.sort(function(a,b){var ia=SIZE_ORDER.indexOf(a),ib=SIZE_ORDER.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib);});
    $('#fBrand').innerHTML=brands.map(function(b){return '<button type="button" data-v="'+esc(b)+'" aria-pressed="false">'+esc(b)+'</button>';}).join('');
    $('#fSize').innerHTML=sizes.map(function(s){return '<button type="button" data-v="'+esc(s)+'" aria-pressed="false">'+esc(s)+'</button>';}).join('');
  })();
  function syncFilters(){
    var on=st.brands.length+st.sizes.length+(st.avail?1:0)+(st.sort!=='feat'?1:0);
    $('#fBadge').hidden=!on;
    $$('#fBrand button,#fSize button').forEach(function(b){
      var v=b.getAttribute('data-v'),isB=b.parentNode.id==='fBrand';
      b.setAttribute('aria-pressed',has(isB?st.brands:st.sizes,v)?'true':'false');
    });
    $('#fAvail').checked=st.avail;
    $$('input[name="sort"]').forEach(function(r){r.checked=r.value===st.sort;});
    var n=DATA.filter(match).length;
    $('#fShow').textContent=n?'Mostra '+n+(n===1?' pezzo':' pezzi'):'Nessun pezzo';
  }
  function applyFilters(){filtersChanged=true;build();syncFilters();}
  function resetFilters(){st.brands=[];st.sizes=[];st.avail=false;st.sort='feat';}
  fsEl.addEventListener('click',function(e){
    var b=e.target.closest('.chips button');
    if(!b)return;
    var arr=b.parentNode.id==='fBrand'?st.brands:st.sizes,v=b.getAttribute('data-v'),i=arr.indexOf(v);
    if(i>-1)arr.splice(i,1);else arr.push(v);
    applyFilters();
  });
  $('#fAvail').addEventListener('change',function(e){st.avail=e.target.checked;applyFilters();});
  $$('input[name="sort"]').forEach(function(r){r.addEventListener('change',function(){if(r.checked){st.sort=r.value;applyFilters();}});});
  $('#fReset').addEventListener('click',function(){resetFilters();applyFilters();});
  $('#emptyReset').addEventListener('click',function(){resetFilters();build();syncFilters();});
  $('#fOpen').addEventListener('click',function(e){showDialog(fsEl,e.currentTarget);});
  // dopo i filtri si riparte dall'inizio dell'elenco
  function afterFilters(){
    var y=introEnd-navH();
    if(w.scrollY>y+2)scrollToY(y);
  }

  /* ── finestre: apri, chiudi, focus ── */
  var openDlg=null,lastFocus=null,hideT=0;
  function showDialog(el,opener){
    if(openDlg&&openDlg!==el)closeDialog(true);
    lastFocus=opener||d.activeElement;
    clearTimeout(hideT);
    el.hidden=false;
    void el.offsetWidth;
    el.classList.add('is-open');
    root.classList.add('is-locked');
    if(lenis)lenis.stop();
    openDlg=el;
    setTimeout(function(){var pn=$('.dlg-panel',el);if(pn)pn.focus({preventScroll:true});},60);
  }
  function closeDialog(silent){
    var el=openDlg;
    if(!el)return;
    openDlg=null;
    el.classList.remove('is-open');
    root.classList.remove('is-locked');
    if(lenis)lenis.start();
    hideT=setTimeout(function(){if(!el.classList.contains('is-open'))el.hidden=true;},620);
    if(!silent&&lastFocus&&lastFocus.focus&&d.contains(lastFocus))lastFocus.focus({preventScroll:true});
    if(el===fsEl&&filtersChanged){filtersChanged=false;afterFilters();}
  }
  $$('[data-close]').forEach(function(b){b.addEventListener('click',function(){closeDialog();});});
  d.addEventListener('keydown',function(e){
    if(!openDlg)return;
    if(e.key==='Escape'){e.preventDefault();closeDialog();return;}
    if(openDlg===qv&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!/INPUT|SELECT|TEXTAREA/.test(d.activeElement.tagName)){
      e.preventDefault();galGo(e.key==='ArrowLeft'?-1:1);return;
    }
    if(e.key==='Tab'){
      var f=$$('a[href],button:not([disabled]),input,[tabindex]:not([tabindex="-1"])',openDlg).filter(function(x){return x.offsetParent!==null&&!x.hidden;});
      if(!f.length)return;
      var first=f[0],last=f[f.length-1];
      if(e.shiftKey&&d.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&d.activeElement===last){e.preventDefault();first.focus();}
    }
  });

  /* ── avvio ── */
  $('#nAll').textContent=DATA.length;
  $('#nAvail').textContent=DATA.filter(function(p){return !p.sold;}).length;
  build();
  syncFilters();
  // #p42 apre la scheda di quel pezzo (i link "Potrebbe piacerti" delle schede)
  function fromHash(delay){
    var m=(location.hash||'').match(/^#p(\d+)$/),p=m&&BY[+m[1]];
    // i vecchi link collezione.html#p42 portano alla pagina del pezzo
    if(p&&p.href&&p.href.charAt(0)!=='#'){location.replace(p.href);return;}
    if(p&&!p.href)setTimeout(function(){openQV(p);},delay);
  }
  fromHash(300);
  w.addEventListener('hashchange',function(){fromHash(0);});
  var rT=0;
  function onResize(){clearTimeout(rT);rT=setTimeout(function(){measure();spy(w.scrollY);zoom();},100);}
  w.addEventListener('resize',onResize);
  if('ResizeObserver' in w)new ResizeObserver(onResize).observe(secsEl);
  if(d.fonts&&d.fonts.ready)d.fonts.ready.then(onResize);
  w.addEventListener('load',onResize);
})();
