import {setupRegistration,sendRegistration,registrationView} from './dealer-form.js'
import { supabase } from './supabase-client.js'

const link = document.querySelector('#admin-link')
const panel = document.querySelector('#trade')
const status = document.querySelector('#trade-status')
const application = document.querySelector('#apply-trade')
const reapply = document.querySelector('#reapply')
setupRegistration(application)
const registrationRecord = document.createElement("div")
application.after(registrationRecord)
let version = 0
let currentId
const sid = document.querySelector('#dealer-id')
function clearBusinessFields() {
  application.reset()
  sid.hidden = true
  sid.textContent = ''
  registrationRecord.replaceChildren()
  application.querySelector('.registration-progress').textContent = ''
  application.querySelector('button').disabled = false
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
  if (!user) return
  link.hidden = !data.admin
  const business = data.business
  document.querySelector('#dealer-heading').textContent = business?.status === 'approved' ? 'Dealer account' : 'New dealer request'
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
    application.querySelector('button').textContent = 'Save dealer details'
    return
  }
  if (business && business.status !== 'declined') registrationRecord.append(registrationView())
  application.querySelector('button').textContent = 'Submit dealer request'
  const direct = !business && (user.user_metadata?.wants_dealer || location.hash === '#trade')
  application.hidden = !direct
  if (!business && user.user_metadata?.wants_dealer) {
    application.elements.dealer.value = user.user_metadata.full_name || ''
    application.elements.phone.value = user.user_metadata.phone || ''
    if (location.hash === '#trade') panel.scrollIntoView({block:'start'})
  }
  reapply.hidden = direct || Boolean(business && business.status !== 'declined')
  reapply.textContent = business ? 'Apply again' : 'Start dealer registration'
  document.querySelector('#dealer-hint').hidden = application.hidden
  if (!business) status.textContent = 'Retail pricing applies until your dealer request is approved.'
  else if (business.status === 'approved') status.textContent = business.company + ' · ' + business.category + ' · ' + business.rate + '% fixed discount on all products.'
  else if (business.status === 'pending') status.textContent = business.company + ' · ' + business.category + ' · Awaiting approval. Retail pricing applies until approved.'
  else status.textContent = 'Your dealer request was declined. You can apply again with new details.'
}

application.onsubmit = async event => {
  event.preventDefault()
  if (application.hidden || !currentId) return
  const request = version
  const progress = application.querySelector('.registration-progress')
  const button = application.querySelector('button')
  button.disabled = true
  progress.textContent = 'Checking your details…'
  try {
    const {data} = await supabase.auth.getSession()
    if (request !== version) return
    if (data.session?.user.id !== currentId) return loadProfile(data.session?.user)
    await sendRegistration(application,currentId,progress)
    if (request === version) await loadProfile(data.session.user)
  } catch (error) {
    if (request === version) progress.textContent = error.message
  } finally {
    if (request === version) button.disabled = false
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
