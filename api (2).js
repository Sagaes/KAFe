const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const error=(status,code,extra={})=>json({error:code,...extra},status);
const bytes=s=>new TextEncoder().encode(s);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const digest=async s=>hex(await crypto.subtle.digest("SHA-256",bytes(s)));
async function hash(password,salt){
 const key=await crypto.subtle.importKey("raw",bytes(password),"PBKDF2",false,["deriveBits"]);
 return hex(await crypto.subtle.deriveBits({name:"PBKDF2",salt:bytes(salt),iterations:100000,hash:"SHA-256"},key,256))
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(!path.startsWith("/api/")){
  const key=path==="/"?"/index.html":path, data=assets[key];
  if(!data)return new Response("404",{status:404});
  const img=key.endsWith(".webp");
  return new Response(img?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data,{headers:{"Content-Type":img?"image/webp":key.endsWith(".js")?"text/javascript; charset=utf-8":key.endsWith(".css")?"text/css":"text/html; charset=utf-8","Cache-Control":img?"public,max-age=86400":"no-cache","X-Content-Type-Options":"nosniff"}})
 }
 const sql=(q,...args)=>args.length?env.DB.prepare(q).bind(...args):env.DB.prepare(q);
 const method=req.method,route=method+" "+path,now=Date.now();
 const invalid=()=>error(400,"invalid");
 const body=method==="GET"||method==="DELETE"?{}:await req.json().catch(()=>null);
 if(!body||JSON.stringify(body).length>8000)return invalid();
 async function start(owner){
  const token=crypto.randomUUID()+crypto.randomUUID();
  await sql("INSERT INTO sessions VALUES(?,?,?)",await digest(token),owner,now+43200000).run();
  return json({token,role:owner==="admin"?"admin":"client",user:{email:owner}})
 }
 if(route==="POST /api/staff-login")return env.ADMIN_PIN&&body.pin===env.ADMIN_PIN?start("admin"):error(401,"bad-pin");
 if(route==="POST /api/guest")return start(crypto.randomUUID());
 if(["POST /api/register","POST /api/login"].includes(route)){
  const email=String(body.email||"").trim().toLowerCase(),pw=String(body.password||"");
  if(!/^\S+@\S+\.\S+$/.test(email)||pw.length<6||pw.length>256)return invalid();
  const id=await digest(email);
  if(path.endsWith("register")){
   const salt=crypto.randomUUID();
   const result=await sql("INSERT OR IGNORE INTO accounts VALUES(?,?,?)",id,salt,await hash(pw,salt)).run();
   if(!result.meta.changes)return error(409,"email-taken")
  }else{
   const a=await sql("SELECT * FROM accounts WHERE id=?",id).first();
   if(!a||a.hash!==await hash(pw,a.salt))return error(401,"bad-credentials")
  }
  return start(id)
 }
 const setting=async k=>JSON.parse((await sql("SELECT value FROM settings WHERE key=?",k).first())?.value||"[]");
 const save=(k,v)=>sql("INSERT OR REPLACE INTO settings VALUES(?,?)",k,JSON.stringify(v)).run();
 const catalog=async()=>{const gone=await setting("deleted");return menu.map(c=>({...c,items:c.items.filter(([n])=>!gone.includes(n))}))};
 if(route==="GET /api/menu")return json(await catalog());
 const token=await digest((req.headers.get("Authorization")||"").replace(/^Bearer /,""));
 const session=await sql("SELECT owner FROM sessions WHERE token=? AND expires>?",token,now).first();
 if(!session)return error(401,"unauthorized");
 const owner=session.owner,admin=owner==="admin";
 if(route==="GET /api/stock")return json({out:await setting("out")});
 if(route==="GET /api/orders"){
  const rows=await (admin?sql("SELECT * FROM orders ORDER BY num DESC LIMIT 500"):sql("SELECT * FROM orders WHERE owner=? ORDER BY num DESC LIMIT 100",owner)).all();
  return json(rows.results.map(o=>({...JSON.parse(o.details),id:o.id,num:o.num,status:o.status,ts:o.ts,by:admin?"":owner})))
 }
 if(route==="POST /api/orders"&&!admin){
  const table=String(body.table||"").trim(), items=body.items||{}, names=Object.keys(items);
  if(!/^\d{1,5}$/.test(table)||!names.length||names.some(n=>!Number.isInteger(items[n])||items[n]<1||items[n]>50))return invalid();
  const prices=new Map((await catalog()).flatMap(c=>c.items)),out=await setting("out");
  const gone=names.filter(n=>!prices.has(n)||out.includes(n));
  if(gone.length)return error(409,"out-of-stock",{items:gone});
  const details={table,items,total:names.reduce((s,n)=>s+prices.get(n)*items[n],0),pay:{method:"cash"}};
  const id=crypto.randomUUID();
  const result=await sql("INSERT INTO orders(id,owner,details,status,ts) VALUES(?,?,?,'new',?) RETURNING num",id,owner,JSON.stringify(details),now).first();
  return json({...details,id,num:result.num,status:"new",ts:now,by:owner},201)
 }
 const id=path.split("/").pop();
 if(method==="DELETE"&&path.startsWith("/api/orders/")&&!admin){
  const result=await sql("DELETE FROM orders WHERE id=? AND owner=? AND status='new'",id,owner).run();
  return result.meta.changes?json({ok:true}):error(409,"not-cancellable")
 }
 if(!admin)return error(403,"forbidden");
 if(method==="PATCH"&&path.startsWith("/api/orders/")){
  if(!body.status||({new:"cooking",cooking:"ready",ready:"done"})[body.from]!==body.status)return invalid();
  const result=await sql("UPDATE orders SET status=? WHERE id=? AND status=?",body.status,id,body.from).run();
  return result.meta.changes?json({ok:true}):error(409,"conflict")
 }
 if(route==="PUT /api/stock"&&Array.isArray(body.out)){
  const prices=new Map(menu.flatMap(c=>c.items)),out=[...new Set(body.out.filter(n=>prices.has(n)))];
  await save("out",out);return json({out})
 }
 if(method==="DELETE"&&path.startsWith("/api/menu/")){
  const name=decodeURIComponent(id);
  if(!new Map(menu.flatMap(c=>c.items)).has(name))return invalid();
  await save("deleted",[...new Set([...await setting("deleted"),name])]);return json({ok:true})
 }
 return error(404,"not-found")
}}
import fs from "node:fs";
const menu=JSON.parse(fs.readFileSync("menu.json","utf8"));
const assets=Object.create(null);
for(const f of fs.readdirSync("public",{recursive:true})){
 if(fs.statSync("public/"+f).isFile()) assets["/"+f.replaceAll("\\","/")]=fs.readFileSync("public/"+f,f.endsWith(".webp")?"base64":"utf8");
}
