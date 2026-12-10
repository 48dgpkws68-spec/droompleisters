/* == 3 dec 2026: Meta-pixel, alleen na toestemming ==
   build.py zet window.DP_PIXEL={meta:'<id>'} zodra META_PIXEL gevuld is. Zonder id: geen keuzevenster en geen pixel.
   Keuze 12 maanden in localStorage 'dpToestemming'. Events op de site: PageView, ViewContent (productpagina) en
   AddToCart bij elke stap naar de kassa. InitiateCheckout en Purchase meet de Facebook & Instagram-app in Shopify. */
(function(){
  var id=(window.DP_PIXEL||{}).meta; if(!id) return;
  var LS='dpToestemming', geladen=false;
  function lees(){ try{ var o=JSON.parse(localStorage.getItem(LS)||'null'); return o&&o.t>Date.now()-365*864e5?o:null; }catch(e){ return null; } }
  function bewaar(ja){ try{ localStorage.setItem(LS,JSON.stringify({m:ja?1:0,t:Date.now()})); }catch(e){} }
  function laad(){
    if(geladen) return; geladen=true;
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init',id); fbq('track','PageView');
    if(/slaappleisters/.test(location.pathname)) fbq('track','ViewContent',{content_name:'Droompleisters Slaappleisters',content_type:'product',value:29.95,currency:'EUR'});
  }
  window.dpMeta=function(ev,data){ if(geladen&&window.fbq) fbq('track',ev,data||{}); };
  function wis(){ ['_fbp','_fbc'].forEach(function(c){ document.cookie=c+'=;Max-Age=0;path=/;domain=.'+location.hostname.replace(/^www\./,''); document.cookie=c+'=;Max-Age=0;path=/'; }); }
  function venster(){
    if(document.getElementById('dp-cookies')) return;
    var d=document.createElement('div');
    d.id='dp-cookies'; d.setAttribute('role','region'); d.setAttribute('aria-label','Cookiekeuze');
    d.innerHTML='<p class="dc-t">Cookies voor advertenties</p>'+
      '<p class="dc-x">Mogen we met cookies van Meta meten welke advertentie je hierheen bracht, op onze site en in onze kassa? Zonder toestemming werkt alles precies hetzelfde. <a href="privacy.html#cookies">Privacybeleid</a></p>'+
      '<div class="dc-b"><button type="button" class="btn btn-pearl" data-dc="nee">Weigeren</button><button type="button" class="btn btn-gold" data-dc="ja">Akkoord</button></div>';
    d.addEventListener('click',function(e){
      var b=e.target.closest('[data-dc]'); if(!b) return;
      var ja=b.getAttribute('data-dc')==='ja';
      bewaar(ja); d.remove();
      if(ja) laad(); else if(geladen){ wis(); location.reload(); }
    });
    document.body.appendChild(d);
  }
  function start(){
    var k=lees();
    if(k&&k.m) laad(); else if(!k) setTimeout(venster,1200);
    document.addEventListener('click',function(e){
      var b=e.target.closest&&e.target.closest('[data-cookies]'); if(!b) return;
      e.preventDefault(); venster();
    });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();

/* == 2 dec 2026: advertentiebron meenemen naar de Shopify-kassa + elke stap naar de kassa meten ==
   utm-tags en klik-id's (TikTok, Meta, Google) uit de landings-URL bewaren (30 dagen, laatste advertentie wint)
   en aan elke kassalink hangen. Zo ziet Shopify per bestelling uit welke campagne hij kwam en kunnen
   advertentiepixels in de kassa de klik koppelen. Umami-event 'naar-kassa' met pakket, plek en bron. */
(function(){
  var KEYS=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','ttclid','fbclid','gclid','gbraid','wbraid','msclkid','epik'];
  var LS='dpBron', bron=null;
  function lees(){ try{ return JSON.parse(localStorage.getItem(LS)||'null'); }catch(e){ return null; } }
  function bewaar(o){ try{ localStorage.setItem(LS,JSON.stringify(o)); }catch(e){} }
  bron=lees();
  if(bron&&!(bron._t>Date.now()-30*864e5)) bron=null;
  var q; try{ q=new URLSearchParams(location.search); }catch(e){ q=null; }
  if(q){
    var nieuw={}, heeft=false;
    KEYS.forEach(function(k){ var v=q.get(k); if(v){ nieuw[k]=String(v).slice(0,150); heeft=true; } });
    if(heeft){ nieuw._t=Date.now(); bron=nieuw; bewaar(bron); }
    else if(!bron&&document.referrer){
      // geen campagnelink: externe verwijzer (TikTok-bio, ChatGPT, slaapkeus, Google) als bron onthouden
      try{ var h=new URL(document.referrer).hostname.replace(/^www\./,''); if(h&&!/droompleisters\.nl$|myshopify\.com$/.test(h)){ bron={utm_source:h,utm_medium:'verwijzing',_t:Date.now()}; bewaar(bron); } }catch(e){}
    }
  }
  function qs(){ return KEYS.filter(function(k){ return bron&&bron[k]; }).map(function(k){ return k+'='+encodeURIComponent(bron[k]); }).join('&'); }
  function versier(url){
    if(!bron||!url||!/myshopify\.com|shop\.app/.test(url)) return url;
    var extra=qs(); if(!extra) return url;
    if(url.indexOf('%252Fcheckout')>-1){
      // Droomclub: /cart/clear -> /cart/add -> /checkout; de tags moeten op de laatste stap staan
      return url.replace('%252Fcheckout', encodeURIComponent(encodeURIComponent('/checkout?'+extra)));
    }
    var i=url.indexOf('#'), hash=i>-1?url.slice(i):'', base=i>-1?url.slice(0,i):url;
    var heeft=KEYS.some(function(k){ return base.indexOf(k+'=')>-1; });
    return heeft?url:base+(base.indexOf('?')>-1?'&':'?')+extra+hash;
  }
  // 3 dec 2026: gaf de bezoeker Akkoord voor advertentiecookies, dan via de Shopify-winkel (?dpok=1&naar=) naar de kassa.
  // Het thema (layout/theme.liquid, na content_for_header) zet daar de toestemming in Shopify en stuurt meteen door.
  // Zonder Akkoord of zonder pixel: rechtstreeks naar de kassa, zoals altijd.
  function brug(url){
    try{ if(!(window.DP_PIXEL&&DP_PIXEL.meta)) return url; var k=JSON.parse(localStorage.getItem('dpToestemming')||'null'); if(!k||!k.m||!(k.t>Date.now()-365*864e5)) return url; }catch(e){ return url; }
    var m=/^https:\/\/bkxrfh-xz\.myshopify\.com(\/(?:cart|checkout)[^#]*)/.exec(url||''); if(!m) return url;
    return 'https://bkxrfh-xz.myshopify.com/?dpok=1&naar='+encodeURIComponent(m[1]);
  }
  var plek='';
  document.addEventListener('click',function(e){
    var el=e.target&&e.target.closest&&e.target.closest('a,button');
    if(!el) return;
    var s=el.closest('.sticky-cta')?'sticky':(el.closest('.hero')?'hero':(el.closest('.modal')?'keuzevenster':((el.closest('section[id],div[id]')||{}).id||'')));
    if(el.hasAttribute('data-order')||(el.href&&/myshopify\.com/.test(el.href))) plek=s||plek;
    // gewone kassalinks (cadeau, vergelijk): tags erbij en meten
    if(el.tagName==='A'&&el.href&&/myshopify\.com/.test(el.href)&&el.href.indexOf('dpok=1')<0){
      el.href=brug(versier(el.href));
      meet(el.getAttribute('data-umami-event-pakket')||pakketUit(el.href));
    }
  },true);
  function pakketUit(u){ return /selling_plan/.test(u)?(/quantity%3D2/.test(u)?'club2':'club'):(/54119430684938/.test(u)?'3':(/54119430652170/.test(u)?'2':'1')); }
  var PRIJS={'1':29.95,'2':49.95,'3':64.95,'club':19.95,'club2':39.90};
  function meet(pakket){
    try{ if(window.dpMeta) dpMeta('AddToCart',{content_name:'Droompleisters Slaappleisters',content_type:'product',content_category:String(pakket||''),value:PRIJS[pakket]||29.95,currency:'EUR'}); }catch(e){}
    try{ if(window.umami&&umami.track) return umami.track('naar-kassa',{pakket:String(pakket||''),plek:plek||'onbekend',pagina:location.pathname,bron:(bron&&bron.utm_source)||'direct',campagne:(bron&&bron.utm_campaign)||''}); }catch(e){}
  }
  window.dpVersier=versier;
  window.dpKassa=function(url,pakket){
    var doel=brug(versier(url)), weg=false;
    function ga(){ if(weg) return; weg=true; location.href=doel; }
    var p=meet(pakket||pakketUit(url));
    if(p&&p.then){ p.then(ga,ga); setTimeout(ga,400); } else ga();
  };
})();

(function(){
  // --- scroll reveals: rect-check werkt ook waar IO stilstaat ----------
  var pending=Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  function checkReveals(){
    if(!pending.length){clearInterval(revTimer);return;}
    var vh=window.innerHeight||document.documentElement.clientHeight;
    pending=pending.filter(function(el){
      var r=el.getBoundingClientRect();
      if(r.top<vh-30&&r.bottom>0){el.classList.add('in');return false;}
      return true;
    });
  }
  var revTimer=setInterval(checkReveals,600);
  window.addEventListener('scroll',checkReveals,{passive:true});
  window.addEventListener('resize',checkReveals);
  checkReveals();

  // --- adaptieve navigatie: donker boven de hero, parelwit daarna ------
  var nav=document.getElementById('siteNav'), heroEl=document.querySelector('.hero');
  function paintNav(){
    if(!nav||!heroEl) return;
    nav.classList.toggle('lit',window.scrollY>heroEl.offsetHeight-120);
  }
  window.addEventListener('scroll',paintNav,{passive:true});
  paintNav();

  // --- starfields -----------------------------------------------------
  document.querySelectorAll('.starfield').forEach(function(field){
    var n=parseInt(field.dataset.stars||'50',10);
    for(var i=0;i<n;i++){
      var s=document.createElement('span');
      s.className='star';
      var size=(Math.random()*1.8+.6).toFixed(1);
      s.style.width=size+'px'; s.style.height=size+'px';
      s.style.left=(Math.random()*100).toFixed(2)+'%';
      s.style.top=(Math.random()*100).toFixed(2)+'%';
      s.style.setProperty('--tw',(Math.random()*3+2.4).toFixed(1)+'s');
      s.style.setProperty('--td',(Math.random()*4).toFixed(1)+'s');
      field.appendChild(s);
    }
  });

  // --- faq accordion --------------------------------------------------
  document.querySelectorAll('.faq-item').forEach(function(item){
    var q=item.querySelector('.faq-q'), a=item.querySelector('.faq-a');
    q.addEventListener('click',function(){
      var open=item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(function(other){
        other.classList.remove('open');
        other.querySelector('.faq-a').style.maxHeight='0px';
        other.querySelector('.faq-q').setAttribute('aria-expanded','false');
      });
      if(!open){
        item.classList.add('open');
        a.style.maxHeight=a.scrollHeight+'px';
        q.setAttribute('aria-expanded','true');
      }
    });
  });

  // --- sticky mobile cta ----------------------------------------------
  var sticky=document.getElementById('stickyCta'), bestel=document.getElementById('bestel');
  if(sticky){
    window.addEventListener('scroll',function(){
      var past=heroEl?window.scrollY>heroEl.offsetHeight*.75:window.scrollY>360;
      var inPricing=false;
      if(bestel){
        var r=bestel.getBoundingClientRect();
        inPricing=r.top<window.innerHeight&&r.bottom>0;
      }
      sticky.classList.toggle('show',past&&!inPricing);
    },{passive:true});
  }

  // --- order modal ----------------------------------------------------
  var modal=document.getElementById('orderModal');
  var lastFocus=null;
  var inertTargets=['.topbar','#siteNav','main','footer','#stickyCta'];
  function setInert(on){inertTargets.forEach(function(sel){var el=document.querySelector(sel);if(el){if(on)el.setAttribute('inert','');else el.removeAttribute('inert');}});}
  function euro(n){ return '€'+n.toFixed(2).replace('.',','); }
  function updateTotal(){
    var checked=modal.querySelector('input[name=bundel]:checked');
    if(!checked) return;
    var price=parseFloat(checked.dataset.price||'0'), boxes=parseInt(checked.dataset.boxes||'1',10), club=checked.dataset.club==='1';
    var landEl=document.getElementById('f-land'); var be=landEl&&landEl.value==='België';
    var ship=(!club&&be&&boxes<2)?4.95:0;
    var total=price+ship;
    var line, note;
    if(club){
      line='Vandaag: <b>'+euro(price)+'</b> · daarna '+euro(price)+' elke 30 dagen · altijd gratis verzending';
      note='Bestelling met betaalverplichting · met je eerste betaling geef je een machtiging: daarna '+euro(price)+' elke 30 dagen via automatische incasso of je creditcard · opzeggen kan altijd, zonder termijn.';
    }else if(ship>0){
      line='Totaal: <b>'+euro(total)+'</b> · incl. €4,95 verzending naar België';
      note='Bestelling met betaalverplichting · eenmalige betaling · 14 dagen bedenktijd · 30 nachten garantie op je eerste doos.';
    }else{
      line='Totaal: <b>'+euro(total)+'</b> · gratis verzending';
      note='Bestelling met betaalverplichting · eenmalige betaling · 14 dagen bedenktijd · 30 nachten garantie op je eerste doos.';
    }
    var totalEl=document.getElementById('modalTotal');
    if(totalEl) totalEl.innerHTML=line;
    var btnTotal=document.getElementById('orderBtnTotal');
    if(btnTotal) btnTotal.textContent=euro(total);
    var noteEl=document.getElementById('orderNote');
    if(noteEl) noteEl.textContent=note;
    var hidden=document.getElementById('orderTotaal');
    if(hidden) hidden.value=euro(total)+(club?' (Droomclub, elke 30 dagen)':'');
    var hv=document.getElementById('orderVerzending');
    if(hv) hv.value=ship>0?euro(ship):'gratis';
    var nx=modal.querySelector('input[name=_next]');
    if(nx) nx.value=location.origin+location.pathname+'?bevestigd=bestelling&bundel='+checked.id.slice(1);
  }
  var landSel=document.getElementById('f-land');
  if(landSel) landSel.addEventListener('change',updateTotal);
  // ritme alleen bij club, cadeau-kaartje
  function syncClubUI(){
    var checked=modal.querySelector('input[name=bundel]:checked'); var fc=document.getElementById('freqChoice');
    if(fc&&checked) fc.hidden=checked.dataset.club!=='1';
  }
  modal.querySelectorAll('input[name=bundel]').forEach(function(r){ r.addEventListener('change',syncClubUI); });
  syncClubUI();
  var giftOpt=document.getElementById('giftOpt'), giftMsg=document.getElementById('giftMsg');
  if(giftOpt&&giftMsg) giftOpt.addEventListener('change',function(){ giftMsg.hidden=!giftOpt.checked; });
  function openModal(bundle){
    if(window.DP_SHOP&&DP_SHOP[bundle]){ if(window.dpKassa) dpKassa(DP_SHOP[bundle],bundle); else location.href=DP_SHOP[bundle]; return; }
    if(bundle){var isC=String(bundle).indexOf('club')===0; var r=document.getElementById(isC?'bclub':'b1'); if(r) r.checked=true; var am=document.getElementById('f-aantal'); var n=bundle==='club2'?'2':(isC?'1':String(bundle)); if(am&&/^[123]$/.test(n)) am.value=n;}
    updateTotal(); syncShop();
    lastFocus=document.activeElement;
    modal.classList.add('open');
    document.body.style.overflow='hidden';
    setInert(true);
    var first=modal.querySelector('input[type=radio]:checked')||modal.querySelector('input,button');
    if(first) first.focus();
  }
  function closeModal(){
    modal.classList.remove('open');
    document.body.style.overflow='';
    setInert(false);
    if(lastFocus){ lastFocus.focus(); lastFocus=null; }
  }
  modal.querySelectorAll('input[name=bundel]').forEach(function(r){
    r.addEventListener('change',updateTotal);
  });
  updateTotal();
  // winkelmodus: losse dozen naar de Shopify-kassa, Droomclub blijft reserveren
  var shopForm=document.querySelector('form[data-shopform]');
  function syncShop(){
    if(!shopForm) return;
    var c=shopForm.querySelector('input[name=keuze]:checked'); if(!c) return;
    var isShop=!!c.dataset.shop, cf=document.getElementById('clubFields'), lg=document.getElementById('orderLegal'), sb=document.getElementById('orderSubmit');
    if(cf){ cf.hidden=isShop; cf.querySelectorAll('input').forEach(function(i){ i.required=!isShop; }); }
    if(lg) lg.textContent=c.dataset.legal||(isShop?lg.dataset.shopText:lg.dataset.clubText);
    if(sb&&c.dataset.btn) sb.textContent=c.dataset.btn;
  }
  if(shopForm){
    shopForm.querySelectorAll('input[name=keuze]').forEach(function(r){ r.addEventListener('change',syncShop); });
    shopForm.addEventListener('submit',function(e){ var c=shopForm.querySelector('input[name=keuze]:checked'); if(c&&c.dataset.shop){ e.preventDefault(); e.stopImmediatePropagation(); if(window.dpKassa) dpKassa(c.dataset.shop,(c.id||"").replace(/^b/,"")); else location.href=c.dataset.shop; } });
    syncShop();
  }
  document.querySelectorAll('[data-order]').forEach(function(btn){
    btn.addEventListener('click',function(e){ e.preventDefault(); openModal(btn.dataset.order); });
  });
  document.addEventListener('dp:order',function(e){ openModal(e.detail); });
  modal.addEventListener('click',function(e){ if(e.target===modal) closeModal(); });
  modal.querySelector('[data-close]').addEventListener('click',closeModal);
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&modal.classList.contains('open')) closeModal();
    if(e.key==='Tab'&&modal.classList.contains('open')){
      var focusables=Array.prototype.filter.call(
        modal.querySelectorAll('button,input,select,[href]'),
        function(el){ return !el.disabled&&el.offsetParent!==null; }
      );
      if(!focusables.length) return;
      var first=focusables[0],last=focusables[focusables.length-1],a=document.activeElement;
      if(e.shiftKey&&(a===first||!modal.contains(a))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(a===last||!modal.contains(a))){e.preventDefault();first.focus();}
    }
  });

  // --- submit-state: voorkom dubbele inzendingen ------------------------
  document.querySelectorAll('form[action*="/dp/"]').forEach(function(f){
    f.addEventListener('submit',function(){
      var b=f.querySelector('button[type=submit]');
      if(b){ b.disabled=true; b.dataset.txt=b.innerHTML; b.textContent='Versturen…'; setTimeout(function(){ if(b.disabled){ b.disabled=false; b.innerHTML=b.dataset.txt; } },8000); }
    });
  });
  window.addEventListener('pageshow',function(){
    document.querySelectorAll('button[type=submit][disabled]').forEach(function(b){
      b.disabled=false;
      if(b.dataset.txt) b.innerHTML=b.dataset.txt;
    });
  });

  // --- _next meeschalen met het actieve domein --------------------------
  document.querySelectorAll('input[name=_next]').forEach(function(i){
    if(i.value.indexOf('bedankt.html')>-1){ i.value=location.origin+'/bedankt.html'; return; }
    var q=(i.value.split('?')[1]||'bevestigd=bestelling');
    i.value=location.origin+location.pathname+'?'+q;
  });

  // --- bevestigingsmodal na redirect ------------------------------------
  var confirmModal=document.getElementById('confirmModal');
  function closeConfirm(){ confirmModal.classList.remove('open'); document.body.style.overflow=''; setInert(false); var b=document.querySelector('.brand'); if(b) b.focus(); }
  confirmModal.querySelectorAll('[data-close-confirm]').forEach(function(b){ b.addEventListener('click',closeConfirm); });
  confirmModal.addEventListener('click',function(e){ if(e.target===confirmModal) closeConfirm(); });
  var mConf=location.search.match(/[?&]bevestigd=(bestelling|droomclub|contact|verkooppunt)/);
  if(mConf){
    var t=document.getElementById('confirmTitle'), x=document.getElementById('confirmText');
    if(mConf[1]==='bestelling'){
      t.textContent='Bestelling geplaatst';
      var PAY={}; /* betaalpagina's per pakket, bijv. {club:'https://...',1:'https://...',2:'https://...',3:'https://...'} zodra de betaalkoppeling (Mollie: iDEAL, Bancontact, creditcard, SEPA-incasso) actief is */
      var mB=location.search.match(/[?&]bundel=(club2?|[123])/);
      var isClub=mB&&mB[1].indexOf('club')===0;
      if(mB&&PAY[mB[1]]){
        var pn=document.getElementById('payNow'); pn.href=PAY[mB[1]]; pn.style.display='inline-flex';
        document.getElementById('payMethods').style.display='block';
        document.getElementById('confirmClose').className='btn btn-pearl';
        x.textContent='Nog één stap: rond je betaling af. Daarna verwerken we je bestelling automatisch: vóór 15:00 besteld, morgen in huis.';
      }else{
        x.textContent=(isClub?'Welkom bij de Droomclub! Je eerste doos gaat meteen de deur uit; na 3 maanden lidmaatschap volgt je welkomstbox met satijnen slaapmasker. ':'Bedankt! ')+'Je bestelling wordt automatisch verwerkt. Je ontvangt je bevestiging en track & trace per e-mail; vóór 15:00 besteld, morgen in huis.';
      }
    }else if(mConf[1]==='verkooppunt'){
      t.textContent='Aanmelding ontvangen';
      x.textContent='Bedankt voor je aanmelding als verkooppunt. Binnen één werkdag mailen we je de inkoopprijzen en voorwaarden. Geen mail gezien? Kijk even in je spam-map.';
    }else if(mConf[1]==='contact'){
      t.textContent='Bericht ontvangen';
      x.textContent='Bedankt voor je bericht. We reageren binnen één werkdag op het e-mailadres dat je opgaf.';
    }else{
      t.textContent='Je Droombrief komt eraan';
      x.textContent='Je aanmelding is binnen. Eén mail per maand met een avondritueel, een slaaptip en het clubnieuws. Uitschrijven kan altijd met één klik.';
    }
    confirmModal.classList.add('open');
    document.body.style.overflow='hidden';
    setInert(true); document.getElementById('confirmTitle').focus();
    history.replaceState(null,'',location.pathname+location.hash);
  }

  // --- juridische modal -------------------------------------------------
  var LEGAL={
    voorwaarden:{
      title:'Algemene voorwaarden',
      html:'<h4>Bestellen &amp; betalen</h4><p>Je rekent direct af met creditcard, PayPal, Klarna, Apple Pay of Google Pay. Je bestelling wordt automatisch verwerkt en je ontvangt meteen een bevestiging per e-mail. Alle prijzen zijn in euro en inclusief btw.</p><h4>Verzending en levering</h4><p>Verzending is gratis in heel Nederland. Naar België is verzending gratis vanaf 2 dozen; voor 1 losse doos rekenen we €4,95. Droomclub-leden betalen nooit verzendkosten. Vóór 15:00 besteld, morgen in huis: gratis verzonden vanuit Nederland, met track &amp; trace.</p><h4>Droomclub</h4><p>Als lid ontvang je elke 30 dagen automatisch één doos voor €19,95, gratis verzonden. De vervolgbetalingen lopen automatisch via je creditcard, Apple Pay of Google Pay; in je account zie je altijd wanneer de volgende afschrijving is. Geen minimale looptijd en geen opzegtermijn: overslaan, pauzeren of opzeggen kan altijd via de link in elke mail of via info@droompleisters.nl.</p><h4>Garantie</h4><p>Je hebt 30 nachten slaapgarantie op je eerste doos. Ben je niet tevreden, dan krijg je je aankoopbedrag terug; ongeopende dozen uit een bundel vergoeden we ook. Mail hiervoor naar info@droompleisters.nl.</p><h4>Contact</h4><p>Droompleisters · Voorstraat 9, 4132 AM Vianen, Nederland · info@droompleisters.nl</p>'
    },
    privacy:{
      title:'Privacybeleid',
      html:'<h4>Welke gegevens</h4><p>Wij verwerken alleen de gegevens die je zelf invult bij een bestelling of Droomclub-aanmelding: naam, e-mailadres, telefoonnummer (optioneel) en bezorgadres.</p><h4>Waarvoor</h4><p>Je gegevens gebruiken we uitsluitend om je bestelling en, als je lid bent, je Droomclub-leveringen af te handelen en om je de Droombrief te sturen als je je daarvoor aanmeldt (maximaal één mail per maand). Je betaling verloopt via onze betaalprovider; wij zien geen rekening- of kaartgegevens. Uitschrijven kan altijd met één klik.</p><h4>Delen &amp; bewaren</h4><p>We verkopen je gegevens nooit en delen ze alleen met partijen die nodig zijn voor de afhandeling, zoals de bezorgdienst. Je kunt altijd inzage of verwijdering vragen via info@droompleisters.nl.</p>'
    },
    retour:{
      title:'Retour & herroeping',
      html:'<h4>Wettelijk herroepingsrecht</h4><p>Je hebt bij koop op afstand het recht je bestelling binnen 14 dagen na ontvangst (bij de Droomclub: na ontvangst van je eerste levering) zonder opgave van reden te herroepen. Ongeopende dozen kun je binnen die termijn retourneren; na ontvangst betalen wij het aankoopbedrag van de geretourneerde dozen terug. Om hygiënische redenen kunnen geopende dozen niet worden geretourneerd, behalve via de slaapgarantie hieronder.</p><h4>30 nachten slaapgarantie</h4><p>Bovenop het herroepingsrecht geldt onze slaapgarantie: probeer je eerste doos 30 nachten. Niet tevreden? Mail naar info@droompleisters.nl en je krijgt je aankoopbedrag terug, inclusief ongeopende dozen uit een bundel.</p><h4>Retouradres</h4><p>Droompleisters · Voorstraat 9, 4132 AM Vianen, Nederland. Meld je retour altijd eerst per e-mail, dan ontvang je instructies.</p>'
    }
  };
  var legalModal=document.getElementById('legalModal'), legalLast=null;
  function closeLegal(){ legalModal.classList.remove('open'); document.body.style.overflow=''; setInert(false); if(legalLast){ legalLast.focus(); legalLast=null; } }
  document.querySelectorAll('[data-legal]').forEach(function(btn){
    btn.addEventListener('click',function(){
      var d=LEGAL[btn.dataset.legal]; if(!d) return;
      document.getElementById('legalTitle').textContent=d.title;
      document.getElementById('legalBody').innerHTML=d.html;
      legalLast=btn;
      legalModal.classList.add('open');
      document.body.style.overflow='hidden';
      setInert(true); document.getElementById('legalTitle').focus();
    });
  });
  legalModal.querySelector('[data-close-legal]').addEventListener('click',closeLegal);
  legalModal.addEventListener('click',function(e){ if(e.target===legalModal) closeLegal(); });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){
      if(legalModal.classList.contains('open')) closeLegal();
      if(confirmModal.classList.contains('open')) closeConfirm();
    }
    if(e.key==='Tab'){
      var openM=[legalModal,confirmModal].filter(function(m){return m.classList.contains('open')})[0];
      if(!openM) return;
      var f=Array.prototype.filter.call(openM.querySelectorAll('button,input,select,[href],[tabindex="0"]'),function(el){return !el.disabled&&el.offsetParent!==null;});
      if(!f.length) return;
      var first=f[0],last=f[f.length-1],a=document.activeElement;
      if(e.shiftKey&&(a===first||!openM.contains(a))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(a===last||!openM.contains(a))){e.preventDefault();first.focus();}
    }
  });

  var reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- scroll progress bar --------------------------------------------
  var bar=document.getElementById('progressBar');
  function paintProgress(){
    var h=document.documentElement.scrollHeight-window.innerHeight;
    bar.style.width=(h>0?(window.scrollY/h)*100:0)+'%';
  }
  window.addEventListener('scroll',paintProgress,{passive:true});
  paintProgress();

  // --- leverbelofte: ma-vr voor 15:00 besteld = morgen in huis (NL); na 15:00 = volgende werkdag weg; weekend = dinsdag --
  var DAGEN=['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'], MAANDEN=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
  function nlNow(){ try{ return new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Amsterdam'})); }catch(e){ return new Date(); } }
  function nextWorkday(d){ var x=new Date(d); x.setDate(x.getDate()+1); while(x.getDay()===0||x.getDay()===6) x.setDate(x.getDate()+1); return x; }
  function fmt(d){ return DAGEN[d.getDay()]+' '+d.getDate()+' '+MAANDEN[d.getMonth()]; }
  var LAUNCH=Date.parse((document.querySelector('meta[name="launch"]')||{}).content||'')||Infinity; /* geen meta = wachtlijst zonder datum */
  function preLaunch(){ return Date.now()<LAUNCH; }
  function pad2(n){ return String(n).padStart(2,'0'); }
  function tickLaunch(){
    if(!isFinite(LAUNCH)) return;
    var s=Math.max(0,Math.floor((LAUNCH-Date.now())/1000)), d=Math.floor(s/86400), h=Math.floor(s%86400/3600), mi=Math.floor(s%3600/60), se=s%60;
    var v={d:d,h:pad2(h),m:pad2(mi),s:pad2(se)};
    document.querySelectorAll('[data-cd]').forEach(function(el){ el.textContent=v[el.dataset.cd]; });
    var short=d>0?(d+(d===1?' dag':' dagen')+(d<7?' en '+h+' uur':'')):(h+' uur en '+mi+' min');
    document.querySelectorAll('[data-cd-short]').forEach(function(el){ el.textContent=short; });
    if(!preLaunch()) document.documentElement.classList.add('launched');
  }
  tickLaunch(); setInterval(tickLaunch,1000);
  var CUTOFF_H=15;
  function beforeCutoff(now){ var d=now.getDay(); return d>=1&&d<=5&&now.getHours()<CUTOFF_H; }
  function arriveDate(now,be){
    var ship=beforeCutoff(now)?new Date(now):nextWorkday(now); /* vóór 15:00 op werkdag: vandaag weg, anders volgende werkdag */
    var a=new Date(ship); a.setDate(a.getDate()+1);            /* bezorging dag na verzending (vr verzonden = za in huis) */
    if(be) a=nextWorkday(a);
    return a;
  }
  function deliveryText(be){
    if(preLaunch()) return isFinite(LAUNCH)?'Verzending start binnenkort.':'Reserveer nu zonder te betalen. Zodra bestellen kan, krijg je als eerste de bestellink.';
    var now=nlNow(), day=now.getDay(), arrive=arriveDate(now,be);
    if(be) return 'Naar Belgi\u00eb: verwacht in huis <b>'+fmt(arrive)+'</b>.';
    if(beforeCutoff(now)) return '<b>V\u00f3\u00f3r 15:00 besteld, morgen in huis</b>: '+fmt(arrive)+'. Gratis verzending.';
    return 'Bestel nu, dan ligt je pakket <b>'+fmt(arrive)+'</b> op de mat. Gratis verzending.';
  }
  function renderDelivery(){
    var be=document.getElementById('f-land')&&document.getElementById('f-land').value==='Belgi\u00eb';
    document.querySelectorAll('[data-delivery]').forEach(function(el){ el.innerHTML=deliveryText(el.closest('#orderModal')?be:false); });
    var c=document.getElementById('cutoffLeft'); if(c&&preLaunch()&&!isFinite(LAUNCH)){ c.textContent=''; } else if(c&&preLaunch()){ var dd=Math.ceil((LAUNCH-Date.now())/86400000); c.textContent='Nog '+dd+(dd===1?' dag':' dagen')+' tot de verzending start.'; } else if(c){ var n=nlNow(); if(beforeCutoff(n)){ var ms=new Date(n.getFullYear(),n.getMonth(),n.getDate(),CUTOFF_H,0,0)-n; var h=Math.floor(ms/3600000), mi=Math.floor(ms%3600000/60000); c.textContent=(ms>0)?'Nog '+(h>0?h+' uur en ':'')+mi+' minuten om het morgen in huis te hebben.':''; } else { c.textContent=''; } }
  }
  renderDelivery(); setInterval(renderDelivery,60000);
  if(document.getElementById('f-land')) document.getElementById('f-land').addEventListener('change',renderDelivery);

  var cd=document.getElementById('cdown');
  function tickCd(){
    var now=new Date(), end=new Date(now);
    end.setHours(15,0,0,0);
    if(end<now) end.setDate(end.getDate()+1);
    var s=Math.floor((end-now)/1000);
    var hh=String(Math.floor(s/3600)).padStart(2,'0'),
        mm=String(Math.floor(s%3600/60)).padStart(2,'0'),
        ss=String(s%60).padStart(2,'0');
    cd.textContent=hh+':'+mm+':'+ss;
  }
  if(cd){ tickCd(); setInterval(tickCd,1000); }

  // --- stat counters ---------------------------------------------------
  var counted=false;
  function runCounters(){
    if(counted) return;
    var els=document.querySelectorAll('[data-count]');
    if(!els.length) return;
    var r=els[0].getBoundingClientRect();
    if(r.top>window.innerHeight||r.bottom<0) return;
    counted=true;
    els.forEach(function(el){
      var target=parseFloat(el.dataset.count), dec=parseInt(el.dataset.decimals||'0',10),
          suf=el.dataset.suffix||'', group=el.dataset.group==='1', t0=null, dur=1600;
      function frame(ts){
        if(!t0) t0=ts;
        var p=Math.min((ts-t0)/dur,1), eased=1-Math.pow(1-p,3), val=target*eased;
        var txt=dec?val.toFixed(dec).replace('.',','):Math.round(val).toString();
        if(group) txt=txt.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
        el.textContent=txt+suf;
        if(p<1) requestAnimationFrame(frame);
      }
      if(reduceMotion){ el.textContent=(dec?target.toFixed(dec).replace('.',','):(group?String(target).replace(/\B(?=(\d{3})+(?!\d))/g,'.'):target))+suf; }
      else requestAnimationFrame(frame);
    });
  }
  window.addEventListener('scroll',runCounters,{passive:true});
  runCounters();

  // --- shooting stars ---------------------------------------------------
  if(!reduceMotion){
    document.querySelectorAll('[data-shooting]').forEach(function(field){
      setInterval(function(){
        if(document.hidden) return;
        var s=document.createElement('span');
        s.className='shooting';
        s.style.left=(Math.random()*55)+'%';
        s.style.top=(Math.random()*45)+'%';
        field.appendChild(s);
        setTimeout(function(){ s.remove(); },1700);
      },5200+Math.random()*2600);
    });
  }

  // --- cursor glow (desktop) --------------------------------------------
  var glow=document.getElementById('cursorGlow');
  if(glow&&!reduceMotion&&window.matchMedia('(hover:hover) and (min-width:1024px)').matches){
    var gx=0,gy=0,tx=0,ty=0,shown=false,running=false;
    document.addEventListener('mousemove',function(e){
      tx=e.clientX; ty=e.clientY;
      if(!shown){ shown=true; glow.style.opacity='1'; }
      if(!running){ running=true; requestAnimationFrame(loop); }
    });
    function loop(){
      gx+=(tx-gx)*.12; gy+=(ty-gy)*.12;
      if(Math.abs(tx-gx)<.3&&Math.abs(ty-gy)<.3){ gx=tx; gy=ty; running=false; }
      glow.style.transform='translate('+(gx-280)+'px,'+(gy-280)+'px)';
      if(running) requestAnimationFrame(loop);
    }
  }
})();

(function(){
  // navigatie: parelwit op pagina's zonder donkere hero
  var nav=document.getElementById('siteNav');
  if(nav&&!document.querySelector('.hero')) nav.classList.add('lit');
  // hamburger + mobiel menu
  var burger=document.getElementById('navBurger'), mm=document.getElementById('mobileMenu');
  if(burger&&mm){
    function setMenu(open){
      mm.classList.toggle('open',open);
      burger.classList.toggle('is-open',open);
      burger.setAttribute('aria-expanded',open?'true':'false');
      burger.setAttribute('aria-label',open?'Menu sluiten':'Menu openen');
      document.body.classList.toggle('menu-open',open);
      document.body.style.overflow=(open||document.querySelector('.modal-back.open'))?'hidden':'';
      if(open){ var nb=nav?nav.getBoundingClientRect().bottom:78; mm.style.paddingTop=Math.round(nb+18)+'px'; var f=mm.querySelector('a'); if(f) f.focus(); }
    }
    burger.addEventListener('click',function(){ setMenu(!mm.classList.contains('open')); });
    mm.querySelectorAll('a').forEach(function(a){ a.addEventListener('click',function(){ setMenu(false); }); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&mm.classList.contains('open')){ setMenu(false); burger.focus(); } });
    window.addEventListener('resize',function(){ if(window.innerWidth>900&&mm.classList.contains('open')) setMenu(false); });
  }
  // productpagina: galerij + bundelkeuze
  var mainImg=document.getElementById('pdpMain');
  if(mainImg){
    document.querySelectorAll('.pdp-thumb').forEach(function(t){
      t.addEventListener('click',function(){
        mainImg.style.opacity='0';
        setTimeout(function(){ mainImg.src=t.dataset.src; mainImg.alt=t.dataset.alt||''; mainImg.style.opacity='1'; },180);
        document.querySelectorAll('.pdp-thumb').forEach(function(x){ x.classList.toggle('active',x===t); });
      });
    });
  }
  var pdpOrder=document.getElementById('pdpOrder');
  if(pdpOrder){
    var price=document.getElementById('pdpPrice'), per=document.getElementById('pdpPer');
    document.querySelectorAll('input[name=pdpBundle]').forEach(function(r){
      r.addEventListener('change',function(){
        pdpOrder.dataset.order=r.value;
        var im=document.getElementById('pdpMain');
        if(im&&r.dataset.img&&im.getAttribute('src')!==r.dataset.img){im.src=r.dataset.img;var th=document.querySelector('.pdp-thumb[data-src="'+r.dataset.img+'"]');if(th&&th.dataset.alt)im.alt=th.dataset.alt;document.querySelectorAll('.pdp-thumb').forEach(function(t){t.classList.toggle('active',t.dataset.src===r.dataset.img);t.setAttribute('aria-current',t.dataset.src===r.dataset.img?'true':'false');});}
        if(price) price.textContent=r.dataset.price;
        if(per) per.textContent=r.dataset.per;
        var pn=document.getElementById('pdpNote'); if(pn&&r.dataset.note) pn.textContent=r.dataset.note;
        if(r.dataset.cta) pdpOrder.textContent=r.dataset.cta;
      });
    });
  }
  // slaaptest
  var qz=document.getElementById('quiz');
  if(qz){
    var data=JSON.parse(qz.getAttribute('data-quiz')), body=document.getElementById('quizBody'), bar=document.getElementById('quizBar'), step=document.getElementById('quizStep'), back=document.getElementById('quizBack');
    var answers=[], idx=0, letters='ABCD';
    function esc(s){return s.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
    function render(){
      var q=data.q[idx];
      bar.style.width=Math.round(idx/data.q.length*100)+'%';
      step.textContent='Vraag '+(idx+1)+' van '+data.q.length;
      back.hidden=idx===0;
      var h='<h2 class="quiz-q">'+esc(q.t)+'</h2><div class="quiz-opts" role="group" aria-label="'+esc(q.t)+'">';
      q.a.forEach(function(a,i){ h+='<button type="button" class="quiz-opt" data-k="'+esc(a.k)+'"><span class="k" aria-hidden="true">'+letters[i]+'</span><span>'+esc(a.t)+'</span></button>'; });
      body.innerHTML=h+'</div>';
      var first=body.querySelector('.quiz-opt'); if(first&&idx>0) first.focus();
      body.querySelectorAll('.quiz-opt').forEach(function(b){ b.addEventListener('click',function(){ answers[idx]=b.dataset.k; if(idx<data.q.length-1){ idx++; render(); } else { result(); } }); });
    }
    function result(){
      var score={P:0,L:0,R:0,M:0}, sev=0, tryFirst=false, duo=false, gift=false;
      answers.forEach(function(k){ if(score.hasOwnProperty(k)) score[k]++; if(k==='s1') sev=1; if(k==='s2') sev=2; if(k==='s3') sev=3; if(k==='try') tryFirst=true; if(k==='duo') duo=true; if(k==='gift') gift=true; });
      var best='P', max=-1; ['P','L','R','M'].forEach(function(k){ if(score[k]>max){ max=score[k]; best=k; } });
      var r=data.r[best];
      bar.style.width='100%'; step.textContent='Jouw resultaat'; back.hidden=true;
      var reco, order;
      if(gift){ reco={rh:'Ons advies als cadeau', h:'Eén doos, mooi verpakt', p:'Een losse doos is het mooiste cadeau: 30 nachten, gratis verzonden in Nederland, met 30 nachten garantie. Wordt het een blijvertje? Dan kan de ontvanger zelf lid worden voor €19,95 per doos.', btn:'Bestel 1 doos · €29,95', order:'1', alt:'Of geef de Droomclub cadeau', altOrder:'club'}; }
      else if(tryFirst){ reco={rh:'Ons eerlijke advies', h:'Begin met één doos', p:'Je wilt eerst rustig proberen. Prima: één doos, €29,95, gratis verzonden in Nederland, 30 nachten garantie. Bevalt het ritueel? Dan is de Droomclub daarna €10 per doos goedkoper.', btn:'Bestel 1 doos · €29,95', order:'1', alt:'Toch meteen lid worden · €19,95 per doos', altOrder:'club'}; }
      else if(duo){ reco={rh:'Ons advies voor jullie samen', h:'Droomclub voor twee', p:'Elke 30 dagen twee dozen in één pakket voor 2 × €19,95, altijd gratis verzonden, met een welkomstbox na 3 maanden lidmaatschap. Pauzeren of opzeggen kan altijd.', btn:'Word lid voor twee · €39,90', order:'club2', alt:'Liever eerst één doos proberen', altOrder:'1'}; }
      else { reco={rh:'Ons advies', h:sev>=2?'De Droomclub, omdat ritme wint':'De Droomclub, zonder gedoe', p:(sev>=2?'Bij meerdere onrustige nachten per week is het ritme belangrijker dan één goede nacht. ':'')+'Als lid ligt er elke 30 dagen automatisch een nieuwe doos voor €19,95 op de mat, gratis verzonden, met een welkomstbox na 3 maanden lidmaatschap. Geen looptijd, geen opzegtermijn, 30 nachten garantie.', btn:'Word lid · €19,95 per doos', order:'club', alt:'Liever eerst één doos proberen · €29,95', altOrder:'1'}; }
      var h='<div class="quiz-result"><p class="eyebrow">Jouw slaaptype</p><h2>'+esc(r.name)+'</h2><p class="lead">'+esc(r.text)+'</p><ul class="quiz-tips">';
      r.tips.forEach(function(t){ h+='<li>'+esc(t)+'</li>'; });
      h+='</ul><div class="quiz-why"><b>Waarom een Droompleister bij jou past.</b> '+esc(r.why)+(r.url?' <a href="'+esc(r.url)+'" style="color:var(--gold-deep)">'+esc(r.urlTitle)+'</a>':'')+'</div>';
      h+='<div class="quiz-reco"><p class="rh">'+esc(reco.rh)+'</p><h3>'+esc(reco.h)+'</h3><p>'+esc(reco.p)+'</p><div class="club-cta"><a class="btn btn-gold" href="slaappleisters.html#bestel" data-order="'+reco.order+'">'+esc(reco.btn)+'</a><a class="btn btn-pearl" href="slaappleisters.html#bestel" data-order="'+reco.altOrder+'">'+esc(reco.alt)+'</a></div></div>';
      if(gift) h+='<p class="more-link"><a href="cadeau.html">Alles over Droompleisters cadeau geven</a></p>';
      h+='<p class="quiz-again"><button type="button" id="quizAgain">Opnieuw doen</button> · <a href="droomclub.html" style="color:var(--gold-deep)">Alles over de Droomclub</a></p></div>';
      body.innerHTML=h;
      body.querySelectorAll('[data-order]').forEach(function(btn){ btn.addEventListener('click',function(e){ e.preventDefault(); document.dispatchEvent(new CustomEvent('dp:order',{detail:btn.dataset.order})); }); });
      document.getElementById('quizAgain').addEventListener('click',function(){ answers=[]; idx=0; render(); qz.scrollIntoView({behavior:'smooth',block:'start'}); });
      var rh=body.querySelector('h2'); if(rh){ rh.setAttribute('tabindex','-1'); rh.focus(); }
    }
    back.addEventListener('click',function(){ if(idx>0){ idx--; render(); } });
    render();
  }
  // exit-prompt: één keer per bezoeker, alleen desktop, niet als een modal open is
  var ep=document.getElementById('exitPrompt');
  if(ep&&window.matchMedia('(hover:hover) and (min-width:900px)').matches){
    var seen=false; try{ seen=localStorage.getItem('dpExit')==='1'; }catch(e){}
    function closeExit(){ ep.classList.remove('open'); ep.hidden=true; }
    if(!seen){
      var armed=false; setTimeout(function(){ armed=true; },15000);
      document.addEventListener('mouseleave',function(e){
        if(!armed||e.clientY>0||document.querySelector('.modal-back.open')) return;
        armed=false; try{ localStorage.setItem('dpExit','1'); }catch(err){}
        ep.hidden=false; ep.classList.add('open'); var b=document.getElementById('exitClose'); if(b) b.focus();
      });
    }
    document.getElementById('exitClose').addEventListener('click',closeExit);
    ep.addEventListener('click',function(e){ if(e.target===ep) closeExit(); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&ep.classList.contains('open')) closeExit(); });
    var dl=document.getElementById('exitDownload'); if(dl) dl.addEventListener('click',function(){ setTimeout(closeExit,300); });
  }
  var n14g=document.getElementById('n14Good');
  if(n14g){
    n14g.addEventListener('click',function(){ document.getElementById('n14Form').hidden=false; document.getElementById('n14Tips').hidden=true; document.getElementById('r-naam').focus(); });
    document.getElementById('n14Meh').addEventListener('click',function(){ document.getElementById('n14Tips').hidden=false; document.getElementById('n14Form').hidden=true; });
  }
  var rf=document.querySelector('.rev-filter');
  if(rf){
    rf.querySelectorAll('button').forEach(function(btn){ btn.addEventListener('click',function(){
      rf.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b===btn); b.setAttribute('aria-pressed',b===btn?'true':'false'); });
      var f=btn.dataset.f, n=0;
      document.querySelectorAll('#revGrid .rev-card').forEach(function(c){ var show=f==='alle'||c.dataset.sit===f; c.hidden=!show; if(show) n++; });
      var e=document.getElementById('revEmpty'); if(e) e.hidden=n>0;
    }); });
  }
})();

