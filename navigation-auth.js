import { supabase } from './supabase-client.js'

const protectedPages = new Map([
  ['products.html', 'shop'],
  ['dealer-shop.html', 'dealer'],
  ['catalog.html', 'catalog'],
])

function getProtectedPage(url) {
  if (url.origin !== window.location.origin) return null
  const page = url.pathname.split('/').pop()
  if (page === 'catalog.html' && url.hash === '#downloads') return { page, returnTo: 'downloads' }
  const returnTo = protectedPages.get(page)
  return returnTo ? { page, returnTo } : null
}

document.addEventListener('click', async (event) => {
  const link = event.target.closest('a[href]')
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return

  const destination = new URL(link.href, window.location.href)
  const protectedPage = getProtectedPage(destination)
  if (!protectedPage) return

  event.preventDefault()
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.user) {
    window.location.assign(destination.href)
    return
  }

  if (protectedPage.returnTo === 'dealer') return window.location.assign('dealers.html')
  window.location.assign('account.html?returnTo=' + encodeURIComponent(protectedPage.returnTo))
})

const currentPage = getProtectedPage(new URL(window.location.href))
if (currentPage) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) {
    if (currentPage.returnTo === 'dealer') window.location.replace('dealers.html')
    else window.location.replace('account.html?returnTo=' + encodeURIComponent(currentPage.returnTo))
  }
}
