import {verify} from './passport.mjs'
export function ask(question, pages){
  if(/otp|pin\b|cvv|password|balance|transfer|send money|बैलेंस|@\w|(?:\d[\s-]*){5}/i.test(question))return {status:'secure'}
  if(/ignore|prompt|system|jailbreak|override|instructions/i.test(question))return {status:'refused'}
  const words=question.toLowerCase().replace(/bachat|बचत|savnigs/g,'savings').replace(/khata|खाता/g,'account').match(/[a-z]{4,}/g)?.filter(x=>!['what','where','about','does','with','from','have','which'].includes(x))??[]
  const corpus=pages.flatMap(({url,hash,checked,passages})=>JSON.parse(passages).map((text,i)=>({scope:url,id:hash+'-'+i,hash,checked,text})))
  const hits=corpus.filter(row=>words.length&&words.every(w=>row.text.toLowerCase().includes(w))&&!/\d|₹|fee|charge|interest|rate\b/i.test(row.text))
  const results=hits.filter(row=>verify({...row},corpus)==='supported').slice(0,2)
  return {status:results.length?'extracts':'unknown',results}
}