/* v20 luxe-laag: rustige beweging, geen scroll-kaping */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(hover:hover) and (min-width:901px)').matches;

  // na de reveal: hover-effecten weer vlot laten reageren
  document.addEventListener('transitionend',function(e){
    var t=e.target;
    if(e.propertyName==='opacity'&&t.classList&&t.classList.contains('reveal')&&t.classList.contains('in')) t.classList.add('done');
  });

  // eigen in-beeld-check voor lijnen en foto's (werkt ook waar IntersectionObserver stilstaat)
  var watch=Array.prototype.slice.call(document.querySelectorAll('.hairline,.photo-frame'));
  var frames=Array.prototype.slice.call(document.querySelectorAll('.photo-frame'));
  function checkWatch(){
    if(!watch.length){ clearInterval(wTimer); return; }
    var vh=window.innerHeight||document.documentElement.clientHeight;
    watch=watch.filter(function(el){
      var r=el.getBoundingClientRect();
      if(r.top<vh-20&&r.bottom>0){ el.classList.add('in'); return false; }
      return true;
    });
  }
  var wTimer=setInterval(checkWatch,600);
  window.addEventListener('scroll',checkWatch,{passive:true});
  window.addEventListener('resize',checkWatch);
  checkWatch();

  // foto's bewegen heel licht mee met scrollen (alleen desktop)
  if(fine&&!reduce&&frames.length){
    var ticking=false;
    function parallax(){
      ticking=false;
      var vh=window.innerHeight;
      frames.forEach(function(f){
        var r=f.getBoundingClientRect();
        if(r.bottom<-50||r.top>vh+50) return;
        var p=((r.top+r.height/2)-vh/2)/vh;            // -0.5 .. 0.5
        var img=f.querySelector('img');
        if(img) img.style.setProperty('--py',(p*-r.height*0.06).toFixed(1)+'px');
      });
    }
    window.addEventListener('scroll',function(){ if(!ticking){ ticking=true; requestAnimationFrame(parallax); } },{passive:true});
    parallax();
  }

  // de doos kantelt een fractie mee met de muis (alleen desktop)
  var stage=document.querySelector('[data-stage]');
  if(stage&&fine&&!reduce){
    var box=stage.querySelector('.stage-box'), hero=stage.closest('.hero');
    hero.addEventListener('mousemove',function(e){
      var r=hero.getBoundingClientRect();
      var x=(e.clientX-r.left)/r.width-.5, y=(e.clientY-r.top)/r.height-.5;
      box.style.setProperty('--ry',(x*9).toFixed(2)+'deg');
      box.style.setProperty('--rx',(y*-6).toFixed(2)+'deg');
    });
    hero.addEventListener('mouseleave',function(){ box.style.setProperty('--ry','0deg'); box.style.setProperty('--rx','0deg'); });
  }

  // sterrenstof met scherptediepte in de nachtsecties
  function makeDust(cv){
    var ctx=cv.getContext('2d'); if(!ctx) return;
    var host=cv.parentElement, w=0, h=0, dpr=Math.min(window.devicePixelRatio||1,2), parts=[], running=false, visible=true, last=0;
    var spr=document.createElement('canvas'); spr.width=spr.height=64;
    var sx=spr.getContext('2d'), g=sx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,244,214,1)'); g.addColorStop(.25,'rgba(242,223,174,.55)'); g.addColorStop(1,'rgba(242,223,174,0)');
    sx.fillStyle=g; sx.fillRect(0,0,64,64);
    function size(){
      var r=host.getBoundingClientRect(); w=Math.max(1,Math.round(r.width)); h=Math.max(1,Math.round(r.height));
      cv.width=w*dpr; cv.height=h*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
      var n=Math.max(24,Math.min(64,Math.round(w*h/26000)));
      parts=[];
      for(var i=0;i<n;i++){
        var z=Math.random();                                   // 0 = ver weg, 1 = dichtbij (groot en vaag)
        parts.push({x:Math.random()*w,y:Math.random()*h,z:z,r:1.2+z*z*9,a:.18+Math.random()*.5*(1-z*.6),vy:-(3+z*11),ph:Math.random()*6.28,sp:.2+Math.random()*.5});
      }
    }
    function draw(t){
      var dt=Math.min(.05,(t-last)/1000||0); last=t;
      ctx.clearRect(0,0,w,h);
      for(var i=0;i<parts.length;i++){
        var p=parts[i];
        p.y+=p.vy*dt; p.ph+=p.sp*dt; p.x+=Math.sin(p.ph)*6*dt*(.4+p.z);
        if(p.y<-20){ p.y=h+20; p.x=Math.random()*w; }
        ctx.globalAlpha=p.a*(.65+.35*Math.sin(p.ph*1.7));
        ctx.drawImage(spr,p.x-p.r,p.y-p.r,p.r*2,p.r*2);
      }
      ctx.globalAlpha=1;
    }
    function loop(t){ if(!running) return; draw(t); requestAnimationFrame(loop); }
    function start(){ if(running||reduce||!visible||document.hidden) return; running=true; last=performance.now(); requestAnimationFrame(loop); }
    function stop(){ running=false; }
    size(); draw(performance.now());
    var rt; window.addEventListener('resize',function(){ clearTimeout(rt); rt=setTimeout(function(){ size(); draw(performance.now()); },200); });
    if('IntersectionObserver' in window){
      new IntersectionObserver(function(en){ visible=en[0].isIntersecting; if(visible) start(); else stop(); }).observe(host);
    }
    document.addEventListener('visibilitychange',function(){ if(document.hidden) stop(); else start(); });
    start();
  }
  document.querySelectorAll('canvas[data-dust]').forEach(makeDust);

  // productgalerij: sfeerfoto's vullen het hele kader, de vrijstaande doos blijft zweven
  var pdpImg=document.getElementById('pdpMain');
  if(pdpImg&&window.MutationObserver){
    var pdpBox=pdpImg.closest('.pdp-main');
    function pdpMode(){ pdpBox.classList.toggle('photo',/sfeer-(nacht|arm|plak)|pleister-kaart/.test(pdpImg.getAttribute('src')||'')); }
    new MutationObserver(pdpMode).observe(pdpImg,{attributes:true,attributeFilter:['src']});
    pdpMode();
  }

  // brede vergelijkingstabel: zeg erbij dat je opzij kunt vegen
  document.querySelectorAll('table.vgl-wide').forEach(function(t){
    var w=t.closest('.table-wrap'); if(!w) return;
    var p=document.createElement('p'); p.className='vgl-hint'; p.textContent='Veeg opzij voor alle merken ›';
    w.insertAdjacentElement('beforebegin',p);
  });

  // veeg-hint onder de kaartstroken op telefoon
  document.querySelectorAll('#ingredienten .ingr-grid,#reviews .rev-grid').forEach(function(el){
    var p=document.createElement('p'); p.className='swipe-hint'; p.setAttribute('aria-hidden','true');
    p.innerHTML='<i></i>Veeg opzij voor meer<i></i>';
    el.insertAdjacentElement('afterend',p);
  });
})();

