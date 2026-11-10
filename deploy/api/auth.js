// Standalone Vercel build: fixed server-configured Worker upstream, never a URL supplied by the browser.
// The vercel-cf build already proxies /api/* and does not use this function.
module.exports = async function authProxy(req,res){
  const noStore={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  for(const [key,value] of Object.entries(noStore))res.setHeader(key,value);
  let upstream;
  try{
    upstream=new URL(process.env.AUTH_UPSTREAM_ORIGIN);
    if(upstream.protocol!=='https:'||upstream.username||upstream.password||upstream.pathname!=='/'||upstream.search||upstream.hash)throw new Error();
  }catch{
    res.statusCode=503;res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({error:'auth_unavailable'}));return;
  }
  if(!['GET','POST'].includes(req.method)){res.statusCode=405;res.end();return;}
  const incoming=new URL(req.url,'https://request.invalid');
  const target=new URL('/api/auth',upstream);
  for(const key of ['route','provider','state','code','error','iss']){
    const values=incoming.searchParams.getAll(key);
    if(values.length>1||values.some(value=>value.length>2048)){res.statusCode=400;res.end();return;}
    if(values.length)target.searchParams.set(key,values[0]);
  }
  const requestHeaders={Accept:'application/json'};
  for(const key of ['cookie','origin'])if(typeof req.headers[key]==='string')requestHeaders[key]=req.headers[key];
  let body;
  if(req.method==='POST'&&target.searchParams.get('route')==='username'){
    const contentType=String(req.headers['content-type']||'');
    if(contentType.split(';')[0].trim().toLowerCase()!=='application/json'){res.statusCode=415;res.end(JSON.stringify({error:'json_required'}));return;}
    if(Number(req.headers['content-length']||0)>512){res.statusCode=413;res.end(JSON.stringify({error:'body_too_large'}));return;}
    try{
      if(req.body!==undefined){
        body=Buffer.isBuffer(req.body)?req.body:Buffer.from(typeof req.body==='string'?req.body:JSON.stringify(req.body));
      }else{
        let size=0;const chunks=[];
        for await(const chunk of req){size+=Buffer.byteLength(chunk);if(size>512){res.statusCode=413;res.end(JSON.stringify({error:'body_too_large'}));return;}chunks.push(Buffer.from(chunk));}
        body=Buffer.concat(chunks);
      }
      if(body.length>512){res.statusCode=413;res.end(JSON.stringify({error:'body_too_large'}));return;}
      requestHeaders['Content-Type']='application/json';
    }catch{res.statusCode=400;res.end(JSON.stringify({error:'invalid_username'}));return;}
  }
  try{
    const result=await fetch(target,{method:req.method,headers:requestHeaders,...(body?{body}:{}),redirect:'manual',signal:AbortSignal.timeout(25000)});
    res.statusCode=result.status;
    for(const key of ['Content-Type','Location'])if(result.headers.has(key))res.setHeader(key,result.headers.get(key));
    const cookies=result.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
    res.end(await result.text());
  }catch{res.statusCode=503;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:'auth_unavailable'}));}
};
