for (const block of document.querySelectorAll('.dealer-location')) {
  const address = block.querySelector('textarea')
  const pin = block.querySelector('input')
  let automatic = ''
  address.addEventListener('input', () => {
    if (pin.value && pin.value !== automatic) return
    const match = address.value.match(/\b[1-9]\d{2} ?\d{3}\b/)
    automatic = match?.[0].replace(' ','') || ''
    pin.value = automatic
  })
  pin.addEventListener('input', () => { automatic = '' })
}
