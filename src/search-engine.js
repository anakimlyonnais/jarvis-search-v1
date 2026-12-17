'use strict';
/* JARVIS Search V1 — universal search engine (module jarvis-search).
 * One registry, many providers. Each installed module registers what it can search, with its
 * own access rules: the engine only calls provider.search() and never reads another module's
 * data itself, so it cannot widen anyone's rights. No provider is required: with none, the
 * engine answers "nothing to search"; with Documents only, document search works through it.
 * Plain script: usable as <script> in a page (window.JARVIS_SEARCH) and as a module under Node
 * (globalThis.JARVIS_SEARCH, plus createSearchEngine for tests).
 */
(root => {
  const VERSION='1.0.0';
  const KINDS=new Set(['documents','jarvis','other']);
  const norm=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLocaleLowerCase('fr');
  const tokensOf=q=>norm(String(q||'').trim()).split(/\s+/).filter(Boolean).slice(0,12);

  /** Local scoring for rows a provider did not match itself: every word must appear. */
  function scoreRow(row,tokens){
    const name=norm(row.title),detail=norm(row.detail),source=norm(row.source);
    if(!tokens.every(t=>name.includes(t)||detail.includes(t)||source.includes(t)))return null;
    return tokens.reduce((n,t)=>n+(name.startsWith(t)?100:name.includes(t)?65:detail.includes(t)?18:5),0);
  }

  function createSearchEngine(){
    const providers=new Map(),listeners=new Set();
    const emit=()=>{for(const fn of listeners){try{fn();}catch{}}};
    const api={
      version:VERSION,
      /** provider: {id, label, kind:'documents'|'jarvis'|'other', groups:{key:label}, order,
       *  search(q,{signal,limit}) -> rows | Promise<rows>, available?() -> bool, open?(row)}.
       *  A row: {type, title, detail?, source?, matched?, score?, ...anything open() needs}.
       *  matched:true means the provider already decided it matches (server-side search). */
      register(p){
        if(!p||typeof p.id!=='string'||!/^[a-z0-9][a-z0-9:._-]{0,63}$/.test(p.id))throw Error('Fournisseur de recherche : id invalide');
        if(typeof p.search!=='function')throw Error('Fournisseur de recherche '+p.id+' : search() manquant');
        const kind=KINDS.has(p.kind)?p.kind:'other';
        providers.set(p.id,{order:100,groups:{},label:p.id,...p,kind});
        emit();
        return ()=>api.unregister(p.id);
      },
      unregister(id){if(providers.delete(id))emit();},
      has:id=>providers.has(id),
      get:id=>providers.get(id)||null,
      providers:()=>[...providers.values()].sort((a,b)=>a.order-b.order).map(p=>({id:p.id,label:p.label,kind:p.kind,groups:{...p.groups}})),
      /** 'documents' is offered only when a document provider and another provider both exist. */
      scopes(){
        const list=[...providers.values()].filter(p=>p.available?.()??true);
        const docs=list.some(p=>p.kind==='documents'),other=list.some(p=>p.kind!=='documents');
        return docs&&other?['all','documents']:['all'];
      },
      groupLabel(type){for(const p of providers.values())if(p.groups&&p.groups[type])return p.groups[type];return type;},
      onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);},
      async query(q,{scope='all',limit=200,timeoutMs=8000,signal}={}){
        const tokens=tokensOf(q);
        const list=[...providers.values()].sort((a,b)=>a.order-b.order)
          .filter(p=>(scope==='documents'?p.kind==='documents':true)&&(p.available?.()??true));
        if(!tokens.length)return {q:String(q||''),scope,results:[],providers:list.map(p=>({id:p.id,label:p.label,kind:p.kind,state:'idle',count:0}))};
        const settled=await Promise.all(list.map(async p=>{
          const ctrl=new AbortController();
          const stop=()=>ctrl.abort();
          signal?.addEventListener('abort',stop,{once:true});
          let timedOut=false;
          const timer=setTimeout(()=>{timedOut=true;ctrl.abort();},timeoutMs);
          try{
            const rows=await Promise.race([
              Promise.resolve(p.search(String(q),{signal:ctrl.signal,limit})),
              new Promise((_,rej)=>ctrl.signal.addEventListener('abort',()=>rej(Error(timedOut?'délai dépassé':'annulée')),{once:true}))
            ]);
            return {p,rows:Array.isArray(rows)?rows:[],state:'ok',reason:''};
          }catch(e){
            return {p,rows:[],state:timedOut?'timeout':signal?.aborted?'cancelled':'error',reason:String(e?.message||e).slice(0,120)};
          }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);}
        }));
        const results=[],status=[];
        for(const {p,rows,state,reason} of settled){
          let count=0;
          rows.forEach((row,i)=>{
            if(!row||!String(row.title||'').trim())return;
            const local=row.matched?null:scoreRow(row,tokens);
            if(!row.matched&&local===null)return;
            // Server-matched rows keep the provider's order; a name hit still ranks first.
            const score=row.matched?(Number.isFinite(row.score)?row.score:Math.max(1,90-i))+(scoreRow(row,tokens)??0):local;
            results.push({...row,title:String(row.title),detail:String(row.detail||''),source:String(row.source||p.label),
              type:row.type||p.id,provider:p.id,score});
            count++;
          });
          status.push({id:p.id,label:p.label,kind:p.kind,state,count,reason});
        }
        results.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'fr'));
        return {q:String(q),scope,results,providers:status};
      },
      /** Ask the provider of a result to open it. Returns false when it has no opener. */
      open(row){const p=providers.get(row?.provider);if(p&&typeof p.open==='function'){p.open(row);return true;}return false;},
      norm
    };
    return api;
  }
  root.JARVIS_SEARCH=root.JARVIS_SEARCH||createSearchEngine();
  root.JARVIS_SEARCH_ENGINE={version:VERSION,createSearchEngine,norm};
})(typeof window!=='undefined'?window:globalThis);
