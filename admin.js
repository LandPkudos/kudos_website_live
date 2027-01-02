import {setupCustomers} from './customer-details.js?v=registration'
import { setupRegistration, sendRegistration, registrationView } from './dealer-form.js'
import { supabase } from './supabase-client.js'
import { inventoryAdmin } from './inventory-admin.js'
import { loadDownloads } from './downloads.js'

import { startOrders, stopOrders } from './sales-orders.js?v=profile'

const find = selector => document.querySelector(selector)
const inventory = inventoryAdmin(supabase)
const people = setupCustomers(()=>save('read'))
const feedback = find('#feedback')
const controls = find('#controls')
let state

function element(tag, text) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  return node
}

function field(title, name, value, step = 1) {
  const label = element('label', title)
  const input = element('input')
  input.type = 'number'
  input.name = name
  input.step = step
  input.defaultValue = value ?? ''
  input.min = name === 'rate' ? 0 : step
  if (name === 'rate') {
    input.max = 100
    input.required = true
    input.placeholder = 'Set rate'
  }
  label.append(input)
  return label
}

function settingsRow(action, title, values, fields) {
  const form = element('form')
  const button = element('button','Save')
  form.append(element('strong',title), ...fields, button)
  form.onsubmit = event => {
    event.preventDefault()
    const changes = Object.fromEntries(new FormData(form))
    for (const key of Object.keys(changes)) {
      if (changes[key] === '') changes[key] = null
    }
    save(action, {...values,...changes})
  }
  return form
}

function dealerDiscount(user, record, categorySelect, updateCategory) {
  const category = state.categories.find(c => c.name === user.category)
  const custom = user.individual_rate != null
  const rate = user.individual_rate ?? category.rate
  const panel = element('div')
  panel.className = 'dealer-discount'
  const summary = element('strong', rate + '% off · ' + (custom ? 'Individual' : user.category + ' category') + ' · Locked')
  const edit = element('button','Edit discount')
  edit.type = 'button'
  edit.className = 'secondary'
  const editor = element('div')
  const form = element('form')
  const label = field('Individual discount (%)','rate',rate,0.01)
  const input = label.querySelector('input')
  const cancel = element('button','Cancel')
  cancel.type = 'button'
  cancel.className = 'secondary'
  function lock() {
    form.reset()
    categorySelect.value = user.category
    editor.hidden = true
    edit.hidden = false
    summary.hidden = false
  }
  edit.onclick = () => {
    summary.hidden = true
    edit.hidden = true
    editor.hidden = false
    input.focus()
    input.select()
  }
  cancel.onclick = () => {
    lock()
    edit.focus()
  }
  const apply = value => save('dealer_rate',{id:user.id,updated_at:user.updated_at,rate:value})
  form.onsubmit = event => {
    event.preventDefault()
    if (editor.hidden) return
    apply(input.valueAsNumber)
  }
  form.append(label,element('button','Save & lock'),cancel)
  if (custom) {
    const reset = element('button','Use category rate (' + category.rate + '%)')
    reset.type = 'button'
    reset.className = 'secondary'
    reset.onclick = () => { if (!editor.hidden) apply(null) }
    form.append(reset)
  }
  const categoryRow = element('div')
  categoryRow.className = 'dealer-category'
  categoryRow.append(categorySelect,updateCategory)
  editor.append(form,categoryRow)
  if (custom) editor.append(element('small','Changing category keeps the individual discount.'))
  panel.append(summary,edit,editor)
  lock()
  record.append(panel)
  record.addEventListener('toggle',() => {
    if (!record.open) lock()
  })
}

function showCustomers(reopenId) {
  const list = find('#applications')
  list.replaceChildren()
  const search = find('#customers .filter-row input').value.trim().toLowerCase()
  const status = find('#customers .filter-row select').value.toLowerCase()
  for (const user of state.customers) {
    if (status && user.status !== status) continue
    if (![user.sid,user.previous_sid,user.company,user.email,user.name,user.phone,user.address,user.pin,user.city,user.state,user.dealer_type].join(' ').toLowerCase().includes(search)) continue
    const row = element('article')
    const details = element('div')
    const code = element('span',user.sid || 'No SID assigned')
    code.dataset.sid = user.sid || ''
    const record = registrationView(user.id)
    const heading = element('header')
    heading.append(element('strong',user.company),code,element('small',user.status.toUpperCase()))
    details.append(heading,record)
    record.append(element('p',[user.name,user.email,user.phone].filter(Boolean).join(' · ')),
      element('small',[user.dealer_type,user.category !== user.dealer_type && user.category].filter(Boolean).join(' · ')))
    if (user.previous_sid) record.append(element('p','Previous SID · '+user.previous_sid))
    const edit = element('button','Profile & orders')
    edit.className = 'secondary'
    edit.onclick = () => people.open(user.id)
    edit.type = "button"
    const actions = element('div')
    actions.className = 'dealer-actions'
    actions.append(edit)
    const select = element('select')
    select.setAttribute('aria-label','Discount category for ' + user.company)
    for (const c of state.categories) {
      select.add(new Option(c.name + (c.rate == null ? ' · Set rate first' : ' · '+c.rate+'%'), c.name))
    }
    select.value = user.category
    const approve = element('button',user.status === 'approved' ? 'Update category' : 'Approve')
    const decline = element('button',user.status === 'approved' ? 'Revoke' : 'Decline')
    decline.className = 'secondary'
    const review = (status, category) => save('review',{id:user.id,updated_at:user.updated_at,category,status})
    if (user.status !== 'approved' && !user.dealer_type) {
      approve.disabled = true
      approve.textContent = 'Registration incomplete'
    }
    approve.onclick = () => review('approved',select.value)
    decline.onclick = () => review('declined',user.category)
    row.append(details)
    if (user.status === 'approved') {
      dealerDiscount(user,record,select,approve)
    } else {
      actions.append(select,approve)
    }
    if (user.status !== 'declined') actions.append(decline)
    record.append(actions)
    record.open = user.id === reopenId
    list.append(row)
  }
  if (!list.children.length) list.append(element('p','No matching business applications.'))
}

