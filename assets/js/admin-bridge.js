/* Loginova admin transport — only enabled on the authenticated admin page. */
(function(w){
  'use strict';
  const config=w.LOGINOVA_ADMIN_CONFIG;
  if(!config)return;
  async function request(op,payload={},options={}){
    const link=new URL(config.ajaxUrl,location.href);
    if(link.origin!==location.origin)throw new Error('آدرس API نامعتبر است.');
    const body=new URLSearchParams({action:config.action,nonce:config.nonce,op,payload:JSON.stringify(payload)});
    const response=await fetch(link.href,{method:'POST',credentials:'same-origin',cache:'no-store',body,signal:options.signal});
    let json;
    try{json=await response.json();}catch(e){throw Object.assign(new Error('پاسخ سرویس معتبر نیست؛ صفحه را تازه‌سازی کنید.'),{status:response.status,code:'invalid_response'});}
    if(!response.ok||!json.success){const d=json.data||{};throw Object.assign(new Error(d.message||'درخواست انجام نشد.'),{code:d.code||'request_failed',status:response.status,field:d.field});}
    return json.data;
  }
  function download(action,nonce,params={}){
    const allowed={loginova_users_export:['role','verified','columns','format','confirm'],loginova_csv:['event','result','provider','from','to'],loginova_export:[]};
    if(!Object.prototype.hasOwnProperty.call(allowed,action))throw new Error('عملیات خروجی نامعتبر است.');
    // Fixed same-origin endpoint, never a caller-controlled external URL.
    const link=new URL(config.ajaxUrl,location.href);link.pathname=link.pathname.replace(/admin-ajax\.php$/,'admin-post.php');link.search='';
    if(link.origin!==location.origin)throw new Error('آدرس خروجی نامعتبر است.');
    const form=document.createElement('form');form.method=action==='loginova_csv'?'GET':'POST';form.action=link.href;form.hidden=true;
    function put(name,val){const i=document.createElement('input');i.type='hidden';i.name=name;i.value=String(val);form.appendChild(i);}
    put('action',action);put('_wpnonce',nonce);
    for(const [name,value] of Object.entries(params)){if(!allowed[action].includes(name))continue;if(Array.isArray(value))value.forEach(v=>put(name+'[]',v));else if(value!==undefined&&value!==null)put(name,value);}
    document.body.appendChild(form);HTMLFormElement.prototype.submit.call(form);form.remove();
  }
  w.LoginovaAdmin=Object.freeze({request,download,version:config.version,schema:config.schema});
})(window);
