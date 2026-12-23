import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = 'https://fhrmsalqnqkmhgmmfaox.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZocm1zYWxxbnFrbWhnbW1mYW94Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MDc1NTAsImV4cCI6MjExMzQ4MzU1MH0.PF4c6xbGTmwQlf_r-3vbRtBXd582Zl0Kw0Vw5s0cMuY'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

const statusEl = document.getElementById('auth-status')
const authFormsEl = document.getElementById('auth-forms')
const signInForm = document.getElementById('signin-form')
const signUpForm = document.getElementById('signup-form')
const signOutBtn = document.getElementById('signout-btn')

const profileNameEl = document.getElementById('profile-name')
const profileEmailEl = document.getElementById('profile-email')
const profilePhoneEl = document.getElementById('profile-phone')
const profileNoteEl = document.getElementById('profile-note')

const ordersContainerEl = document.querySelector('#orders .orders-empty') || document.getElementById('orders-list')
const formatMoney = (value) => '₹' + Number(value || 0).toLocaleString('en-IN')

function setStatus(message, isError = false) {
  if (!statusEl) return
  statusEl.textContent = message
  statusEl.style.color = isError ? '#991b1b' : ''
}

function renderOrders(orders, user) {
  if (!ordersContainerEl) return

  if (!user) {
    ordersContainerEl.innerHTML = `
      <h3>Order history is unavailable</h3>
      <p>Your orders will appear here once your account is connected.</p>
      <a class="button button--dark" href="products.html">Browse products</a>
    `
    return
  }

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
      `<li>${item.name || item.code} (${item.size || ''}, ${item.color || ''}) × ${item.qty || 1} — ${formatMoney((item.price || 0) * (item.qty || 1))}</li>`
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
        ${order.delivery_address ? `<p><small>Delivery: ${order.delivery_address}</small></p>` : ''}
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

  let query = supabase
    .from('Orders')
    .select('id, customer_email, delivery_address, items, total, created_at')
    .order('created_at', { ascending: false })

  if (user.email) {
    query = query.or(`user_id.eq.${user.id},customer_email.ilike.${user.email}`)
  } else {
    query = query.eq('user_id', user.id)
  }

const { data, error } = await supabase
  .from('Orders')
  .select('id, customer_email, delivery_address, items, total, created_at')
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
  if (signOutBtn) signOutBtn.hidden = !user

  if (profileNameEl) {
    profileNameEl.textContent = user?.user_metadata?.full_name || 'Unavailable'
  }
  if (profileEmailEl) {
    profileEmailEl.textContent = user?.email || 'Unavailable'
  }
  if (profilePhoneEl) {
    profilePhoneEl.textContent = user?.phone || 'Unavailable'
  }
  if (profileNoteEl) {
    profileNoteEl.textContent = user
      ? 'Signed in with Supabase.'
      : 'Your details will appear here when account sign-in is connected.'
  }

  await loadOrders(user)
}

document.querySelectorAll('.password-toggle').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target || '')
    if (!input) return

    const isHidden = input.type === 'password'
    input.type = isHidden ? 'text' : 'password'
    btn.textContent = isHidden ? 'Hide' : 'Show'
    btn.setAttribute('aria-pressed', String(isHidden))
    btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password')
  })
})

signUpForm?.addEventListener('submit', async (event) => {
  event.preventDefault()
  const fullName = document.getElementById('signup-name')?.value.trim() || ''
  const email = document.getElementById('signup-email')?.value.trim() || ''
  const password = document.getElementById('signup-password')?.value || ''

  setStatus('Creating account...')
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${window.location.origin}/account.html`,
    },
  })

  if (error) {
    setStatus(error.message, true)
    return
  }

  if (data.session) {
    setStatus('Account created and signed in.')
  } else {
    setStatus('Account created. Check your email inbox (and spam folder) to confirm before signing in.')
  }
  signUpForm.reset()
})

signInForm?.addEventListener('submit', async (event) => {
  event.preventDefault()
  const email = document.getElementById('signin-email')?.value.trim() || ''
  const password = document.getElementById('signin-password')?.value || ''

  setStatus('Signing in...')
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    setStatus(error.message, true)
    return
  }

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
await renderSession(session)

supabase.auth.onAuthStateChange((_event, nextSession) => {
  void renderSession(nextSession)
})