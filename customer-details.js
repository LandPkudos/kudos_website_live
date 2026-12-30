import { supabase } from './supabase-client.js'

const cash = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money = n => cash.format(Number(n))
function tag(name,text) {
  const node = document.createElement(name)
  if (text != null) node.textContent = text
  return node
}

export function discountText(price,total) {
  if (price?.rate == null || price.subtotal == null) return 'Discount not recorded'
  const group = price.category ? price.category + ' · ' : ''
  return 'Subtotal ' + money(price.subtotal) + ' · ' + group + Number(price.rate) +
    '% off · Saved ' + money(price.subtotal-total)
}

function priceSummary(profile,container) {
  const dealer = profile.status === 'approved' && profile.rate != null
  const titles = [profile.sid, profile.status, profile.category].filter(Boolean).join(' · ')
  if (titles) container.append(tag('p',titles))
  container.append(tag('h3',dealer ? profile.rate + '% fixed dealer discount' : 'Retail pricing'))
  if (dealer) container.append(tag('p','Only the dealer shop applies this rate.'))
  const tiers = (profile.tiers || []).map(t => t.rate + '% off for ' +
    [t.units && t.units + ' units',t.amount && money(t.amount)].filter(Boolean).join(' or ') + ' or more')
  container.append(tag('p',tiers.length ? 'Product Shopping · ' + tiers.join(' · ') : 'No active retail discount.'))
  container.append(tag('p',profile.order_count + (profile.order_count===1 ? ' order' : ' orders') + ' · Ordered ' +
    money(profile.total_value) + ' · Recorded savings ' + money(profile.savings)))
  if (profile.missing) container.append(tag('small',profile.missing + ' earlier order(s) have no discount record and are excluded from savings.'))
}

function contactField(form,profile,label,key,max,required = true, multiline = false) {
  const wrap = tag('label',label)
  const input = tag(multiline ? 'textarea' : 'input')
  input.name = key
  input.value = profile[key] || ''
  input.maxLength = max
  input.required = required
  if (key === 'phone') input.type = 'tel'
  if (key === 'postal_code') { input.inputMode = 'numeric'; input.pattern='[1-9][0-9]{5}' }
  wrap.append(input)
  form.append(wrap)
}

function renderContact(root,profile,admin,saved) {
  const summary = tag('div')
  summary.className = 'contact-summary'
  summary.append(tag('strong',profile.name || profile.email),tag('p',profile.email),
    tag('p',profile.phone || 'No contact number'),tag('p',profile.delivery || 'No saved delivery address'))
  if (profile.company) summary.append(tag('p',[profile.company,profile.street,profile.postal_code].filter(Boolean).join(' · ')))
  const pricing = tag('div')
  priceSummary(profile,pricing)
  pricing.className = 'customer-prices'
  const edit = tag('details')
  edit.className = 'contact-edit'
  edit.append(tag('summary','Edit customer details'))
  const form = tag('form')
  form.autocomplete = 'off'
  contactField(form,profile,'Contact name','name',120)
  contactField(form,profile,'Phone number','phone',24)
  contactField(form,profile,'Default delivery address','delivery',1500,false,true)
  if (admin && profile.company) {
    contactField(form,profile,'Legal company name','company',160)
    contactField(form,profile,'Business street address','street',500,true,true)
    contactField(form,profile,'Business PIN code','postal_code',6)
  }
  const progress = tag('p','Updates apply to future checkouts. The verified login email and past orders stay unchanged.')
  progress.setAttribute('role','status')
  const save = tag('button','Save changes')
  save.className='button button--dark'
  save.type='submit'
  const cancel=tag('button','Cancel')
  cancel.type='button'
  cancel.className='secondary'
  cancel.onclick=()=>{edit.open=false;form.reset()}
  for(const el of form.elements) el.defaultValue=el.value
  form.append(progress,save,cancel)
  edit.append(form)
  form.onsubmit = async event => {
    event.preventDefault()
    const changes = Object.fromEntries(new FormData(form))
    changes.version=profile.version
    changes.business_version=profile.business_version
    progress.textContent = 'Saving…'
    save.disabled=true
    cancel.disabled=true
    try {
      const {data,error} = await supabase.rpc('customer_profile',{customer_id:profile.id,changes})
      if (!form.isConnected) return
      if (error) throw error
      renderContact(root,data,admin,saved)
      const savedNote = tag('p','Customer details saved.')
      savedNote.setAttribute('role','status')
      root.prepend(savedNote)
      saved(data)
    } catch (error) {
      progress.textContent=error.message
    } finally {
      save.disabled=false
      cancel.disabled=false
    }
  }
  root.replaceChildren(summary,edit,pricing)
}

export async function myContact(user) {
  const root=document.querySelector('#my-contact')
  root.replaceChildren()
  if (!user) return
  const holder=tag('div','Loading your contact and pricing…')
  root.append(holder)
  const {data,error} = await supabase.rpc('customer_profile',{customer_id:user.id})
  if (!holder.isConnected) return
  if (error) { holder.textContent='Customer details unavailable. Please reload.'; return }
  renderContact(holder,data,false,()=>{})
}

