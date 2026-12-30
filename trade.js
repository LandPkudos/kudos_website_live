import {setupRegistration,sendRegistration,bindRegistration} from './dealer-form.js?v=edit'
import { supabase } from './supabase-client.js'

const link = document.querySelector('#admin-link')
const panel = document.querySelector('#trade')
const status = document.querySelector('#trade-status')
const application = document.querySelector('#apply-trade')
const reapply = document.querySelector('#reapply')
setupRegistration(application)
const registrationRecord = document.querySelector('#saved-registration')
const action = document.querySelector('#dealer-action')
const bankHint = application.elements.bank_number.closest('fieldset').querySelector('small')
const defaultBankHint = bankHint.textContent
const type = application.elements.dealer_type
const typeNote = document.createElement('small')
typeNote.textContent = 'Contact Sales to change your dealer type.'
type.after(typeNote)
const submit = application.querySelector('button[type=submit]')
const cancel = document.querySelector('#cancel-dealer')
const readRecord = bindRegistration(panel,registrationRecord,null,editRegistration)
const openDealer = () => { panel.open = true }
document.querySelector('a[href="#trade"]').addEventListener('click',openDealer)
window.addEventListener('hashchange',() => { if (location.hash === '#trade') openDealer() })
let version = 0
let currentId
const sid = document.querySelector('#dealer-id')
function resetForm() {
  application.reset()
  delete application.dataset.version
  type.disabled = false
  typeNote.hidden = true
  bankHint.textContent = defaultBankHint
  application.querySelector('.registration-progress').textContent = ''
}

function editRegistration(data) {
  resetForm()
  const fields = application.elements
  for (const key of ['company','dealer_type','dealer','phone','address','city','state','pin','accounts_name','accounts_phone','accounts_email']) {
    fields[key].value = data[key] || ''
  }
  fields.unregistered.checked = data.gst === 'UNREGISTERED'
  fields.gst.value = fields.unregistered.checked ? '' : data.gst || ''
  fields.gst.disabled = fields.unregistered.checked
  type.disabled = true
  typeNote.hidden = false
  if (data.bank_last4) bankHint.textContent = 'Account ending in ' + data.bank_last4 + '. Leave these fields blank to keep it, or complete all bank fields to replace it.'
  application.dataset.version = data.version
  registrationRecord.hidden = true
  application.hidden = false
  submit.textContent = 'Save changes'
  fields.company.focus()
}

cancel.onclick = () => {
  if (application.dataset.version) {
    resetForm()
    application.hidden = true
    registrationRecord.hidden = false
    void readRecord()
  } else {
    panel.open = false
    panel.querySelector('summary').focus()
  }
}

function clearBusinessFields() {
  resetForm()
  registrationRecord.hidden = true
  sid.hidden = true
  sid.textContent = ''
  registrationRecord.replaceChildren()
  submit.disabled = cancel.disabled = false
}

reapply.onclick = () => {
  clearBusinessFields()
  reapply.hidden = true
  document.querySelector('#dealer-hint').hidden = false
  application.hidden = false
  application.querySelector('select').focus()
}

async function loadProfile(user,justSaved = false) {
  const request = ++version
  if (currentId !== user?.id) panel.open = false
  currentId = user?.id
  clearBusinessFields()
  reapply.hidden = true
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
  if (!user) return
  link.hidden = !data.admin
  const business = data.business
  const saved = business?.has_contact && business.status !== 'declined'
  document.querySelector('#dealer-heading').textContent = business && business.status !== 'declined' ? 'Dealer account' : 'New dealer request'
  action.textContent = saved ? 'View & edit' : 'Add details'
  if (location.hash === '#trade') panel.open = true
  document.querySelector('#dealer-hint').hidden = Boolean(business && business.has_contact && business.status !== 'declined')
  if (business?.sid && business.status !== 'declined') {
    sid.hidden = false
    sid.textContent = 'Dealer ID: ' + business.sid + (business.status === 'approved' ? ' · Sign in under Dealers with an email OTP.' : ' · Login opens after approval.')
  }
  if (business?.status === 'approved') {
    const enter = document.createElement('a')
    enter.href = data.dealer_otp ? 'dealer-shop.html' : 'dealers.html'
    enter.textContent = 'Open dealer shop →'
    sid.append(' ',enter)
  }
  if (business && !business.has_contact && business.status !== 'declined') {
    status.textContent = 'Complete your registration to confirm your dealer type and ID.'
    application.hidden = false
    const f = application.elements
    f.company.value = business.company
    f.dealer.value = business.contact_name || user.user_metadata?.full_name || ''
    f.phone.value = business.contact_phone || user.user_metadata?.phone || ''
    f.address.value = business.street || ''
    f.pin.value = business.postal_code || ''
    submit.textContent = 'Save dealer details'
    return
  }
  if (saved) {
    registrationRecord.hidden = false
    if (panel.open) void readRecord()
  }
  submit.textContent = 'Submit dealer request'
  application.hidden = Boolean(business)
  if (!business && user.user_metadata?.wants_dealer) {
    application.elements.dealer.value = user.user_metadata.full_name || ''
    application.elements.phone.value = user.user_metadata.phone || ''
    if (location.hash === '#trade') panel.scrollIntoView({block:'start'})
  }
  reapply.hidden = business?.status !== 'declined'
  document.querySelector('#dealer-hint').hidden = application.hidden
  if (!business) status.textContent = 'Retail pricing applies until your dealer request is approved.'
  else if (business.status === 'approved') status.textContent = business.company + ' · ' + business.category + ' · ' + business.rate + '% fixed discount on all products.'
  else if (business.status === 'pending') status.textContent = business.company + ' · ' + business.category + ' · Awaiting approval. Retail pricing applies until approved.'
  else status.textContent = 'Your dealer request was declined. You can apply again with new details.'
  if (justSaved) status.textContent = 'Details saved. ' + status.textContent
}

application.onsubmit = async event => {
  event.preventDefault()
  if (application.hidden || !currentId || submit.disabled) return
  const request = version
  const progress = application.querySelector('.registration-progress')
  submit.disabled = cancel.disabled = true
  progress.textContent = 'Checking your details…'
  try {
    const {data} = await supabase.auth.getSession()
    if (request !== version) return
    if (data.session?.user.id !== currentId) return loadProfile(data.session?.user)
    await sendRegistration(application,currentId,progress)
    if (request === version) await loadProfile(data.session.user,true)
  } catch (error) {
    if (request === version) progress.textContent = error.message
  } finally {
    if (request === version) submit.disabled = cancel.disabled = false
  }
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
