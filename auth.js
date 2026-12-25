import { supabase } from './supabase-client.js'


const statusEl = document.getElementById('auth-status')
const authFormsEl = document.getElementById('auth-forms')
const authIntroEl = document.querySelector('.account-intro')
const signInForm = document.getElementById('signin-form')
const signUpForm = document.getElementById('signup-form')
const signOutBtn = document.getElementById('signout-btn')
const signupPhoneInput = document.getElementById('signup-phone')
const accountMessageDialog = document.getElementById('account-message-dialog')
const accountMessageTitle = document.getElementById('account-message-title')
const accountMessageText = document.getElementById('account-message-text')
const accountMessageClose = document.getElementById('account-message-close')
const returnDestination = new URLSearchParams(window.location.search).get('returnTo')
const validReturnDestinations = new Set(['checkout', 'shop', 'catalog'])
const requestedDestination = validReturnDestinations.has(returnDestination) ? returnDestination : ''

function continueAfterAuth() {
  if (requestedDestination === 'checkout') {
    sessionStorage.removeItem('kudos-pending-checkout')
    window.location.replace('products.html?checkout=1')
  } else if (requestedDestination === 'shop') {
    window.location.replace('products.html')
  } else if (requestedDestination === 'catalog') {
    window.location.replace('catalog.html')
  }
}

function showAccountPopup(title, message) {
  if (!accountMessageDialog || !accountMessageTitle || !accountMessageText) return
  accountMessageTitle.textContent = title
  accountMessageText.textContent = message
  accountMessageDialog.showModal()
  accountMessageClose?.focus()
}

accountMessageClose?.addEventListener('click', () => accountMessageDialog?.close())

const profileNameEl = document.getElementById('profile-name')
const profileEmailEl = document.getElementById('profile-email')
const profilePhoneEl = document.getElementById('profile-phone')
const profileNoteEl = document.getElementById('profile-note')

const ordersEmptyEl = document.querySelector('#orders .orders-empty')
const ordersContainerEl = document.getElementById('orders-list') || ordersEmptyEl
const formatMoney = (value) => '₹' + Number(value || 0).toLocaleString('en-IN')

function setStatus(message, isError = false) {
  if (!statusEl) return
  statusEl.textContent = message
  statusEl.style.color = isError ? '#991b1b' : ''
}

function escapeOrderText(value) {
  const node = document.createElement('span')
  node.textContent = value ?? ''
  return node.innerHTML
}

function renderOrders(orders, user) {
  if (!ordersContainerEl) return

  if (!user) {
    if (ordersEmptyEl) ordersEmptyEl.hidden = false
    if (ordersContainerEl !== ordersEmptyEl) ordersContainerEl.replaceChildren()
    else ordersContainerEl.innerHTML = `
      <h3>Order history is unavailable</h3>
      <p>Your orders will appear here once your account is connected.</p>
      <a class="button button--dark" href="products.html">Browse products</a>
    `
    return
  }

  if (ordersEmptyEl) ordersEmptyEl.hidden = true
  if (!orders.length) {
    ordersContainerEl.innerHTML = `
      <h3>No orders yet</h3>
      <p>Orders submitted with ${user.email || 'your account'} will appear here.</p>
      <a class="button button--dark" href="products.html">Browse products</a>
    `
    return
  }

  ordersContainerEl.innerHTML = orders.map((order) => {
    const items = Array.isArray(order.items) ? order.items : []
    const lines = items.map((item) =>
      `<li>${escapeOrderText(item.name || item.code)} (${escapeOrderText(item.size || '')}, ${escapeOrderText(item.color || '')}) × ${escapeOrderText(item.qty || 1)} — ${formatMoney((item.price || 0) * (item.qty || 1))}</li>`
    ).join('')

    const dateText = order.created_at
      ? new Date(order.created_at).toLocaleString('en-IN')
      : ''

    return `
      <article class="order-card">
        <div class="order-card__head">
          <strong>Order #${order.id}</strong>
          <span>${formatMoney(order.total)}</span>
        </div>
        ${dateText ? `<small>${dateText}</small>` : ''}
        ${order.delivery_address ? `<p><small>Delivery: ${escapeOrderText(order.delivery_address)}</small></p>` : ''}
        ${order.pricing?.rate ? `<p>Subtotal ${formatMoney(order.pricing.subtotal)} · ${Number(order.pricing.rate)}% off</p>` : ""}
        <ul>${lines}</ul>
      </article>
    `
  }).join('')
}

