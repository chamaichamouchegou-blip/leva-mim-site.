(() => {
  const field=document.getElementById('coverage-search'), status=document.getElementById('coverage-status'), list=document.getElementById('coverage-cities');
  if(!field||!status||!list)return;
  const states=new Set('AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' '));
  const serviceNames={economico:'Econômico',normal:'Normal',prioridade:'Prioridade',moto:'Moto',entrega:'Entrega'};
  const endpoint='https://leva-mim-download.chamaichamouchegou.workers.dev/cobertura.json';
  const fold=value=>String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR');
  const key=(city,uf)=>uf+':'+fold(city);
  const collator=new Intl.Collator('pt-BR');
  let catalog=[],active=null,signature,requesting=false,failed=false;
  function node(tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el;}
  function result(city,uf){
    const categories=active?.get(key(city,uf)), el=node('article','','coverage-result');
    el.append(node('h3',city+' — '+uf),node('p',categories?'Disponível':active?'Em breve':'Status indisponível',categories?'city-available':'city-status'));
    const services=categories?.map(name=>serviceNames[name]).filter(Boolean).join(' · ');
    if(services)el.append(node('p',services,'city-services'));
    return el;
  }
  function render(){
    const raw=field.value.trim();list.replaceChildren();list.hidden=true;status.hidden=true;
    if(raw.length<2)return;
    const terms=fold(raw).replace(/[,\-]+/g,' ').split(/\s+/).filter(Boolean);
    const query=terms.join(' ');
    const rows=catalog.filter(([city,uf])=>terms.every(t=>fold(city+' '+uf).includes(t)));
    rows.sort(([a,au],[b,bu])=>Number(fold(b)===query)-Number(fold(a)===query)||Number(fold(b).startsWith(query))-Number(fold(a).startsWith(query))||Number(!!active?.has(key(b,bu)))-Number(!!active?.has(key(a,au)))||collator.compare(a,b));
    const results=rows.slice(0,6);
    if(results.length){list.append(...results.map(([city,uf])=>result(city,uf)));list.hidden=false;}
    status.hidden=false;
    status.textContent=rows.length>6?'Mostrando 6 de '+rows.length+' resultados. Continue digitando para refinar.':rows.length===1?'1 cidade encontrada.':rows.length?rows.length+' cidades encontradas.':'Nenhuma cidade encontrada.';
    if(rows.length&&!active)status.textContent+=failed?' Não foi possível confirmar a disponibilidade ao vivo.':' Consultando disponibilidade.';
  }
  async function refresh(){
    if(requesting||!catalog.length)return;requesting=true;
    try{
      const response=await fetch(endpoint,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Cobertura indisponível');
      const data=await response.json();
      if(!Array.isArray(data)||!data.every(row=>typeof row.name==='string'&&states.has(row.uf)&&Array.isArray(row.categories)))throw Error('Cobertura inválida');
      const next=JSON.stringify(data);failed=false;
      if(next!==signature){active=new Map(data.map(row=>[key(row.name,row.uf),row.categories]));signature=next;render();}
    }catch{if(active!==null||!failed){active=null;signature=undefined;failed=true;render();}}
    finally{requesting=false;}
  }
  async function load(){
    try{
      const res=await fetch('municipios.json');if(!res.ok)throw Error();const rows=await res.json();
      if(!Array.isArray(rows)||!rows.every(row=>Array.isArray(row)&&typeof row[0]==='string'&&states.has(row[1])))throw Error();
      catalog=rows;field.disabled=false;field.addEventListener('input',render);render();await refresh();
      window.addEventListener('online',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});window.setInterval(()=>{if(!document.hidden)refresh();},60000);
    }catch{status.hidden=false;status.textContent='Não foi possível carregar a busca de cidades. Recarregue a página.';}
  }
  load();
})();