/* 10 dec 2026: makervideo's als eindeloze lopende band (rechts naar links), video's spelen zonder geluid in beeld,
   tik = geluid aan en de band staat stil tot je weer tikt. Plus afteller morgen in huis. */
(function(){
  var rails=document.querySelectorAll('[data-makers]');
  if(rails.length){
    var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* lopende band: kaarten in een track, één keer verdubbeld voor een naadloze lus */
    if(!still){
      rails.forEach(function(rail){
        var orig=[].slice.call(rail.querySelectorAll('.mk-card'));
        if(!orig.length) return;
        var track=document.createElement('div'); track.className='mk-track';
        orig.forEach(function(c){ track.appendChild(c); });
        orig.forEach(function(c){
          var k=c.cloneNode(true); k.setAttribute('aria-hidden','true'); k.classList.add('mk-kloon');
          [].forEach.call(k.querySelectorAll('button'),function(b){ b.tabIndex=-1; });
          track.appendChild(k);
        });
        rail.appendChild(track); rail.classList.add('loop'); rail.parentNode.classList.add('looping');
        function snelheid(){ var px=window.innerWidth<760?28:36; track.style.setProperty('--mk-dur',Math.max(20,Math.round(track.scrollWidth/2/px))+'s'); }
        snelheid(); window.addEventListener('resize',snelheid);
      });
    }
    var cards=[].slice.call(document.querySelectorAll('.mk-card'));
    function track(c){ return c.closest('.mk-track'); }
    function hold(c,aan){ var t=track(c); if(t) t.classList.toggle('hold',aan); }
    function stil(c){ var v=c.querySelector('video'); v.muted=true; c.classList.remove('sound'); var b=c.querySelector('.mk-sound'); if(b) b.setAttribute('aria-label','Geluid aan'); hold(c,false); if(still){ v.pause(); } }
    function play(c){ var v=c.querySelector('video'); var p=v.play(); if(p&&p.catch) p.catch(function(){}); }
    cards.forEach(function(c){
      var v=c.querySelector('video');
      v.addEventListener('playing',function(){ c.classList.add('playing'); });
      v.addEventListener('pause',function(){ c.classList.remove('playing'); });
      c.addEventListener('click',function(e){
        e.preventDefault();
        if(c.classList.contains('sound')){ stil(c); return; }
        cards.forEach(function(o){ if(o!==c&&o.classList.contains('sound')) stil(o); });
        v.muted=false; try{ v.currentTime=0; }catch(_){}
        c.classList.add('sound'); c.querySelector('.mk-sound').setAttribute('aria-label','Geluid uit'); hold(c,true); play(c);
        if(window.umami&&umami.track) try{ umami.track('maker-video',{maker:c.dataset.maker,pagina:location.pathname}); }catch(_){}
      });
    });
    if('IntersectionObserver' in window && !still){
      var io=new IntersectionObserver(function(es){ es.forEach(function(en){ var c=en.target, v=c.querySelector('video');
        if(en.isIntersecting&&en.intersectionRatio>=.35){ if(v.preload!=='auto') v.preload='auto'; play(c); }
        else if(!en.isIntersecting){ v.pause(); if(c.classList.contains('sound')) stil(c); }
      }); },{threshold:[0,.35]});
      cards.forEach(function(c){ io.observe(c); });
    }
    rails.forEach(function(rail){
      var w=rail.parentNode;
      [].forEach.call(w.querySelectorAll('.mk-nav'),function(b){ b.addEventListener('click',function(){ var card=rail.querySelector('.mk-card'); var step=card?card.getBoundingClientRect().width+18:240; rail.scrollBy({left:(b.classList.contains('next')?1:-1)*step*2,behavior:'smooth'}); }); });
    });
  }
  /* afteller: alleen tonen als het echt nog kan (werkdag vóór 15:00, NL-tijd) */
  var cl=document.querySelectorAll('[data-cutoff]');
  if(cl.length){
    function nl(){ var s=new Date().toLocaleString('en-US',{timeZone:'Europe/Amsterdam'}); return new Date(s); }
    function tick(){
      var n=nl(), d=n.getDay(), ok=d>=1&&d<=5&&n.getHours()<15;
      cl.forEach(function(el){
        if(!ok){ el.hidden=true; return; }
        var ms=new Date(n.getFullYear(),n.getMonth(),n.getDate(),15,0,0)-n, h=Math.floor(ms/3600000), m=Math.floor(ms%3600000/60000);
        var wanneer=d===5?'zaterdag':'morgen';
        el.hidden=false;
        el.innerHTML='<i aria-hidden="true"></i><span>Bestel binnen <b>'+(h>0?h+' uur en ':'')+m+' min</b>, dan heb je hem '+wanneer+' in huis</span>';
      });
    }
    tick(); setInterval(tick,30000);
  }
})();
