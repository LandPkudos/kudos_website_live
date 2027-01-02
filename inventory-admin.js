export function inventoryAdmin(client) {
  const el = id => document.getElementById('zo-'+id)
  const section = document.querySelector('#inventory')
  const variants = el('variant')
  const items = el('item')
  const form = el('form')
  let data
  let session = 0

  function updateItems() {
    const current = data.links[variants.value]
    const term = el('query').value.trim().toLowerCase()
    const assigned = new Set(Object.values(data.links))
    const options = [new Option('Choose a Zoho SKU','')]
    for (const item of data.items) {
      if (item.id !== current && (assigned.has(item.id) || item.qty == null)) continue
      const title = item.sku+' · '+item.name+' · '+(item.qty ?? 'No stock data')
      if (item.id === current || title.toLowerCase().includes(term)) options.push(new Option(title,item.id))
    }
    items.replaceChildren(...options)
    items.value = current || ''
    el('remove').disabled = !current
    el('current').textContent = current ? 'Matched SKU · '+(data.items.find(i=>i.id===current)?.sku || 'Item unavailable in Zoho') : 'No SKU matched'
  }
  function updateVariants() {
    const term = el('search').value.trim().toLowerCase()
    const selected = variants.value
    const result = data.variants.filter(v=>v.toLowerCase().includes(term))
    variants.replaceChildren(...result.slice(0,100).map(v=>new Option((data.links[v]?'✓ ':'')+v.split('|').join(' · '),v)))
    if (result.slice(0,100).includes(selected)) variants.value = selected
    if (!result.length) variants.add(new Option('No matching variants',''))
    if (result.length>100) variants.add(new Option('Search to narrow the first 100 results',''))
    updateItems()
  }
  function render() {
    el('connect').hidden = false
    el('connect').open = !data.organization
    el('tools').hidden = !data.organization
    el('status').textContent = data.organization ? 'Organization '+data.organization+' · '+(data.active?'Sync enabled':'Sync paused')+
      ' · Last stock refresh '+(data.refreshed?new Date(data.refreshed).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'pending') : 'Connect your India organization to load SKUs and match stock.'
    if (!data.organization) return
    form.elements.org.value = data.organization
    form.elements.customer.value = data.customer
    el('toggle').textContent = data.active?'Pause sync':'Enable sync'
    const count = data.variants.filter(v=>data.links[v]).length
    el('stats').textContent = count+' of '+data.variants.length+' website variants matched · '+data.items.length+' Zoho items. '+(data.warning||'')
    el('match').hidden = data.active
    el('remove').hidden = data.active
    updateVariants()
    el('orders').replaceChildren()
    for (const order of data.orders) {
      const row = document.createElement('p')
      const term = {waiting:'Queued',sending:'Sending',draft:'Draft in Zoho',settled:'Refreshing stock',complete:'Processed',error:'Needs review'}[order.stage]
      row.textContent = ['WEB-'+order.id,term,order.remote_id,order.error].filter(Boolean).join(' · ')
      if (order.stage==='error') {
        const retry = document.createElement('button')
        retry.type = 'button'
        retry.className = 'secondary'
        retry.textContent = 'Retry'
        retry.onclick = ()=>run('retry',{id:order.id})
        row.append(' ',retry)
      }
      el('orders').append(row)
    }
    if (!data.orders.length) el('orders').textContent = 'No website orders queued yet.'
  }

  async function run(task='read',args={}) {
    if (section.inert) return
    const generation = session
    section.inert = true
    el('note').textContent = task==='connect'?'Connecting to Zoho India…':task==='refresh'?'Checking Zoho orders and stock…':'Loading…'
    try {
      if (task==='connect'||task==='refresh') {
        const result = await client.functions.invoke('zoho-inventory',{body:{action:task,...args}})
        if (result.error) {
          const problem = await result.error.context?.json?.().catch(()=>null)
          throw Error(problem?.message || 'Could not reach Zoho. Check your sign-in and try again.')
        }
        task='read'
        args={}
      }
      const result = await client.rpc('zoho_admin',{task,args})
      if (generation!==session) return
      if (result.error) throw result.error
      data = result.data
      render()
      el('note').textContent = task==='link'?'Matches saved.':task==='retry'?'Order queued for retry.':''
    } catch (e) {
      if (session===generation) el('note').textContent=e.message
    } finally {
      if (session===generation) section.inert=false
    }
  }
  form.onsubmit = event=>{
    event.preventDefault()
    const fields = Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
    for(const k of ['client_secret','code']) form.elements[k].value=''
    void run('connect',fields)
  }
  el('search').oninput = updateVariants
  variants.onchange = updateItems
  el('query').oninput = updateItems
  el('match').onsubmit = event=>{
    event.preventDefault()
    void run('link',{variant:variants.value,item:items.value})
  }
  el('remove').onclick = ()=>run('link',{variant:variants.value})
  el('refresh').onclick = ()=>run('refresh')
  el('toggle').onclick = ()=>{
    if (data.active && !confirm('Pause stock checks and order sync? Orders placed during the pause will stay on the website.')) return
    if (!data.active && !confirm('Enable stock checks in both shops? Unmatched variants will be unavailable. New orders and buyer details will be sent to Zoho Inventory India as sales order drafts.')) return
    void run(data.active?'pause':'activate')
  }
  return {load:()=>run(),clear(){
    session++
    data=null
    form.reset()
    el('connect').hidden=true
    section.inert=false
    el('tools').hidden=true
    for (const node of [el('orders'),items,variants,el('note'),el('status'),el('current'),el('stats')]) node.replaceChildren()
  }}
}
