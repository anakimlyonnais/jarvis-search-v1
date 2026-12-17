'use strict';
/* JARVIS Search V1 — generic search panel for any page (module jarvis-search).
 * JARVIS_SEARCH_UI.mount(element, {engine?, placeholder?}) renders: search field, scope switch
 * (shown only when Documents and another source are both installed), group filters, results
 * with keyboard navigation. Opening a result is delegated to the provider that returned it.
 * DOM only (textContent, no innerHTML from data): safe for results from any provider.
 */
(root => {
  const h=(tag,props={},...kids)=>{const el=document.createElement(tag);
    for(const [k,v] of Object.entries(props)){if(v==null||v===false)continue;if(k==='class')el.className=v;else if(k==='text')el.textContent=v;
      else if(k.startsWith('on'))el.addEventListener(k.slice(2),v);else el.setAttribute(k,v===true?'':String(v));}
    for(const k of kids.flat())if(k!=null)el.append(k);return el;};
  function mount(element,{engine=root.JARVIS_SEARCH,placeholder='Rechercher…'}={}){
    if(!engine)throw Error('Moteur de recherche absent');
    let scope='all',group='all',active=0,last=null,seq=0,timer=0,ctrl=null,shown=[];
    const input=h('input',{type:'search',class:'jsx-input',placeholder,autocomplete:'off',spellcheck:'false','aria-label':'Rechercher','aria-controls':'jsxResults'});
    const scopes=h('div',{class:'jsx-scope',role:'radiogroup','aria-label':'Portée de la recherche'});
    const chips=h('div',{class:'jsx-chips',role:'toolbar','aria-label':'Filtrer par source'});
    const meta=h('p',{class:'jsx-meta',role:'status','aria-live':'polite'});
    const list=h('ul',{class:'jsx-results',id:'jsxResults',role:'listbox','aria-label':'Résultats'});
    const panel=h('div',{class:'jsx-panel'},input,scopes,chips,meta,list);
    element.replaceChildren(panel);
    const open=row=>{if(row&&!engine.open(row)&&row.href)location.assign(row.href);};
    function render(){
      const sc=engine.scopes();if(!sc.includes(scope))scope='all';
      scopes.hidden=sc.length<2;
      scopes.replaceChildren(...(sc.length<2?[]:[['all','Tout JARVIS'],['documents','Documents uniquement']].map(([k,l])=>
        h('button',{type:'button',role:'radio','aria-checked':String(scope===k),class:scope===k?'active':null,onclick:()=>{scope=k;group='all';run();}},l))));
      const q=input.value.trim(),fresh=last&&last.q===q&&last.scope===scope,all=fresh?last.results:[];
      const found=group==='all'?all:all.filter(r=>r.type===group);shown=found.slice(0,100);
      if(active>=shown.length)active=Math.max(0,shown.length-1);
      const types=[...new Set(all.map(r=>r.type))];
      chips.hidden=types.length<2;
      chips.replaceChildren(...(types.length<2?[]:[['all','Tout'],...types.map(t=>[t,engine.groupLabel(t)])].map(([k,l])=>
        h('button',{type:'button','aria-pressed':String(group===k),class:group===k?'active':null,onclick:()=>{group=k;active=0;render();}},
          l+' ',h('span',{text:String(k==='all'?all.length:all.filter(r=>r.type===k).length)})))));
      const problems=fresh?last.providers.filter(p=>p.state==='error'||p.state==='timeout').map(p=>p.label+' indisponible'):[];
      meta.textContent=!q?(engine.providers().length?'Tapez un mot pour chercher dans '+engine.providers().map(p=>p.label).join(', ')+'.':'Aucune source de recherche installée.'):
        !fresh?'Recherche en cours…':found.length+' résultat'+(found.length>1?'s':'')+(problems.length?' · '+problems.join(' · '):'');
      list.replaceChildren(...shown.map((r,i)=>h('li',{role:'option',id:'jsxR'+i,'aria-selected':String(i===active),class:'jsx-row'+(i===active?' active':''),
        onclick:()=>open(r)},h('span',{class:'jsx-type',text:engine.groupLabel(r.type)}),h('strong',{text:r.title}),
        r.detail?h('small',{text:r.detail.slice(0,200)}):null,h('em',{text:r.source}))));
      input.setAttribute('aria-activedescendant',shown.length?'jsxR'+active:'');
    }
    function run(){
      clearTimeout(timer);ctrl?.abort();const q=input.value.trim();
      if(!q){last=null;render();return;}
      render();const n=++seq;
      timer=setTimeout(()=>{ctrl=new AbortController();
        engine.query(q,{scope,signal:ctrl.signal}).then(r=>{if(n===seq){last=r;render();}}).catch(()=>{});},120);
    }
    input.addEventListener('input',()=>{active=0;group='all';run();});
    input.addEventListener('keydown',e=>{
      if((e.key==='ArrowDown'||e.key==='ArrowUp')&&shown.length){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;render();
        list.querySelector('#jsxR'+active)?.scrollIntoView({block:'nearest'});}
      else if(e.key==='Enter'&&shown.length){e.preventDefault();open(shown[active]);}
      else if(e.key==='Escape'&&input.value){input.value='';run();}
    });
    const off=engine.onChange(()=>run());
    render();
    return {focus:()=>input.focus(),search:q=>{input.value=q;run();},setScope:s=>{scope=s;run();},unmount(){off();element.replaceChildren();}};
  }
  root.JARVIS_SEARCH_UI={version:'1.0.0',mount};
})(typeof window!=='undefined'?window:globalThis);
