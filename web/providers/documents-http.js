'use strict';
/* Search V1 provider for the JARVIS Documents module, over its HTTP API (op=search).
 * Access stays the Documents service's own: the provider sends the caller's credentials
 * (cookie or Authorization header) and shows only what the service returns for them.
 * JARVIS_SEARCH_PROVIDERS.documentsHttp({base:'/api/documents', headers, label, open(row)}) */
(root => {
  function documentsHttp({base,headers={},label='Documents',open=null,credentials='same-origin'}){
    return {id:'documents',label,kind:'documents',order:30,groups:{document:label},
      async search(q,{signal,limit=40}){
        const u=new URL(base,root.location?.href);u.searchParams.set('op','search');u.searchParams.set('q',q);u.searchParams.set('limit',String(Math.min(60,limit)));
        const res=await fetch(u,{headers:{Accept:'application/json',...headers},credentials,cache:'no-store',signal});
        if(!res.ok)throw Error('service Documents HTTP '+res.status);
        const r=await res.json();
        return (r.results||[]).map((x,i)=>({type:'document',title:x.name,matched:true,score:80-i,path:x.path,folder:x.type==='folder',
          viewUrl:x.viewUrl||null,detail:x.snippet?.length?'… '+x.snippet.map(p=>p.text).join('')+' …':x.path,
          source:label+' · '+(x.match==='content'?'trouvé dans le contenu':'nom ou dossier')}));
      },
      open:open||(row=>{if(row.viewUrl)root.open?.(row.viewUrl,'_blank','noopener,noreferrer');})};
  }
  root.JARVIS_SEARCH_PROVIDERS=Object.assign(root.JARVIS_SEARCH_PROVIDERS||{},{documentsHttp});
})(typeof window!=='undefined'?window:globalThis);
