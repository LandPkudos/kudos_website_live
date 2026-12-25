import { supabase } from './supabase-client.js'

const link = document.querySelector('#admin-link')
const panel = document.querySelector('#trade')
const status = document.querySelector('#trade-status')
const application = document.querySelector('#apply-trade')
const selects = document.querySelectorAll('.business-type')
let version = 0

for (const select of selects) {
  const company = select.closest('form').querySelector('.company')
  select.onchange = () => {
    company.parentElement.hidden = !select.value
    company.required = Boolean(select.value)
    if (!select.value) company.value = ''
  }
}

async function loadProfile(user) {
  const request = ++version
  link.hidden = true
  panel.hidden = !user
  application.hidden = true
  status.textContent = 'Checking your account…'
  const {data,error} = await supabase.rpc('shop_profile')
  if (request !== version) return
  if (error) {
    status.textContent = 'Business pricing is unavailable. Please try again later.'
    return
  }
  for (const select of selects) {
    const previous = select.value
    select.replaceChildren(new Option(select.closest('#signup-form') ? 'End user' : 'Select a business type',''))
    for (const name of data.categories) select.add(new Option(name,name))
    select.value = previous
  }
  if (!user) return
  link.hidden = !data.admin
  const business = data.business
  application.hidden = Boolean(business && business.status !== 'declined')
  if (!business) status.textContent = 'You have retail pricing. Apply below for a business discount.'
  else if (business.status === 'approved') status.textContent = business.company + ' · ' + business.category + ' · ' + business.rate + '% fixed discount on all products.'
  else if (business.status === 'pending') status.textContent = business.company + ' · ' + business.category + ' · Awaiting approval. Retail pricing applies until approved.'
  else status.textContent = 'Your business request was declined. You can update your details and reapply.'
}

application.onsubmit = async event => {
  event.preventDefault()
  const button = application.querySelector('button')
  button.disabled = true
  const {error} = await supabase.rpc('apply_business',{
    company_name: application.querySelector('.company').value.trim(),
    business_type: application.querySelector('select').value
  })
  button.disabled = false
  if (error) status.textContent = error.message
  else {
    const {data} = await supabase.auth.getSession()
    await loadProfile(data.session?.user)
  }
}

supabase.auth.onAuthStateChange((event,session) => {
  if (event !== 'TOKEN_REFRESHED') setTimeout(() => loadProfile(session?.user),0)
})
