const form=document.querySelector('form'), output=document.querySelector('section')
form.onsubmit=async event=>{
  event.preventDefault()
  const question=form.querySelector('input').value
  if(/otp|pin\b|cvv|password|@|(?:\d[\s-]*){5}/i.test(question)){
    form.reset()
    output.textContent='Please leave out private information.'
    return
  }
  form.querySelector('button').disabled=true
  output.textContent='Searching…'
  try{
    const response=await fetch('/v1/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question}),signal:AbortSignal.timeout(8000)})
    const {results,status}=await response.json()
    output.textContent={unknown:'No reliable match. Try fewer keywords.',secure:'Please use official secure banking channels.',refused:'I can only search public articles.',extracts:'Article excerpts · check current terms with the bank'}[status]
    for(const row of results||[]){
      const article=document.createElement('article'),link=document.createElement('a')
      article.textContent=row.text
      link.href=row.scope
      link.rel='noreferrer'
      link.textContent='Read original ↗ · checked '+new Date(row.checked).toLocaleDateString()
      article.append(link)
      output.append(article)
    }
  }catch{output.textContent='Search unavailable. Please retry shortly.'}
  finally{form.querySelector('button').disabled=false}
}
