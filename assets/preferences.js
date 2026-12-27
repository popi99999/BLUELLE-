// Preferenze condivise dalla barra superiore e dal menu, anche nelle pagine senza app.js.
let curLang='it', curCurr='EUR';

// Elenco valute: code, sym(bolo), name, lang(lingua associata), suf(fisso il simbolo dopo)
const CURRENCIES=[
  {code:'EUR',sym:'€',name:'Euro',lang:'it'},
  {code:'USD',sym:'$',name:'US Dollar',lang:'en'},
  {code:'GBP',sym:'£',name:'British Pound',lang:'en'},
  {code:'CHF',sym:'CHF',name:'Swiss Franc',lang:'de',suf:1},
  {code:'JPY',sym:'¥',name:'Japanese Yen',lang:'en'},
  {code:'CNY',sym:'¥',name:'Chinese Yuan',lang:'en'},
  {code:'AUD',sym:'A$',name:'Australian Dollar',lang:'en'},
  {code:'CAD',sym:'C$',name:'Canadian Dollar',lang:'en'},
  {code:'NZD',sym:'NZ$',name:'New Zealand Dollar',lang:'en'},
  {code:'SEK',sym:'kr',name:'Swedish Krona',lang:'en',suf:1},
  {code:'NOK',sym:'kr',name:'Norwegian Krone',lang:'en',suf:1},
  {code:'DKK',sym:'kr',name:'Danish Krone',lang:'en',suf:1},
  {code:'ISK',sym:'kr',name:'Icelandic Króna',lang:'en',suf:1},
  {code:'PLN',sym:'zł',name:'Polish Złoty',lang:'en',suf:1},
  {code:'CZK',sym:'Kč',name:'Czech Koruna',lang:'en',suf:1},
  {code:'HUF',sym:'Ft',name:'Hungarian Forint',lang:'en',suf:1},
  {code:'RON',sym:'lei',name:'Romanian Leu',lang:'en',suf:1},
  {code:'BGN',sym:'лв',name:'Bulgarian Lev',lang:'en',suf:1},
  {code:'TRY',sym:'₺',name:'Turkish Lira',lang:'en'},
  {code:'RUB',sym:'₽',name:'Russian Ruble',lang:'en'},
  {code:'UAH',sym:'₴',name:'Ukrainian Hryvnia',lang:'en'},
  {code:'AED',sym:'AED',name:'UAE Dirham',lang:'en',suf:1},
  {code:'SAR',sym:'SAR',name:'Saudi Riyal',lang:'en',suf:1},
  {code:'QAR',sym:'QAR',name:'Qatari Riyal',lang:'en',suf:1},
  {code:'KWD',sym:'KWD',name:'Kuwaiti Dinar',lang:'en',suf:1},
  {code:'BHD',sym:'BHD',name:'Bahraini Dinar',lang:'en',suf:1},
  {code:'ILS',sym:'₪',name:'Israeli Shekel',lang:'en'},
  {code:'INR',sym:'₹',name:'Indian Rupee',lang:'en'},
  {code:'IDR',sym:'Rp',name:'Indonesian Rupiah',lang:'en'},
  {code:'MYR',sym:'RM',name:'Malaysian Ringgit',lang:'en'},
  {code:'SGD',sym:'S$',name:'Singapore Dollar',lang:'en'},
  {code:'HKD',sym:'HK$',name:'Hong Kong Dollar',lang:'en'},
  {code:'TWD',sym:'NT$',name:'Taiwan Dollar',lang:'en'},
  {code:'KRW',sym:'₩',name:'South Korean Won',lang:'en'},
  {code:'THB',sym:'฿',name:'Thai Baht',lang:'en'},
  {code:'PHP',sym:'₱',name:'Philippine Peso',lang:'en'},
  {code:'VND',sym:'₫',name:'Vietnamese Dong',lang:'en',suf:1},
  {code:'ZAR',sym:'R',name:'South African Rand',lang:'en'},
  {code:'EGP',sym:'E£',name:'Egyptian Pound',lang:'en'},
  {code:'MAD',sym:'DH',name:'Moroccan Dirham',lang:'fr',suf:1},
  {code:'BRL',sym:'R$',name:'Brazilian Real',lang:'es'},
  {code:'MXN',sym:'$',name:'Mexican Peso',lang:'es'},
  {code:'ARS',sym:'$',name:'Argentine Peso',lang:'es'},
  {code:'CLP',sym:'$',name:'Chilean Peso',lang:'es'},
  {code:'COP',sym:'$',name:'Colombian Peso',lang:'es'},
  {code:'PEN',sym:'S/',name:'Peruvian Sol',lang:'es'}
];
const CUR=Object.create(null); CURRENCIES.forEach(function(c){CUR[c.code]=c;});
const LANGS=[
  {code:'it',name:'Italiano',flag:'🇮🇹',base:'it',locale:'it-IT'},
  {code:'en',name:'English',flag:'🇬🇧',base:'en',locale:'en-GB'},
  {code:'fr',name:'Français',flag:'🇫🇷',base:'fr',locale:'fr-FR'},
  {code:'es',name:'Español',flag:'🇪🇸',base:'es',locale:'es-ES'},
  {code:'de',name:'Deutsch',flag:'🇩🇪',base:'de',locale:'de-DE'},
  {code:'pt',name:'Português',flag:'🇵🇹',base:'pt',locale:'pt-PT'},
  {code:'nl',name:'Nederlands',flag:'🇳🇱',base:'nl',locale:'nl-NL'},
  {code:'pl',name:'Polski',flag:'🇵🇱',base:'pl',locale:'pl-PL'},
  {code:'ro',name:'Română',flag:'🇷🇴',base:'ro',locale:'ro-RO'},
  {code:'sv',name:'Svenska',flag:'🇸🇪',base:'sv',locale:'sv-SE'},
  {code:'no',name:'Norsk',flag:'🇳🇴',base:'no',locale:'no-NO'},
  {code:'da',name:'Dansk',flag:'🇩🇰',base:'da',locale:'da-DK'},
  {code:'el',name:'Ελληνικά',flag:'🇬🇷',base:'el',locale:'el-GR'},
  {code:'tr',name:'Türkçe',flag:'🇹🇷',base:'tr',locale:'tr-TR'},
  {code:'ar',name:'العربية',flag:'🇸🇦',base:'ar',locale:'ar-SA'},
  {code:'zh',name:'中文',flag:'🇨🇳',base:'zh',locale:'zh-CN'},
  {code:'ja',name:'日本語',flag:'🇯🇵',base:'ja',locale:'ja-JP'},
  {code:'ko',name:'한국어',flag:'🇰🇷',base:'ko',locale:'ko-KR'},
  {code:'ru',name:'Русский',flag:'🇷🇺',base:'ru',locale:'ru-RU'}
];
const LANG_BY_CODE=Object.create(null); LANGS.forEach(function(l){LANG_BY_CODE[l.code]=l;});

