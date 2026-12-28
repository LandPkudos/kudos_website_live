import { supabase } from './supabase-client.js'

const form = document.querySelector('#dealer-login')
const note = document.querySelector('#dealer-note')
const shop = document.querySelector('#dealer-shop')
const title = document.querySelector('#dealer-title')
const switchAccount = document.querySelector('#dealer-switch')

async function showDealer() {
  const {data:{session}} = await supabase.auth.getSession()
  form.hidden = Boolean(session)
  switchAccount.hidden = !session
  shop.hidden = true
  if (!session) {
    title.textContent = 'Your credentials'
    note.textContent = ''
    return
  }
  const {data,error} = await supabase.rpc('shop_profile')
  if (error) {
    note.textContent = 'Could not check your dealer status. Please refresh.'
    return
  }
  const dealer = data.business
  title.textContent = dealer?.company || 'My account'
  if (dealer?.status === 'approved') {
    note.textContent = dealer.sid + ' · ' + dealer.category + ' · ' + dealer.rate + '% fixed discount'
    shop.hidden = false
  } else if (dealer?.status === 'pending') {
    note.textContent = dealer.sid + ' · Awaiting approval. You can still shop at retail prices from My account.'
  } else {
    note.textContent = 'Open My account to submit a new dealer request.'
  }
}

form.onsubmit = async event => {
  event.preventDefault()
  const button = form.querySelector('button')
  button.disabled = true
  note.textContent = 'Signing in…'
  try {
    const {data,error} = await supabase.functions.invoke('dealer-login',{
      body:{sid:form.elements.sid.value.trim().toUpperCase(),password:form.elements.password.value}
    })
    if (error) {
      note.textContent = error.context?.status === 401
        ? 'Check your dealer ID and password. Dealer access requires approval.'
        : 'Unable to sign in. Try again later or sign in with your email under Accounts.'
      return
    }
    const result = await supabase.auth.setSession(data)
    if (result.error) throw result.error
    location.replace('dealer-shop.html')
  } catch {
    note.textContent = 'Sign-in failed. Please try again.'
  } finally {
    form.elements.password.value = ''
    button.disabled = false
  }
}
switchAccount.onclick = async () => {
  const {error} = await supabase.auth.signOut()
  if (error) note.textContent = error.message
  else await showDealer()
}
window.addEventListener('pageshow',event => { if (event.persisted) void showDealer() })
void showDealer()
