'use strict';
/* JARVIS Search V1 — universal search dialog (module jarvis-search), on top of search-v1-engine.js.
 * Search asks every registered provider; it does not depend on Documents. JARVIS's own sources
 * (people, CRM directory, agenda, tasks, messages, opportunities, agents, automations, sections)
 * are registered here; Documents registers its own provider when it is installed. With both, the
 * dialog offers "Tout JARVIS" / "Documents uniquement".
 * Read-only: the only network call here is the existing owner route /api/crm?view=unified-search
 * (GET, V5 live only); other providers use their own module's access rules.
 */
(() => {
  const ui=window.JARVIS_UI_SUITE,bridge=window.JARVIS_CRM_BRIDGE,engine=window.JARVIS_SEARCH;
  if(!ui||!bridge||!engine)return;
  const esc=ui.esc,norm=engine.norm;

  const moduleNames=[
    ['cockpit','Cockpit'],['crm/tous','CRM – Tous'],['crm/prospects','CRM – Prospects'],
    ['crm/clients','CRM – Clients'],['crm/equipe','CRM – Équipe'],['crm/archives','CRM – Archives'],
    ['promotion','Promotion'],['meetings','Rencontres'],['events','Événements'],
    ['opportunities','Opportunités'],['prospecting','Prospection'],['comms','Communications'],
    ['documents','Documents'],['automations','Automatisations'],['direct','Direct'],
    ['analyses','Analyses'],['fitness','Fitness'],['tasks','Tâches'],['agents','Agents'],
    ['connections','Intégrations'],['history','Historique'],['settings','Paramètres']
  ];
  const groupLabels={people:'Personnes / CRM',demoDocs:'Documents fictifs',
    events:'Événements',meetings:'Rencontres',tasks:'Tâches',comms:'Communications',
    opportunities:'Opportunités',agents:'Agents',automations:'Automatisations',
    modules:'Sections JARVIS'};
  const chipLabels=[['all','Tout'],['people','Personnes'],['dropbox','Documents'],['demoDocs','Docs démo'],
    ['events','Événements'],['meetings','Rencontres'],['tasks','Tâches'],['comms','Messages'],
    ['opportunities','Opportunités'],['agents','Agents'],['automations','Automatisations'],['modules','Sections']];
  let query='',group='all',scope='all',active=0,shown=[],last=null,seq=0,runTimer=0,controller=null;
  const live=()=>!!window.JARVIS_V5_REAL;
  const isRealPerson=p=>p?.real===true||/^(person|crm-person):/.test(String(p?.id||''));
  function sourceLabel(type,item){
    if(type==='demoDocs')return 'Exemple fictif';
    if(!live())return 'Maquette · données fictives';
    const sum=window.JARVIS_V5_REAL.sourceSummary?.()||{};
    if(type==='people')return isRealPerson(item)?'CRM JARVIS':'Exemple fictif';
    if(type==='tasks')return item?.real===true?'Tâches JARVIS':'Exemple fictif';
    if(type==='opportunities')return item?.real===true?'Opportunités JARVIS':'Exemple fictif';
    if(type==='meetings')return sum.calendar?.available?'Agenda JARVIS':'Source agenda non vérifiée';
    if(type==='events')return sum.events?.available?'Événements JARVIS':'Source événements non vérifiée';
    if(type==='comms')return sum.communications?.available?'Communications JARVIS':'Source communications non vérifiée';
    return 'Section JARVIS';
  }

  // ---- JARVIS providers (data already loaded in this page) ----
  function searchable(){
    const rows=[],add=(type,title,detail,route,extra={})=>{
      if(!String(title).trim())return;
      rows.push({type,title:String(title),detail:String(detail||''),route,source:sourceLabel(type,extra.item),...extra});
    };
    for(const p of bridge.items)add('people',p.name,[p.position,p.roles.join(', '),p.status].join(' · '),
      'crm/'+(p.archived?'archives':p.roles.includes('prospect')?'prospects':p.roles.includes('team')?'equipe':'clients'),{personId:p.id,item:p});
    for(const d of window.JARVIS_INFO_DEMO?.documents||[])add('demoDocs',d.name,d.category+' · '+d.kind+' · Exemple fictif','documents');
    for(const e of ui.events)add('events',e.title,[e.city,e.type,e.reason].filter(Boolean).join(' · '),'events');
    for(const m of ui.meetings)add('meetings',m.label,m.with+' · '+m.channel,'meetings');
    for(const t of ui.tasks)add('tasks',t.label,t.detail+' · '+t.priority,'tasks',{item:t});
    for(const c of window.JARVIS_COMMS_DEMO?.conversations||[])
      add('comms',c.title,([c.channel,...(c.messages||[]).map(x=>x.text)].join(' · ')).slice(0,400),'comms',{conversationId:c.id});
    for(const o of window.JARVIS_OPPS_DEMO?.opportunities||[])add('opportunities',o.title,
      (bridge.items.find(p=>p.id===o.personId)?.name||'')+' · '+o.stage+' · '+o.source,'opportunities',{item:o});
    for(const a of window.JARVIS_UI_V4_COMPLETION?.roles||[])add('agents',a.name,a.mission+' · '+a.input,'agents');
    for(const a of window.JARVIS_OPS_DEMO?.autos||[])add('automations',a.name,a.target+' · '+a.domain,'automations');
    for(const m of window.JARVIS_OPS_DEMO?.missions||[])add('automations',m.name,m.note+' · '+m.domain,'direct');
    for(const s of window.JARVIS_SYS_DEMO?.sources||[])add('modules',s[1],s[2]+' · '+s[3],'connections');
    for(const [route,name] of moduleNames)add('modules',name,live()?'Section JARVIS':'Section de la maquette JARVIS',route);
    return rows;
  }
  function openRoute(item){
    location.hash=item.route;
    if(bridge.state.module===(item.route.split('/')[0]))ui.render(bridge.state.module);
    // Directory rows may be outside the loaded CRM page: reuse the exact-ID loader (R74).
    if(item.personId)setTimeout(()=>{
      const loader=window.JARVIS_PERSON_UNIFIED_R74;
      if(!bridge.items.some(p=>p.id===item.personId)&&loader)void loader.open(item.personId);
      else bridge.openPerson(item.personId);
    },70);
    if(item.conversationId)setTimeout(()=>{
      document.querySelector('[data-comms-channel="all"]')?.click();
      document.querySelector('[data-comms-select="'+CSS.escape(item.conversationId)+'"]')?.click();
    },70);
  }
  engine.register({id:'jarvis',label:'JARVIS',kind:'jarvis',order:10,groups:groupLabels,search:()=>searchable(),open:openRoute});
  // Full CRM directory (V5 live only): the server matches name, phone and e-mail.
  let remote={q:'',state:'idle',reason:''};
  engine.register({id:'crm-directory',label:'Annuaire CRM',kind:'jarvis',order:20,groups:{people:'Personnes / CRM'},
    available:()=>live(),open:openRoute,
    async search(q,{signal}){
      q=q.trim();
      if(q.length<2){remote={q:'',state:'idle',reason:''};return [];}
      remote={q,state:'loading',reason:''};
      try{
        const res=await fetch('/api/crm?view=unified-search&search='+encodeURIComponent(q),
          {credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal});
        if(!res.ok)throw Error('HTTP '+res.status);
        const data=await res.json();
        if(!Array.isArray(data?.people))throw Error('format inattendu');
        remote={q,state:'ok',reason:''};
        const loaded=new Set(bridge.items.map(p=>p.id));
        return data.people.filter(p=>p&&typeof p.id==='string'&&typeof p.displayName==='string'&&!loaded.has(p.id)).slice(0,25)
          .map(p=>({type:'people',title:p.displayName,detail:[p.phone,p.email].filter(Boolean).join(' · ')||'Fiche CRM',
            route:'crm/tous',source:'CRM JARVIS · annuaire complet',personId:p.id,matched:true,score:60}));
      }catch(error){
        if(!signal?.aborted)remote={q,state:'error',reason:String(error?.message||error).slice(0,80)};
        throw error;
      }
    }});

  // ---- Dialog ----
  const dialog=document.createElement('dialog');dialog.id='globalSearchDialog';dialog.className='gs-dialog';
  dialog.setAttribute('aria-label','Recherche globale JARVIS');
  dialog.innerHTML='<section class="gs-shell"><div class="gs-top"><span class="gs-loupe" aria-hidden="true">⌕</span>'+
    '<label for="gsInput" class="gs-sr">Rechercher dans toutes les sections de la maquette</label>'+
    '<input id="gsInput" type="search" placeholder="Personne, document, message, rencontre, WFG…" autocomplete="off" spellcheck="false"/>'+
    '<button type="button" class="gs-close" aria-label="Fermer la recherche" id="gsClose">×</button></div>'+
    '<div class="gs-notice">Recherche simultanée dans les données du prototype et dans les documents installés. Aucun compte externe interrogé.</div>'+
    '<div class="gs-scope" id="gsScope" role="radiogroup" aria-label="Portée de la recherche" hidden></div>'+
    '<nav class="gs-filters" id="gsFilters" aria-label="Sources de recherche"></nav>'+
    '<div class="gs-meta" id="gsMeta" role="status"></div>'+
    '<div class="gs-results" id="gsResults" role="listbox" aria-label="Résultats globaux"></div>'+
    '<footer class="gs-footer">↑ ↓ Naviguer · Entrée Ouvrir · Échap Fermer <span>Ctrl / ⌘ + K</span></footer></section>';
  document.body.append(dialog);
  // Native modal <dialog> compositor may paint only the backdrop on Android WebView.
  // On mobile use an ordinary fixed sheet with our own curtain instead.
  const mobileSearch=matchMedia('(max-width:820px)');
  const curtain=document.createElement('div');
  curtain.className='gs-mobile-curtain';
  curtain.hidden=true;
  document.body.append(curtain);
  const hasDocs=()=>engine.providers().some(p=>p.kind==='documents');
  function liveNotice(){
    const docs=hasDocs()?' et dans les documents installés':'';
    if(!live()){dialog.querySelector('.gs-notice').textContent='Recherche simultanée dans les données du prototype'+docs+'. Aucun compte externe interrogé.';return;}
    dialog.querySelector('.gs-sr').textContent='Rechercher dans JARVIS';
    dialog.querySelector('.gs-notice').textContent='Recherche dans les données JARVIS chargées (personnes, agenda, tâches, communications), '+
      'dans l’annuaire CRM complet'+docs+'. Chaque résultat indique sa source; les exemples fictifs restants sont signalés.';
  }
  const inp=dialog.querySelector('#gsInput'),filters=dialog.querySelector('#gsFilters'),scopeBox=dialog.querySelector('#gsScope'),
    results=dialog.querySelector('#gsResults'),meta=dialog.querySelector('#gsMeta');
  function providerNote(){
    if(!last)return '';
    const notes=[];
    for(const p of last.providers){
      if(p.id==='crm-directory'){
        if(query.trim().length<2)continue;
        notes.push(p.state==='ok'?'annuaire CRM complet consulté':p.state==='timeout'||p.state==='error'?'annuaire CRM complet indisponible ('+(remote.reason||p.reason)+'), seules les personnes chargées sont cherchées':'');
      }else if(p.state==='error'||p.state==='timeout')notes.push(p.label+' indisponible ('+p.reason+')');
    }
    return notes.filter(Boolean).map(n=>' · '+n).join('');
  }
  function renderGlobal(){
    const scopes=engine.scopes();
    if(!scopes.includes(scope))scope='all';
    scopeBox.hidden=scopes.length<2;
    scopeBox.innerHTML=scopes.length<2?'':[['all','Tout JARVIS'],['documents','Documents uniquement']].map(([k,l])=>
      '<button type="button" role="radio" data-gs-scope="'+k+'" aria-checked="'+(scope===k)+'" class="'+(scope===k?'active':'')+'">'+l+'</button>').join('');
    const fresh=!!last&&last.q===query.trim()&&last.scope===scope;
    const all=fresh?last.results:[];
    const found=group==='all'?all:all.filter(r=>r.type===group);
    shown=found.slice(0,120);
    if(active>=shown.length)active=Math.max(0,shown.length-1);
    const present=new Set(engine.providers().flatMap(p=>Object.keys(p.groups)));
    filters.innerHTML=chipLabels.filter(([key])=>key==='all'||present.has(key)||all.some(r=>r.type===key)).map(([key,label])=>{
      const count=key==='all'?all.length:all.filter(r=>r.type===key).length;
      return '<button type="button" data-gs-group="'+key+'" class="'+(group===key?'active':'')+
        '" aria-pressed="'+(group===key)+'">'+label+' <span>'+count+'</span></button>';
    }).join('');
    const pending=!!query.trim()&&!fresh;
    meta.textContent=!query.trim()?'Tape un mot pour lancer une recherche dans toutes les sections indexées.':
      pending&&!all.length?'Recherche en cours…':
      (found.length+' résultat'+(found.length===1?'':'s')+' · '+(shown.length<found.length?'120 premiers affichés':scope==='documents'?'documents seulement':'ensemble des sources indexées')+
      (pending?' · recherche en cours…':providerNote()));
    results.innerHTML=!query.trim()?'<div class="gs-intro"><strong>Une recherche, tous tes espaces</strong>'+
      '<p>Teste par exemple : <button data-gs-suggest="formation">formation</button>, <button data-gs-suggest="Maxime">Maxime</button>, '+
      '<button data-gs-suggest="suivi">suivi</button>, <button data-gs-suggest="compensation">compensation</button>.</p>'+
      '<small>'+(hasDocs()?'Les documents sont cherchés selon ce que leur module a indexé (noms, dossiers et, si disponible, contenu).':
        'Aucun module de documents installé : seules les données JARVIS sont cherchées.')+'</small></div>':
      (!shown.length?(pending?'':'<div class="gs-empty">Aucun résultat indexé. Essaie un autre mot ou enlève le filtre.</div>'):
      shown.map((r,i)=>'<button type="button" role="option" aria-selected="'+(active===i)+'" id="gsResult'+i+
      '" class="gs-result '+(active===i?'active':'')+'" data-gs-result="'+i+'"><span class="gs-type">'+
      esc(engine.groupLabel(r.type))+'</span><strong>'+esc(r.title)+'</strong><small>'+
      esc(r.detail.slice(0,180))+'</small><em>'+esc(r.source)+'</em><b aria-hidden="true">›</b></button>').join(''));
  }
  function run(){
    clearTimeout(runTimer);controller?.abort();
    const q=query.trim();
    if(!q){last=null;renderGlobal();return;}
    renderGlobal();
    const n=++seq;
    runTimer=setTimeout(()=>{
      controller=new AbortController();
      engine.query(q,{scope,signal:controller.signal}).then(r=>{if(n!==seq)return;last=r;renderGlobal();}).catch(()=>{});
    },120);
  }
  function openGlobal(prefill='',wanted='all'){
    query=String(prefill).slice(0,160);active=0;inp.value=query;
    if(wanted==='dropbox'||wanted==='documents'){group='all';scope=engine.scopes().includes('documents')?'documents':'all';if(scope==='all'&&hasDocs())group='dropbox';}
    else{scope='all';group=Object.prototype.hasOwnProperty.call(groupLabels,wanted)?wanted:'all';}
    liveNotice();run();
    if(!dialog.open){
      if(mobileSearch.matches){
        dialog.classList.add('gs-mobile-sheet');
        curtain.hidden=false;
        document.body.classList.add('gs-search-mobile-open');
        dialog.show();
      } else dialog.showModal();
    }
    inp.focus();inp.select();
  }
  function closeGlobal(){
    if(dialog.open)dialog.close();
    dialog.classList.remove('gs-mobile-sheet');
    curtain.hidden=true;
    document.body.classList.remove('gs-search-mobile-open');
  }
  function jump(item){
    if(!item)return;
    closeGlobal();
    if(!engine.open(item)&&item.route)openRoute(item);
  }
  dialog.querySelector('#gsClose').addEventListener('click',closeGlobal);
  curtain.addEventListener('click',closeGlobal);
  dialog.addEventListener('close',()=>{
    dialog.classList.remove('gs-mobile-sheet');
    curtain.hidden=true;
    document.body.classList.remove('gs-search-mobile-open');
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&dialog.open&&dialog.classList.contains('gs-mobile-sheet')){
      e.preventDefault();closeGlobal();
    }
  },true);
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.gsScope){scope=b.dataset.gsScope;group='all';active=0;run();inp.focus();}
    if(b.dataset.gsGroup){group=b.dataset.gsGroup;active=0;renderGlobal();inp.focus();}
    if(b.dataset.gsResult!==undefined){jump(shown[Number(b.dataset.gsResult)]);}
    if(b.dataset.gsSuggest){query=b.dataset.gsSuggest;inp.value=query;group='all';active=0;run();inp.focus();}
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeGlobal();});
  inp.addEventListener('input',()=>{query=inp.value;active=0;run();});
  inp.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();if(shown.length){active=(active+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;renderGlobal();
        dialog.querySelector('#gsResult'+active)?.scrollIntoView({block:'nearest'});}
    }else if(e.key==='Enter'&&shown.length){e.preventDefault();jump(shown[active]||shown[0]);}
  });
  // A provider added or removed while the dialog is open (Documents loading) refreshes it.
  engine.onChange(()=>{if(dialog.open){liveNotice();run();}});
  // Intercept only the topbar search button; preserve existing local CRM search and form shortcuts.
  document.getElementById('globalSearchMobile')?.addEventListener('click',()=>openGlobal());
  document.getElementById('globalSearchButton')?.addEventListener('click',e=>{
    e.preventDefault();e.stopImmediatePropagation();openGlobal();
  },true);
  document.addEventListener('keydown',e=>{
    const key=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&key==='k'){
      e.preventDefault();e.stopImmediatePropagation();if(dialog.open)closeGlobal();else openGlobal();
    }
  },true);
  // A route change must not leave a modal search intercepting the next module's controls.
  window.addEventListener('hashchange',()=>{if(dialog.open)closeGlobal();});
  window.JARVIS_GLOBAL_SEARCH_V4=Object.assign(window.JARVIS_GLOBAL_SEARCH_V4||{},{
    open:openGlobal,openScoped:(wanted,term='')=>openGlobal(term,wanted),searchable,
    refresh:()=>{if(dialog.open)run();}
  });
})();
