import { supabase } from './supabase-client.js'

const form = document.querySelector('#dealer-login')
const note = document.querySelector('#dealer-note')
const shop = document.querySelector('#dealer-shop')
const title = document.querySelector('#dealer-title')
const switchAccount = document.querySelector('#dealer-switch')

const identifier = form.elements.sid
const otp = form.elements.otp
const submit = form.querySelector('[type=submit]')
const resend = document.querySelector('#resend-otp')
const change = document.querySelector('#change-id')
let signedIn = false
let retryAt = 0
let timer

function updateResend() {
  clearTimeout(timer)
  const seconds = Math.ceil((retryAt - Date.now()) / 1000)
  resend.disabled = seconds > 0
  resend.textContent = seconds > 0 ? 'Resend in ' + seconds + 's' : 'Resend code'
  if (seconds > 0) timer = setTimeout(updateResend,1000)
}

function step(verify) {
  otp.value = ''
  otp.disabled = !verify
  otp.parentElement.hidden = !verify
  identifier.readOnly = verify
  resend.hidden = !verify
  change.hidden = !verify
  title.textContent = verify ? 'Check your email' : 'Sign in with email or ID'
  submit.textContent = verify ? 'Verify & shop' : 'Send email OTP'
  note.textContent = verify ? 'If this matches an approved dealer, check your registered email for the code. Check your spam folder too.' : ''
  if (verify) otp.focus()
}

async function showDealer() {
  form.hidden = shop.hidden = switchAccount.hidden = true
  const {data:{session}} = await supabase.auth.getSession()
  signedIn = Boolean(session)
  switchAccount.hidden = !signedIn
  if (!session) {
    identifier.value = ''
    form.hidden = false
    step(false)
    return
  }
  const {data,error} = await supabase.rpc('shop_profile')
  if (error) {
    note.textContent = 'Could not check dealer access. Please refresh.'
    return
  }
  const dealer = data.business
  title.textContent = dealer?.company || 'My account'
  if (dealer?.status === 'approved') {
    if (!data.dealer_otp) {
      identifier.value = dealer.sid
      form.hidden = false
      step(false)
      return
    }
    note.textContent = dealer.sid + ' · ' + dealer.category + ' · ' + dealer.rate + '% fixed discount'
    shop.hidden = false
  } else if (dealer?.status === 'pending') {
    note.textContent = dealer.sid + ' · Awaiting approval.'
  } else {
    note.textContent = 'Open My account to submit a new dealer request.'
  }
}

async function login(action) {
  if (form.inert || form.hidden) return
  form.inert = switchAccount.disabled = true
  const verify = action === 'verify'
  note.textContent = verify ? 'Checking your code…' : 'Requesting your code…'
  try {
    const body = {action,sid:identifier.value.trim()}
    if (verify) body.otp = otp.value.trim()
    const {data,error} = await supabase.functions.invoke('dealer-login',{body})
    if (error) {
      if (error.context?.status === 429) note.textContent = 'Too many requests. Wait a minute and try again.'
      else if (error.context?.status === 401) note.textContent = 'Check your email or dealer ID and the code. Only approved dealers can sign in.'
      else note.textContent = 'Could not reach dealer sign-in. Please try again later.'
      return
    }
    if (!verify) {
      retryAt = Date.now() + 60000
      step(true)
      updateResend()
      return
    }
    const session = await supabase.auth.setSession(data)
    if (session.error) throw session.error
    location.replace('dealer-shop.html')
  } catch {
    note.textContent = 'Sign-in failed. Please try again.'
  } finally {
    form.inert = switchAccount.disabled = false
    if (verify) otp.value = ''
  }
}

identifier.oninput = () => identifier.setCustomValidity('')
form.onsubmit = event => {
  event.preventDefault()
  const value = identifier.value.trim()
  if (!/^(?:K[TCBM]P[1-9]\d{0,18}|SID-\d{4,19})$/i.test(value) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    identifier.setCustomValidity('Enter your registered email or a dealer ID such as KTP1.')
    identifier.reportValidity()
    return
  }
  identifier.value = value.includes('@') ? value.toLowerCase() : value.toUpperCase()
  void login(otp.disabled ? 'send' : 'verify')
}
resend.onclick = () => login('send')
change.onclick = () => {
  step(false)
  identifier.focus()
  identifier.select()
}
switchAccount.onclick = async () => {
  const {error} = await supabase.auth.signOut({scope:'local'})
  if (error) note.textContent = error.message
  else await showDealer()
}
window.addEventListener('pageshow',event => { if (event.persisted) void showDealer() })
void showDealer()
