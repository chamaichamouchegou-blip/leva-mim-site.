(()=>{
  const config=window.LEVA_ADSENSE;
  const region=document.getElementById('display-ad');
  const target=document.getElementById('display-ad-slot');
  if(!region||!target||config?.enabled!==true||!/^ca-pub-\d{16}$/.test(config.publisher)||!/^\d{1,20}$/.test(config.slot))return;
  // Only enable after the owner's AdSense account has approved the site and
  // configured privacy messaging and the official ads.txt record.
  const slot=document.createElement('ins');
  slot.className='adsbygoogle';slot.style.display='block';
  slot.dataset.adClient=config.publisher;slot.dataset.adSlot=config.slot;
  slot.dataset.adFormat='auto';slot.dataset.fullWidthResponsive='true';
  target.append(slot);
  const script=document.createElement('script');script.async=true;
  script.crossOrigin='anonymous';
  script.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(config.publisher);
  script.addEventListener('load',()=>{
    region.hidden=false;
    try{(window.adsbygoogle=window.adsbygoogle||[]).push({});}catch{region.hidden=true;}
    const observer=new MutationObserver(()=>{if(slot.dataset.adStatus==='unfilled'){region.hidden=true;observer.disconnect();}});
    observer.observe(slot,{attributes:true,attributeFilter:['data-ad-status']});
  },{once:true});
  script.addEventListener('error',()=>{region.hidden=true;},{once:true});
  document.head.append(script);
})();
