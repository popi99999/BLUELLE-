/* Bluèlle — la vetrina della home. Il secondo video si ferma; scorrendo, la linea Tiffany attraversa lo
   schermo e scopre un capo, poi il successivo. Ogni capo è un collegamento alla sua pagina, dove si
   ritrova nello stesso punto. Tempo in schermi, solo transform; il resto dei movimenti è in motion.js. */
(function(){
  'use strict';
  var d=document,w=window,root=d.documentElement;
  var vt=d.getElementById('vetrina');
  if(!vt)return;
  var P=[].slice.call(vt.querySelectorAll('.vz-p')),IN=P.map(function(p){return p.querySelector('.vz-in');});
  var st=vt.querySelector('.vz-st'),rb=vt.querySelector('.vz-rb');
  var clamp=function(v,a,b){return v<a?a:v>b?b:v;};
  var sine=function(t){return -(Math.cos(Math.PI*t)-1)/2;};

  /* i prezzi seguono la valuta scelta (funzione del sito, in app.js) */
  function prezzi(){
    if(typeof w.fmt!=='function')return;
    [].forEach.call(vt.querySelectorAll('[data-eur]'),function(el){el.textContent=w.fmt(+el.getAttribute('data-eur')).replace(/^(\d)(\d{3})(\s€)$/,'$1.$2$3');});   // 1.100 €, come nelle pagine dei pezzi
  }
  /* le poche parole della vetrina in tutte le lingue del sito; seconda e quarta sono quelle che il sito
     usa già nelle schede (i18n-product-story.js: product_hero_subtitle, product_spec_size) */
  var DIZ={
    it:['Vedi il pezzo','Pezzo unico / Second hand verificato','In boutique','Taglia'],
    en:['See the piece','Unique piece / Verified pre-owned','In boutique','Size'],
    fr:['Voir la pièce','Pièce unique / Seconde main vérifiée','En boutique','Taille'],
    es:['Ver la pieza','Pieza única / Segunda mano verificada','En boutique','Talla'],
    de:['Zum Stück','Einzelstück / Geprüfte Secondhand-Ware','In der Boutique','Größe'],
    pt:['Ver a peça','Peça única / Segunda mão verificada','Na boutique','Tamanho'],
    nl:['Bekijk het stuk','Uniek stuk / Geverifieerde tweedehands','In de boutique','Maat'],
    pl:['Zobacz produkt','Unikat / Zweryfikowany produkt z drugiej ręki','W butiku','Rozmiar'],
    ro:['Vezi piesa','Piesă unică / Articol second-hand verificat','În boutique','Mărime'],
    sv:['Se plagget','Unikt plagg / Verifierad second hand','I butik','Storlek'],
    no:['Se plagget','Unikt plagg / Verifisert brukt','I butikk','Størrelse'],
    da:['Se varen','Unikt stykke / Verificeret secondhand','I butik','Størrelse'],
    el:['Δείτε το κομμάτι','Μοναδικό κομμάτι / Επαληθευμένο μεταχειρισμένο','Στην μπουτίκ','Μέγεθος'],
    tr:['Parçayı gör','Benzersiz parça / Doğrulanmış ikinci el','Butikte','Beden'],
    ar:['عرض القطعة','قطعة فريدة / مستعملة ومُتحقَّق منها','في البوتيك','المقاس'],
    zh:['查看单品','独一单品 / 经验证的二手精品','专柜价','尺码'],
    ja:['商品を見る','一点物 / 鑑定済みユーズド','ブティック価格','サイズ'],
    ko:['상품 보기','단 하나뿐인 피스 / 검증된 세컨드핸드','부티크 가격','사이즈'],
    ru:['Смотреть вещь','Уникальная вещь / Проверенный ресейл','В бутике','Размер']
  };
  for(var k in DIZ)DIZ[k][1]=DIZ[k][1].replace(/ \/ (.+)$/,function(_,b){return ' / '+b.replace(/ /g,'\u00a0');});   // se va a capo, va a capo dopo la barra
  function parole(){
    var D=DIZ[root.lang]||DIZ.en;
    [].forEach.call(vt.querySelectorAll('[data-v]'),function(el){el.textContent=D[+el.getAttribute('data-v')];});
    [].forEach.call(vt.querySelectorAll('[data-veste]'),function(el){el.style.display=root.lang==='it'?'':'none';});
    prezzi();
  }
  /* si riscrivono quando cambia la lingua, quando cambia la valuta e quando arrivano i cambi del giorno */
  var oss=new MutationObserver(parole),val=d.getElementById('currBtnLabel');
  oss.observe(root,{attributes:true,attributeFilter:['lang']});
  if(val)oss.observe(val,{childList:true});
  if(w.BL_RATES&&w.BL_RATES.getRates)w.BL_RATES.getRates().then(function(){setTimeout(prezzi,60);},function(){});
  parole();

  if(!root.classList.contains('film'))return;      // con meno movimento i capi stanno uno sotto l'altro

  var top=0,L=1,W=1,last=[];
  var INIZIO=.28,DURA=.62;                          // da quando parte la linea, e quanto ci mette
  function misura(){top=vt.getBoundingClientRect().top+(w.scrollY||0);L=st.offsetHeight||w.innerHeight;W=root.clientWidth;last=[];}
  function disegna(){
    var s=((w.scrollY||0)-top)/L;
    if(s>-1.2&&s<P.length+2){
      var q=P.map(function(_,i){return sine(clamp((s-INIZIO-i)/DURA,0,1));}),lx=null;
      P.forEach(function(p,i){
        var on=q[i]>0&&!(q[i+1]>=1),k=on?q[i].toFixed(4):'-';
        if(q[i]>0&&q[i]<1)lx=q[i]*W;
        if(last[i]===k)return;last[i]=k;
        p.classList.toggle('is-on',on);
        p.tabIndex=on&&q[i]>.98?0:-1;
        if(on){
          var x=((1-q[i])*W).toFixed(1);
          p.style.transform=q[i]<1?'translate3d(-'+x+'px,0,0)':'none';
          IN[i].style.transform=q[i]<1?'translate3d('+x+'px,0,0)':'none';
        }
      });
      if(lx!=null){rb.style.opacity='1';rb.style.transform='translate3d('+lx.toFixed(1)+'px,0,0)';}
      else rb.style.opacity='0';
    }
  }
  function passo(){disegna();requestAnimationFrame(passo);}
  misura();disegna();          // subito: tornando indietro il capo deve esserci già al primo disegno
  w.addEventListener('resize',misura);w.addEventListener('load',misura);
  if('ResizeObserver' in w)new ResizeObserver(misura).observe(d.body);
  /* le foto si preparano prima, così la linea non aspetta */
  P.forEach(function(p){var i=p.querySelector('img');if(i.decode)i.decode()['catch'](function(){});});
  requestAnimationFrame(passo);
})();