function render(action, payload) {
  // Saving one row must not clear unsaved edits in other rows.
  if (action === 'retail') return
  if (action === 'review' || action === 'dealer_rate') return showCustomers(payload.id)
  const drafts = new Map()
  if (action === 'category') {
    for (const row of find('#categories').children) {
      const name = row.querySelector('strong').textContent
      const input = row.querySelector('input')
      if (name !== payload.category && input.value !== input.defaultValue) drafts.set(name,input.value)
    }
  }
  find('#tiers').replaceChildren(...state.retail.map(t =>
    settingsRow('retail',t.rate+'% off',{rate:t.rate},[
      field('Minimum units','units',t.units),field('Minimum subtotal (₹)','amount',t.amount,0.01)
    ])))
  find('#categories').replaceChildren(...state.categories.map(c =>
    settingsRow('category',c.name,{category:c.name},[field('Discount (%)','rate',c.rate,0.01)])))
  for (const row of find('#categories').children) {
    const name = row.querySelector('strong').textContent
    if (drafts.has(name)) row.querySelector('input').value = drafts.get(name)
  }

  showCustomers()
}

async function save(action = 'read', payload = {}) {
  if (controls.inert) return
  controls.inert = true
  feedback.textContent = action === 'read' ? 'Loading settings…' : 'Saving…'
  try {
    const {data,error} = await supabase.rpc('manage_shop',{action,payload})
    if (error) throw error
    state = data
    render(action,payload)
    controls.hidden = false
    people.refresh()
    if (action === 'read' && location.hash === '#downloads') find('#downloads').scrollIntoView()
    if (action === 'read') {
      void loadDownloads()
      startOrders()
      void inventory.load()
      if (['#sales-orders','#customers','#people','#inventory'].includes(location.hash)) find(location.hash).scrollIntoView()
    }
    const pending = state.customers.filter(c => c.status === 'pending').length
    feedback.textContent = (action === 'read' ? '' : 'Saved. ') + pending + ' awaiting approval'
    if (action === 'category' && find('#new-category input').value.trim() === payload.category) find('#new-category').reset()
  } catch (error) {
    feedback.textContent = error.message
    if (action === 'read' || error.code === 'PGRST202' || error.message.includes('Administrator')) {
      stopOrders()
      inventory.clear()
    people.clear()
      controls.hidden = true
      feedback.textContent = 'Sign in with an approved admin account. If access is unavailable, check the Supabase setup.'
    }
    feedback.scrollIntoView({block:'center'})
  } finally {
    controls.inert = false
  }
}

const registration = find('#register-dealer')
const registrationStatus = find('#registration-message')
setupRegistration(registration)

registration.onsubmit = async event => {
  event.preventDefault()
  const submit = registration.querySelector('button')
  submit.disabled = true
  registrationStatus.textContent = 'Saving dealer registration…'
  try {
    const data = await sendRegistration(registration,null,registrationStatus)
    registrationStatus.textContent = 'Saved. Dealer ID: '+data
    find('#customers .filter-row input').value = data
    find('#customers .filter-row select').value = ''
    await save()
  } catch (error) {
    registrationStatus.textContent = error.message
  } finally {
    submit.disabled = false
  }
}

find('#new-category').onsubmit = event => {
  event.preventDefault()
  const values = Object.fromEntries(new FormData(event.target))
  values.category = values.category.trim()
  if (state.categories.some(c => c.name.toLowerCase() === values.category.toLowerCase())) {
    feedback.textContent = 'This category already exists. Edit its rate above.'
    feedback.scrollIntoView()
    return
  }
  save('category',values)
}
find('#customers .filter-row input').oninput = showCustomers
find('#customers .filter-row select').onchange = showCustomers
find('#refresh').onclick = () => save()
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') {
    stopOrders()
    inventory.clear()
    people.clear()
    registration.reset()
    find('#applications').replaceChildren()
    state = null
    find('#controls').hidden = true
    location.replace('account.html')
  }
})
save()