function purchase(order) {
  const block=tag('details')
  const date=new Date(order.created_at).toLocaleDateString('en-IN',{year:'numeric',month:'short',day:'numeric'})
  const price=order.pricing
  const shop=price?.storefront === 'dealer' || order.dealer_code ? 'Dealer shop' : price?.storefront === 'retail' ? 'Retail shop' : 'Earlier order'
  const rate=price?.rate == null ? 'Discount not recorded' : price.rate+'% off'
  block.append(tag('summary',['#'+order.id,date,shop,rate,money(order.total)].join(' · ')))
  block.append(tag('p',discountText(price,order.total)),tag('p',[order.customer_name,order.customer_phone,order.customer_email].filter(Boolean).join(' · ')),
    tag('p','Delivery: '+(order.delivery_address||'Unavailable')))
  const list=tag('ul')
  for (const item of Array.isArray(order.items)?order.items:[]) {
    list.append(tag('li',[item.name||item.code,item.size,item.color].filter(Boolean).join(' · ')+' × '+item.qty+' at '+money(item.price)))
  }
  block.append(list)
  return block
}
export function setupCustomers(refreshSettings) {
  const find=s=>document.querySelector(s)
  const search=find('#people-search')
  const list=find('#people-list')
  const message=find('#people-status')
  const next=find('#people-next')
  const prev=find('#people-back')
  const dialog=find('#customer-dialog')
  const info=find('#customer-info')
  const history=find('#customer-purchases')
  const loadMore=find('#customer-older')
  const notice=find('#purchase-message')
  const earlier=find('#earlier-history')
  const matches=find('#earlier-list')
  const earlierNext=find('#earlier-next')
  const heading=find('#customer-heading')
  let offset=0
  let revision=0
  let selected=null
  let timer
  let active=0
  let oldest=null
  let ready=false

  function button(label,click) {
    const b=tag('button',label)
    b.type='button'
    b.className='secondary'
    b.onclick=click
    return b
  }

  async function reload() {
    if (!ready) return
    const request=++revision
    message.textContent='Loading customers…'
    prev.disabled=next.disabled=true
    const {data,error}=await supabase.rpc('customer_directory',{search_text:search.value,offset_rows:offset})
    if (request!==revision) return
    list.replaceChildren()
    if (error) { message.textContent=error.message;return }
    for (const user of data) {
      const row=tag('article')
      const identity=tag('div')
      identity.append(tag('strong',user.name || user.email),tag('p',[user.email,user.phone].filter(Boolean).join(' · ')))
      if (user.company) identity.append(tag('small',[user.sid,user.company,user.status].filter(Boolean).join(' · ')))
      const rate=user.rate==null ? 'Retail' : user.category+' · '+user.rate+'% off'
      row.append(identity,tag('span',rate),tag('span',user.purchases+(user.purchases===1?' order':' orders')),
        button('View & edit',()=>openCustomer(user.id)))
      list.append(row)
    }
    message.textContent=data.length ? 'Showing '+(offset+1)+'–'+(offset+data.length) : 'No customers found.'
    prev.disabled=offset===0
    next.disabled=data.length<25
  }

  async function moreOrders() {
    const version=active
    loadMore.disabled=true
    notice.textContent='Loading orders…'
    const {data,error}=await supabase.rpc('customer_orders',{customer_id:selected,before_id:oldest})
    if (version!==active) return
    loadMore.disabled=false
    if (error) { notice.textContent=error.message;return }
    history.append(...data.map(purchase))
    oldest=data.at(-1)?.id || oldest
    notice.textContent=history.children.length ? '' : 'No orders placed yet.'
    loadMore.hidden=data.length<20
  }

  async function olderMatches(before = null) {
    const generation = active
    earlierNext.disabled = true
    const {data,error}=await supabase.rpc('customer_earlier_orders',{customer_id:selected,before_id:before})
    if (generation !== active) return
    earlierNext.disabled = false
    earlier.hidden = !error && !data.length && !matches.children.length
    if (error) {
      matches.textContent = 'Earlier orders could not be loaded. Reopen this customer to retry.'
      earlierNext.hidden = true
      return
    }
    matches.append(...data.map(purchase))
    earlierNext.hidden = data.length < 20
    earlierNext.onclick = () => olderMatches(data.at(-1)?.id)
  }

  async function openCustomer(id) {
    const generation=++active
    selected=id
    heading.textContent='Customer details'
    info.textContent='Loading…'
    history.replaceChildren()
    matches.replaceChildren()
    earlier.hidden = true
    loadMore.hidden=true
    notice.textContent=''
    oldest=null
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    const {data,error}=await supabase.rpc('customer_profile',{customer_id:id})
    if (generation!==active) return
    if (error) { info.textContent=error.message;return }
    heading.textContent=data.company || data.name || data.email
    renderContact(info,data,true,saved=>{
      heading.textContent=saved.company || saved.name
      void reload()
      void refreshSettings()
    })
    if (data.sid) {
      const pricing=tag('a','Review dealer discount →')
      pricing.href='#customers'
      pricing.onclick=event=>{
        event.preventDefault()
        dialog.close()
        const query = find('#customers .filter-row input')
        query.value=data.sid
        find('#customers .filter-row select').value=''
        query.dispatchEvent(new Event('input'))
        const record = find('#applications details')
        if (record) record.open = true
        find('#customers').scrollIntoView()
      }
      info.append(pricing)
    }
    void moreOrders()
    void olderMatches()
  }
  find('#close-customer').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    active++
    selected=null
    history.replaceChildren()
    info.replaceChildren()
    matches.replaceChildren()
    earlier.hidden = true
    heading.textContent=''
  }
  find('#people-refresh').onclick=reload
  search.oninput=()=>{
    revision++
    clearTimeout(timer)
    offset=0
    timer=setTimeout(reload,260)
  }
  next.onclick=()=>{offset+=25;void reload()}
  prev.onclick=()=>{offset=Math.max(0,offset-25);void reload()}
  loadMore.onclick=moreOrders
  return {
    refresh() {ready=true;void reload()},
    open:openCustomer,
    clear(){
      ready=false
      revision++
      active++
      dialog.close()
      list.replaceChildren()
      search.value=''
      offset=0
    }
  }
}
