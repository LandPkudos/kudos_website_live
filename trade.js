import { supabase } from './supabase-client.js'

const link = document.querySelector('#admin-link')
const panel = document.querySelector('#trade')
const status = document.querySelector('#trade-status')
const application = document.querySelector('#apply-trade')
const reapply = document.querySelector('#reapply')
const selects = document.querySelectorAll('.business-type')
let version = 0
let currentId
const sid = document.querySelector('#dealer-id')
for (const select of selects) {
  const company = select.closest('form').querySelector('.company')
  select.onchange = () => {
    const block = select.closest('form').querySelector('.dealer-location')
    block.hidden = !select.value
    for (const field of block.querySelectorAll('input,textarea')) {
      field.required = Boolean(select.value)
      if (!select.value) field.value = ''
    }
    company.parentElement.hidden = !select.value
    company.required = Boolean(select.value)
    if (!select.value) company.value = ''
  }
}

function clearBusinessFields() {
  application.reset()
  sid.hidden = true
  sid.textContent = ''
  for (const select of selects) {
    select.value = ''
    select.onchange()
  }
}

reapply.onclick = () => {
  clearBusinessFields()
  reapply.hidden = true
  document.querySelector('#dealer-hint').hidden = false
  application.hidden = false
  application.querySelector('select').focus()
}

async function loadProfile(user) {
  const request = ++version
  currentId = user?.id
  clearBusinessFields()
  reapply.hidden = true
  application.querySelector('button').disabled = false
  link.hidden = true
  panel.hidden = !user
  application.hidden = true
  status.textContent = 'Checking your account…'
  const {data,error} = await supabase.rpc('shop_profile')
  if (request !== version) return
  if (error) {
    status.textContent = 'Dealer requests are unavailable. Please try again later.'
    return
  }
  for (const select of selects) {
    select.replaceChildren(new Option(select.closest('#signup-form') ? 'End user' : 'Select a business type',''))
    for (const name of data.categories) select.add(new Option(name,name))
    select.value = ''
    select.onchange()
  }
  if (!user) return
  link.hidden = !data.admin
  const business = data.business
  document.querySelector('#dealer-heading').textContent = business?.status === 'approved' ? 'Dealer account' : 'New dealer request'
  document.querySelector('#dealer-hint').hidden = Boolean(business && business.has_contact && business.status !== 'declined')
  if (business?.sid && business.status !== 'declined') {
    sid.hidden = false
    sid.textContent = 'Dealer ID: ' + business.sid + (business.status === 'approved' ? ' · Use with your account password under Dealers.' : ' · Login opens after approval.')
  }
  if (business?.status === 'approved') {
    const enter = document.createElement('a')
    enter.href = 'dealer-shop.html'
    enter.textContent = 'Open dealer shop →'
    sid.append(' ',enter)
  }
  if (business && !business.has_contact && business.status !== 'declined') {
    status.textContent = 'Complete your dealer contact details. Your existing category and approval status will be kept.'
    application.hidden = false
    const type = application.querySelector('select')
    type.value = business.category
    type.onchange()
    type.disabled = true
    application.querySelector('.company').value = business.company
    application.querySelector('.dealer-name').value = business.contact_name || user.user_metadata?.full_name || ''
    application.querySelector('.dealer-phone').value = business.contact_phone || user.user_metadata?.phone || ''
    application.querySelector('button').textContent = 'Save dealer details'
    return
  }
  application.querySelector('select').disabled = false
  application.querySelector('button').textContent = 'Submit dealer request'
  application.hidden = Boolean(business)
  reapply.hidden = business?.status !== 'declined'
  if (!business) status.textContent = 'Enter your business details to request dealer pricing. Retail prices apply until approval.'
  else if (business.status === 'approved') status.textContent = business.company + ' · ' + business.category + ' · ' + business.rate + '% fixed discount on all products.'
  else if (business.status === 'pending') status.textContent = business.company + ' · ' + business.category + ' · Awaiting approval. Retail pricing applies until approved.'
  else status.textContent = 'Your dealer request was declined. You can apply again with new details.'
}

application.onsubmit = async event => {
  event.preventDefault()
  if (application.hidden || !currentId) return
  const request = version
  const company = application.querySelector('.company').value.trim()
  const category = application.querySelector('select').value
  if (!company || !category) {
    status.textContent = 'Select a business type and enter your business name.'
    return
  }
  const button = application.querySelector('button')
  button.disabled = true
  const {data} = await supabase.auth.getSession()
  if (request !== version) return
  if (data.session?.user.id !== currentId) return loadProfile(data.session?.user)
  const {error} = await supabase.rpc('request_dealer',{
    details: {
      company,category,
      dealer: application.querySelector('.dealer-name').value.trim(),
      phone: application.querySelector('.dealer-phone').value.trim(),
      address: application.querySelector('.dealer-address').value.trim(),
      pin: application.querySelector('.dealer-pin').value.trim()
    }
  })
  if (request !== version) return
  button.disabled = false
  if (error) status.textContent = error.message
  else await loadProfile(data.session.user)
}

supabase.auth.onAuthStateChange((event,session) => {
  if (event === 'INITIAL_SESSION' || currentId !== session?.user.id || event === 'SIGNED_OUT') {
    void loadProfile(session?.user)
  }
})

window.addEventListener('pageshow', async event => {
  if (!event.persisted) return
  panel.hidden = true
  clearBusinessFields()
  const {data} = await supabase.auth.getSession()
  await loadProfile(data.session?.user)
})