function escHtml(v){
  return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function siteText(key,fallback,vars){
  if(key.startsWith('picker_')&&typeof window.BL_MENU_TEXT==='function'){
    const text=window.BL_MENU_TEXT(key);
    if(text&&text!==key)return text;
  }
  if(window.BL_I18N&&typeof window.BL_I18N.t==='function'){
    const value=window.BL_I18N.t(key,vars,curLang);
    if(value!==key)return value;
  }
  return fallback===undefined?key:fallback;
}
function currencyDisplayName(currency){
  try{
    if(typeof Intl!=='undefined'&&Intl.DisplayNames){
      const locale=(LANG_BY_CODE[curLang]||{}).locale||curLang||'it-IT';
      const name=new Intl.DisplayNames([locale],{type:'currency'}).of(currency.code);
      if(name)return name;
    }
  }catch(e){}
  return currency.name;
}
function hydrateLangSelects(){
  document.querySelectorAll('#langSel,#geoLang').forEach(function(sel){
    if(!sel||sel.dataset.langHydrated==='1')return;
    sel.innerHTML=LANGS.map(function(l){return '<option value="'+l.code+'">'+l.flag+' '+l.name+'</option>';}).join('');
    sel.dataset.langHydrated='1';
  });
}
function syncLangSelects(){
  hydrateLangSelects();
  document.querySelectorAll('#langSel,#geoLang').forEach(function(sel){ if(sel)sel.value=curLang; });
}
function hydrateCurrencySelects(){
  document.querySelectorAll('#currSel,#geoCurr').forEach(function(sel){
    if(!sel)return;
    const selected=sel.value&&CUR[sel.value]?sel.value:curCurr;
    sel.innerHTML=CURRENCIES.map(function(currency){
      const symbol=currency.sym&&currency.sym!==currency.code?currency.sym+' ':'';
      const label=symbol+currency.code+' — '+currencyDisplayName(currency);
      return '<option value="'+currency.code+'">'+escHtml(label)+'</option>';
    }).join('');
    sel.value=CUR[selected]?selected:curCurr;
  });
}

// ── SELETTORE VALUTA / LINGUA (ricercabile) ──────────────
let pickerMode='curr';
function updatePickerLabels(){
  hydrateLangSelects();
  hydrateCurrencySelects();
  const cb=document.getElementById('currBtnLabel');
  if(cb){const c=CUR[curCurr]||{sym:curCurr};cb.textContent=(c.sym&&c.sym.length<=2?c.sym+' ':'')+curCurr;}
  const lb=document.getElementById('langBtnLabel');
  if(lb){const l=LANG_BY_CODE[curLang];lb.textContent=(l?l.flag+' ':'')+curLang.toUpperCase();}
}
function buildPickerList(q){
  const list=document.getElementById('pickerList');
  if(!list)return;
  q=(q||'').trim().toLowerCase();
  let rows='';
  if(pickerMode==='curr'){
    CURRENCIES.filter(function(c){
      const name=currencyDisplayName(c);
      return !q || c.code.toLowerCase().indexOf(q)>-1 || name.toLowerCase().indexOf(q)>-1 || c.name.toLowerCase().indexOf(q)>-1;
    }).forEach(function(c){
      const on=c.code===curCurr?' on':'';
      rows+='<button class="pick-row'+on+'" onclick="selectCurr(\''+c.code+'\')"><span class="pick-code">'+c.sym+' '+c.code+'</span><span class="pick-name">'+escHtml(currencyDisplayName(c))+'</span></button>';
    });
  }else{
    LANGS.filter(function(l){
      return !q || l.code.toLowerCase().indexOf(q)>-1 || l.name.toLowerCase().indexOf(q)>-1;
    }).forEach(function(l){
      const on=l.code===curLang?' on':'';
      rows+='<button class="pick-row'+on+'" onclick="selectLang(\''+l.code+'\')"><span class="pick-code">'+l.flag+'</span><span class="pick-name">'+escHtml(l.name)+'</span></button>';
    });
  }
  list.innerHTML=rows||'<div class="pick-empty">'+escHtml(siteText('picker_empty','Nessun risultato'))+'</div>';
}
function togglePicker(mode){
  const panel=document.getElementById('pickerPanel');
  if(!panel)return;
  const open=!panel.hasAttribute('hidden')&&pickerMode===mode;
  if(open){closePicker();return;}
  pickerMode=mode;
  const search=document.getElementById('pickerSearch');
  if(search){search.value='';search.placeholder=mode==='curr'?siteText('picker_currency_search','Cerca valuta…'):siteText('picker_language_search','Cerca lingua…');}
  buildPickerList('');
  panel.setAttribute('data-lenis-prevent','');
  const list=document.getElementById('pickerList');
  if(list){list.setAttribute('data-lenis-prevent','');list.scrollTop=0;}
  panel.removeAttribute('hidden');
  panel.setAttribute('data-mode',mode);
  const currBtn=document.getElementById('currBtn');
  const langBtn=document.getElementById('langBtn');
  if(currBtn){currBtn.classList.toggle('on',mode==='curr');currBtn.setAttribute('aria-expanded',mode==='curr'?'true':'false');}
  if(langBtn){langBtn.classList.toggle('on',mode==='lang');langBtn.setAttribute('aria-expanded',mode==='lang'?'true':'false');}
  setTimeout(function(){if(search&&!panel.hidden)search.focus();},30);
}
function filterPicker(){
  const s=document.getElementById('pickerSearch');
  buildPickerList(s?s.value:'');
}
function closePicker(){
  const panel=document.getElementById('pickerPanel');
  if(panel)panel.setAttribute('hidden','');
  const a=document.getElementById('currBtn'),b=document.getElementById('langBtn');
  if(a){a.classList.remove('on');a.setAttribute('aria-expanded','false');}
  if(b){b.classList.remove('on');b.setAttribute('aria-expanded','false');}
}
function finishPreferenceChoice(buttonId){
  updatePickerLabels();
  closePicker();
  const button=document.getElementById(buttonId);
  if(button)button.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('bl:preferencechange',{detail:{language:curLang,currency:curCurr}}));
}
function selectCurr(code){
  if(!CUR[code])return;
  if(typeof setCurr==='function')setCurr(code);
  else{
    curCurr=code;
    try{localStorage.setItem('bl_curr',code);}catch(e){}
  }
  finishPreferenceChoice('currBtn');
}
function selectLang(code){
  if(!LANG_BY_CODE[code])return;
  if(typeof setLang==='function')setLang(code);
  else{
    curLang=code;
    try{localStorage.setItem('bl_lang',code);}catch(e){}
  }
  finishPreferenceChoice('langBtn');
}
document.addEventListener('click',function(e){
  const tb=document.getElementById('topbar');
  if(tb&&!tb.contains(e.target))closePicker();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')closePicker();});

// Ripristina la scelta anche quando il browser recupera una pagina dalla cache.
function syncPreferences(){
  let language,currency;
  try{
    language=localStorage.getItem('bl_lang');
    currency=localStorage.getItem('bl_curr');
  }catch(e){}
  if(LANG_BY_CODE[language]&&language!==curLang){
    if(typeof setLang==='function')setLang(language);
    else curLang=language;
  }
  if(CUR[currency]&&currency!==curCurr){
    if(typeof setCurr==='function')setCurr(currency);
    else curCurr=currency;
  }
  updatePickerLabels();
}
window.BL_PREFS={language:()=>curLang,currency:()=>curCurr,sync:syncPreferences};
syncPreferences();
