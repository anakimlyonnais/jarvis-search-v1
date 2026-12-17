'use strict';
// Fictitious people and tasks; the Documents provider is registered only when the Documents
// service answers for this visitor (key from the Documents page, kept in sessionStorage).
(() => {
  const engine=window.JARVIS_SEARCH;
  const people=[['Camille Exemple','Cliente · Québec'],['Alex Fictif','Prospect · Laval'],['Sam Démo','Équipe · Montréal']];
  const tasks=[['Préparer la présentation','Lundi · priorité haute'],['Rappeler un prospect','Mardi']];
  engine.register({id:'demo-people',label:'Personnes (démo)',kind:'jarvis',order:10,groups:{people:'Personnes'},
    search:()=>people.map(([title,detail])=>({type:'people',title,detail,source:'Exemple fictif'}))});
  engine.register({id:'demo-tasks',label:'Tâches (démo)',kind:'jarvis',order:20,groups:{tasks:'Tâches'},
    search:()=>tasks.map(([title,detail])=>({type:'tasks',title,detail,source:'Exemple fictif'}))});
  const key=sessionStorage.getItem('jarvis-documents-key');
  const headers=key?{Authorization:'Bearer '+key}:{};
  fetch('/api/documents?op=status',{headers}).then(r=>{
    if(r.ok)engine.register(window.JARVIS_SEARCH_PROVIDERS.documentsHttp({base:'/api/documents',headers,label:'Documents'}));
  }).catch(()=>{});
  window.JARVIS_SEARCH_UI.mount(document.getElementById('search'),{placeholder:'Personne, tâche, document…'}).focus();
})();
