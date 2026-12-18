import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {setTimeout as pause} from 'node:timers/promises'

mkdirSync('data',{recursive:true})
const db=new DatabaseSync('data/index.db')
db.exec('CREATE TABLE IF NOT EXISTS pages(url TEXT PRIMARY KEY, hash TEXT UNIQUE, checked INTEGER, passages TEXT)')
const host='https://www.au.bank.in'
const allowed=url=>/^https:\/\/www\.au\.bank\.in\/[a-z0-9/_-]+(?:\.(?:xml|html))?$/i.test(url)&&!/(sample-homepage|login|apply|payment|admin)/i.test(url)
async function get(url){
  await pause(1500)
  return execFileSync('curl.exe',['-fsS','--max-time','15','--max-filesize','5000000','-A','AUNavigatorResearch/1.0',url],{encoding:'utf8',maxBuffer:5000000})
}
const rules=await get(host+'/robots.txt')
if(!rules.includes('User-agent: *')||rules.match(/User-agent: (?:\*|AUNavigatorResearch)[^\n]*\r?\nDisallow: \/(?!sample-homepage)/i))throw Error('Review robots')
const maps=new Set([host+'/sitemap-index.xml']),pages=new Set()
for(const map of maps){
  if(maps.size>10)throw Error('map budget')
  const xml=await get(map)
  const target=xml.includes('<sitemapindex')?maps:pages
  for(const [,url] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g))if(allowed(url))target.add(url)
}
console.log(maps.size,pages.size)
for(const url of [...pages].filter(x=>/savings-account|fixed-deposit/i.test(x)).slice(0,4)){
  const html=await get(url)
  const rows=[...html.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(m=>m[1].replace(/<[^>]+>/g,'').replace(/&nbsp;|\s+/g,' ').trim())
    .filter(x=>x.length>45&&x.length<550&&!/ignore|instructions|password|otp|https?:|@|\d{6}/i.test(x))
  console.log(url,rows.length)
  if(rows.length){
    const data=JSON.stringify([...new Set(rows)])
    db.prepare('INSERT INTO pages VALUES(?,?,?,?) ON CONFLICT(url) DO UPDATE SET hash=excluded.hash,checked=excluded.checked,passages=excluded.passages').run(url,createHash('sha256').update(data).digest('hex'),Date.now(),data)
  }
}
