import { supabase } from './supabase-client.js'

const list = document.querySelector('#order-list')
const notice = document.querySelector('#order-popup')
const message = document.querySelector('#orders-note')
const older = document.querySelector('#older-orders')
const check = document.querySelector('#check-orders')
const currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
let timer
let generation = 0
let newest = null
let oldest = null
let loading = false
let unread = 0

function tag(name,text) {
  const el = document.createElement(name)
  el.textContent = text
  return el
}

function orderRow(order) {
  const row = document.createElement('details')
  row.id = 'request-' + order.id
  const buyer = order.dealer_code ? order.dealer_code + ' · ' + order.dealer_company : (order.pricing?.storefront === 'retail' ? 'Retail · ' : '') + order.customer_name
  const date = new Date(order.created_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})
  const header = tag('summary',['#'+order.id, buyer, currency.format(order.total), date+' IST'].join(' · '))
  row.append(header,tag('p',[order.customer_name,order.customer_phone,order.customer_email].filter(Boolean).join(' · ')),
    tag('p','Delivery: ' + order.delivery_address))
  const lines = document.createElement('ul')
  for (const item of Array.isArray(order.items) ? order.items : []) {
    const label = [item.name || item.code,item.size,item.color].filter(Boolean).join(' · ')
    lines.append(tag('li',label + ' × ' + item.qty + ' at ' + currency.format(item.price)))
  }
  row.append(lines)
  if (order.pricing) row.append(tag('p','Subtotal ' + currency.format(order.pricing.subtotal) +
    ' · Discount ' + order.pricing.rate + '% · Total ' + currency.format(order.total)))
  return row
}

function announce(order,count) {
  unread += count
  document.querySelector('#order-alert').textContent = (unread === 1 ? 'New order' : unread + ' new orders') +
    ' · #' + order.id + ' · ' + (order.dealer_code || 'Retail') + ' · ' + currency.format(order.total)
  notice.hidden = false
}

function dismiss() {
  notice.hidden = true
  unread = 0
}

document.querySelector('#dismiss-order').onclick = dismiss
document.querySelector('#go-order').onclick = () => {
  dismiss()
  const row = list.firstElementChild
  if (!row) return
  row.open = true
  row.scrollIntoView({block:'center'})
  row.querySelector('summary').focus({preventScroll:true})
}

async function refresh(mode='latest') {
  if (loading || !timer) return
  const request = generation
  loading = true
  older.disabled = check.disabled = true
  try {
    const more = mode === 'older'
    const {data,error} = await supabase.rpc('sales_orders',{
      before_id:more ? oldest : null,after_id:more ? null : newest
    })
    if (request !== generation) return
    if (error) throw error
    const initial = newest === null
    if (more || initial || data.length === 30) {
      if (!more) list.replaceChildren()
      list.append(...data.map(orderRow))
      older.hidden = data.length < 30
      oldest = data.at(-1)?.id ?? oldest
    } else if (data.length) list.prepend(...data.map(orderRow))
    if (!more) {
      newest = data[0]?.id ?? newest ?? 0
      if (!initial && data.length) announce(data[0],data.length)
    }
    message.textContent = list.children.length ? list.children.length + ' orders shown · Updated ' +
      new Date().toLocaleTimeString('en-IN') : 'No orders yet.'
  } catch (error) {
    if (request !== generation) return
    if (error.message.includes('Administrator')) stopOrders()
    message.textContent = 'Orders unavailable. Please refresh or sign in again.'
  } finally {
    if (request === generation) {
      loading = false
      older.disabled = check.disabled = false
    }
  }
}

export function stopOrders() {
  generation++
  clearInterval(timer)
  timer = null
  newest = oldest = null
  list.replaceChildren()
  older.hidden = true
  loading = false
  dismiss()
}

export function startOrders() {
  if (!timer) timer = setInterval(() => { if (!document.hidden) void refresh() },12000)
  void refresh()
}
older.onclick = () => refresh('older')
check.onclick = () => refresh()
document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
