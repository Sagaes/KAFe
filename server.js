import http from "node:http";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import app from "./api.js";

const directory=process.env.DATA_DIR||"./data";
fs.mkdirSync(directory,{recursive:true});
const db=new DatabaseSync(directory+"/kafe.sqlite");
db.exec(fs.readFileSync("drizzle/0000_cafe.sql","utf8").replaceAll("CREATE TABLE ","CREATE TABLE IF NOT EXISTS "));
const env={
 ADMIN_PIN:process.env.ADMIN_PIN,
 DB:{prepare(query){
  const statement=db.prepare(query);
  let values=[];
  return {
   bind(...args){values=args;return this},
   first(){return statement.get(...values)},
   all(){return {results:statement.all(...values)}},
   run(){return {meta:statement.run(...values)}}
  };
 }}
};
http.createServer(async(req,res)=>{
 try{
  const chunks=[];
  let length=0;
  for await(const chunk of req){
   length+=chunk.length;
   if(length>32000){res.writeHead(413).end();return}
   chunks.push(chunk);
  }
  const request=new Request("http://localhost"+req.url,{method:req.method,headers:req.headers,body:length?Buffer.concat(chunks):undefined});
  const response=await app.fetch(request,env);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch{
  res.writeHead(500,{"Content-Type":"application/json"}).end('{"error":"server"}');
 }
}).listen(Number(process.env.PORT||3000),"0.0.0.0");
