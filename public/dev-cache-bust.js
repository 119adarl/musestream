(function(){
  if(typeof sessionStorage==='undefined')return;
  var k='_chunk_bust_v5';
  if(sessionStorage.getItem(k))return;
  sessionStorage.setItem(k,'1');
  if('serviceWorker' in navigator){
    navigator.serviceWorker.getRegistrations().then(function(r){
      r.forEach(function(reg){reg.unregister()});
    });
  }
  var scripts=document.querySelectorAll('script[src*="/_next/static/"]');
  if(!scripts.length)return;
  var p=[];
  scripts.forEach(function(s){p.push(fetch(s.src,{cache:'reload'}))});
  Promise.all(p).then(function(){location.reload()});
})();
