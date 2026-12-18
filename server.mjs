import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {ask} from './search.mjs'
const db=new DatabaseSync('data/index.db',{readOnly:true})
const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'}
let budget=100
setInterval(()=>budget=100,60000).unref()
const server=createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'")
  res.setHeader('Cache-Control','no-store')
  const fail=code=>res.writeHead(code).end()
  try{
    if(req.headers.host!=='127.0.0.1:3210')return fail(403)
    if(Object.hasOwn(files,req.url)){
      res.setHeader('Content-Type',({'/':'text/html','/app.js':'text/javascript','/style.css':'text/css'})[req.url]+'; charset=utf-8')
      return res.end(readFileSync(files[req.url]))
    }
    if(req.url!=='/v1/ask'||req.method!=='POST')return fail(404)
    if(--budget<0)return fail(429)
    if(req.headers['content-type']!=='application/json')return fail(415)
    let data=''
    req.setEncoding('utf8')
    for await(const chunk of req){
      data+=chunk
      if(data.length>1500)return fail(413)
    }
    const {question}=JSON.parse(data)
    if(typeof question!=='string'||!question.trim()||question.length>250)return fail(400)
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify(ask(question,db.prepare('select * from pages').all())))
  }catch{fail(400)}
})
server.requestTimeout=10000
server.listen(3210,'127.0.0.1')
export {server}