async function loadOrders(user) {
  if (!user) {
    renderOrders([], null)
    return
  }

  const { data, error } = await supabase
    .from('Orders')
    .select('id, delivery_address, items, total, pricing, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
  
  if (error) {
    if (ordersContainerEl) {
      ordersContainerEl.innerHTML = `
        <h3>Could not load orders</h3>
        <p>${error.message}</p>
      `
    }
    return
  }

  renderOrders(data || [], user)
}

async function renderSession(session) {
  const user = session?.user ?? null

  if (authFormsEl) authFormsEl.hidden = Boolean(user)
  if (authIntroEl) authIntroEl.hidden = Boolean(user)
  if (signOutBtn) signOutBtn.hidden = !user

  if (profileNameEl) {
    profileNameEl.textContent = user?.user_metadata?.full_name || 'Unavailable'
  }
  if (profileEmailEl) {
    profileEmailEl.textContent = user?.email || 'Unavailable'
  }
  if (profilePhoneEl) {
    profilePhoneEl.textContent = user?.phone || user?.user_metadata?.phone || 'Unavailable'
  }
  if (profileNoteEl) {
    profileNoteEl.textContent = user
      ? 'Signed in with Supabase.'
      : 'Sign in to view your profile.'
  }

  await loadOrders(user)
}

document.querySelectorAll('.password-toggle').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target || '')
    if (!input) return

    const isHidden = input.type === 'password'
    input.type = isHidden ? 'text' : 'password'
    const label = btn.querySelector('.password-toggle__label')
    if (label) label.textContent = isHidden ? 'Hide' : 'Show'
    btn.setAttribute('aria-pressed', String(isHidden))
    btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password')
  })
})

signUpForm?.addEventListener('submit', async (event) => {
  event.preventDefault()
  const fullName = document.getElementById('signup-name')?.value.trim() || ''
  const email = document.getElementById('signup-email')?.value.trim().toLowerCase() || ''
  const phone = signupPhoneInput?.value.trim() || ''
  const normalizedPhone = phone.replace(/\D/g, '')
  const password = document.getElementById('signup-password')?.value || ''

  if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    showAccountPopup('Check your phone number', 'Enter a valid phone number with 10 to 15 digits.')
    signupPhoneInput?.focus()
    return
  }

  let savedRegistrations = []
  try {
    savedRegistrations = JSON.parse(localStorage.getItem('kudos-account-registrations') || '[]')
  } catch {
    savedRegistrations = []
  }
  if (savedRegistrations.some((entry) => entry.email === email || entry.phone === normalizedPhone)) {
    showAccountPopup('Account already exists', 'An account has already been created with this email address or phone number. Please sign in instead.')
    return
  }

  setStatus('Creating account...')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName, phone,
        business_type: signUpForm.querySelector('.business-type').value,
        company: signUpForm.querySelector('.company').value.trim(),
      },
      emailRedirectTo: new URL('account.html' + (requestedDestination ? '?returnTo=' + encodeURIComponent(requestedDestination) : ''), window.location.href).href,
    },
  })

  if (error) {
    const duplicateEmail = /already registered|already exists|user already/i.test(error.message || '')
    if (duplicateEmail) {
      setStatus('')
      showAccountPopup('Account already exists', 'An account has already been created with this email address. Please sign in instead.')
      return
    }
    setStatus(error.message, true)
    return
  }

  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    setStatus('')
    showAccountPopup('Account already exists', 'An account has already been created with this email address. Please sign in instead.')
    return
  }

  savedRegistrations.push({ email, phone: normalizedPhone })
  try {
    localStorage.setItem('kudos-account-registrations', JSON.stringify(savedRegistrations))
  } catch {
    // Account creation can continue when browser storage is unavailable.
  }

  if (data.session) {
    if (requestedDestination) return continueAfterAuth()
    showAccountPopup('Account created', 'Your account has been created and you are signed in.')
  } else {
    showAccountPopup('Confirm your email', 'Your account has been created. Check your email inbox, including spam, to confirm before signing in.')
  }
  setStatus('')
  signUpForm.reset()
  signUpForm.querySelector(".business-type").dispatchEvent(new Event("change"))
})

signInForm?.addEventListener('submit', async (event) => {
  event.preventDefault()
  const email = document.getElementById('signin-email')?.value.trim() || ''
  const password = document.getElementById('signin-password')?.value || ''

  setStatus('Signing in...')
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    if (/invalid login credentials|invalid credentials/i.test(error.message || '')) {
      setStatus('')
      showAccountPopup('Sign in unsuccessful', 'The email address or password is incorrect. Please check your details and try again.')
      return
    }
    setStatus(error.message, true)
    return
  }

  if (requestedDestination) return continueAfterAuth()
  setStatus('Signed in.')
  signInForm.reset()
})

signOutBtn?.addEventListener('click', async () => {
  setStatus('Signing out...')
  const { error } = await supabase.auth.signOut()
  if (error) {
    setStatus(error.message, true)
    return
  }
  setStatus('Signed out.')
})

const { data: { session } } = await supabase.auth.getSession()
void renderSession(session)
if (session && requestedDestination) continueAfterAuth()

supabase.auth.onAuthStateChange((_event, nextSession) => {
  void renderSession(nextSession)
})
