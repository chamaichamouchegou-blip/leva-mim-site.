document.getElementById('sugestao-cidade')?.addEventListener('submit',event=>{event.preventDefault();const data=new FormData(event.currentTarget);const city=String(data.get('city')||'').trim();const state=String(data.get('state')||'');if(!city||!state)return;const support=document.querySelector('#contato a[href^="https://wa.me/"]');if(!support)return;const url=new URL(support.href);url.search='';url.searchParams.set('text','Olá, LEVA-MIM! Gostaria de sugerir a cidade '+city+' - '+state+' para a expansão da plataforma.');window.location.assign(url.href);});
document.querySelectorAll('[data-sponsor-format]').forEach(link=>link.addEventListener('click',event=>{
  const support=document.querySelector('#contato a[href^="https://wa.me/"]');
  if(!support)return;
  event.preventDefault();
  const url=new URL(support.href);
  url.search='';
  url.searchParams.set('text','Olá, LEVA-MIM! Gostaria de receber uma proposta de publicidade para minha empresa. Formato: '+link.dataset.sponsorFormat+'.');
  window.location.assign(url.href);
}));
