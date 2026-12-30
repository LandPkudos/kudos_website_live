import { supabase } from './supabase-client.js'

const bucket = supabase.storage.from('dealer-proofs')
const dealerTypes = ['Shop / Showroom','Architecture / Interior','Builder / Contractor','Modular / Furniture / Factory']

export function setupRegistration(form) {
  const fields = form.querySelector('.trade-fields')
  fields.innerHTML = `
    <fieldset><legend>Business details</legend>
      <label>Dealer type<select name="dealer_type" class="business-type" required>
        <option value="">Choose your business type</option></select></label>
      <label>Legal company name<input name="company" class="company" required maxlength="160"></label>
      <label>Owner / partner / dealer name<input name="dealer" required maxlength="120"></label>
      <label>Phone number<input name="phone" type="tel" required maxlength="24" inputmode="tel"></label>
      <label>GSTIN<input name="gst" required maxlength="15" autocapitalize="characters" placeholder="15 characters"></label>
      <label class="gst-option"><input type="checkbox" name="unregistered">Not registered for GST</label>
    </fieldset>
    <fieldset><legend>Business address</legend>
      <label class="wide">Street, building and locality<textarea name="address" rows="3" maxlength="500" required></textarea></label>
      <label>City / town / village<input name="city" maxlength="100" required></label>
      <label>State / union territory<input name="state" maxlength="90" required></label>
      <label>PIN code<input name="pin" required maxlength="6" inputmode="numeric" pattern="[1-9][0-9]{5}" placeholder="6 digits"></label>
      <small>Include the PIN in the street address to fill it automatically, or enter it here.</small>
    </fieldset>
    <fieldset><legend>Accounts contact</legend>
      <label>Contact name<input name="accounts_name" maxlength="120" required></label>
      <label>Phone number<input name="accounts_phone" type="tel" inputmode="tel" maxlength="24" required></label>
      <label class="wide">Email address<input name="accounts_email" type="email" maxlength="254" required></label>
    </fieldset>
    <fieldset><legend>Bank details</legend>
      <label>Account holder<input name="holder" maxlength="160"></label>
      <label>Bank name<input name="bank_name" maxlength="120"></label>
      <label>Account number<input name="bank_number" inputmode="numeric" maxlength="24" pattern="[0-9]{6,24}"></label>
      <label>Confirm account number<input name="repeat_number" inputmode="numeric" maxlength="24"></label>
      <label>IFSC<input name="ifsc" maxlength="11" autocapitalize="characters" placeholder="11 characters"></label>
      <small>Optional. Complete all bank fields if provided. Never enter a card PIN, OTP or password.</small>
    </fieldset>
    <fieldset><legend>Purchase documents</legend>
      <label class="wide">Invoices or purchase orders (optional)<input name="proofs" type="file" accept=".pdf,.jpg,.jpeg,.png" multiple></label>
      <small class="wide">Up to 3 files, 10 MB each. PDF, JPG or PNG. Only the applicant and Sales admin can access submitted documents.</small>
    </fieldset>`
  const f = form.elements
  for (const type of dealerTypes) f.dealer_type.add(new Option(type,type))
  f.unregistered.onchange = () => {
    f.gst.disabled = f.unregistered.checked
    if (f.gst.disabled) f.gst.value = ''
  }
  let autoPin = ''
  f.address.oninput = () => {
    if (f.pin.value && f.pin.value !== autoPin) return
    autoPin = f.address.value.match(/\b[1-9]\d{2} ?\d{3}\b/)?.[0].replace(' ','') || ''
    f.pin.value = autoPin
  }
  f.pin.oninput = () => { autoPin = '' }
  form.addEventListener('reset', () => { autoPin = ''; f.gst.disabled = false })
  for (const field of [f.gst,f.ifsc]) field.oninput = () => { field.value = field.value.toUpperCase() }
}

export async function sendRegistration(form, owner, status) {
  const values = new FormData(form)
  if (form.dataset.version) values.set('dealer_type',form.elements.dealer_type.value)
  const read = key => String(values.get(key) || '').trim()
  const files = values.getAll('proofs').filter(file => file.name)
  const types = {pdf:'application/pdf',png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg'}
  if (files.length > 3) throw Error('Please select up to three purchase documents.')
  for (const file of files) {
    const ext = file.name.split('.').pop().toLowerCase()
    if (!Object.hasOwn(types,ext) || !file.size || file.size > 10485760 || file.name.length>180)
      throw Error('Choose PDF, JPG or PNG documents of up to 10 MB each with shorter file names.')
  }
  const details = {}
  if (form.dataset.version) details.version = form.dataset.version
  for (const key of ['company','dealer_type','dealer','phone','address','pin','city','state','accounts_name','accounts_phone','accounts_email']) {
    details[key] = read(key)
    if (!details[key]) throw Error('Please complete all required contact and business fields.')
  }
  details.gst = values.has('unregistered') ? 'UNREGISTERED' : read('gst').toUpperCase()
  if (details.gst !== 'UNREGISTERED' && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(details.gst))
    throw Error('Check the 15-character GSTIN.')
  if (['holder','bank_name','bank_number','repeat_number','ifsc'].some(key=>read(key))) {
    if (!read('holder') || !read('bank_name') || !/^[0-9]{6,24}$/.test(read('bank_number')) ||
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(read('ifsc').toUpperCase())) throw Error('Complete the bank details and check the IFSC.')
    if (read('bank_number') !== read('repeat_number')) throw Error('The bank account numbers do not match.')
    Object.assign(details,{holder:read('holder'),bank_name:read('bank_name'),bank_number:read('bank_number'),ifsc:read('ifsc').toUpperCase()})
  }
  if (form.id === 'register-dealer') details.account_email = read('email')
  const {data:{session}} = await supabase.auth.getSession()
  const id = session?.user.id
  if (!id || (owner && id!==owner)) throw Error('Sign in again to continue.')
  details.documents = []
  try {
    for (const file of files) {
      status.textContent = 'Uploading document ' + (details.documents.length+1) + ' of ' + files.length + '…'
      const ext = file.name.split('.').pop().toLowerCase()
      const path = id+'/'+crypto.randomUUID()+'.'+ext
      const {error} = await bucket.upload(path,file,{contentType:types[ext]})
      if (error) throw error
      details.documents.push({path,label:file.name})
    }
    status.textContent = 'Saving registration…'
    const {data,error} = await supabase.rpc('request_dealer',{details})
    if (error) throw error
    form.reset()
    return data
  } catch(error) {
    // Storage denies deletion once a file has been linked to a registration.
    if (details.documents.length) await bucket.remove(details.documents.map(doc=>doc.path)).catch(()=>{})
    throw error
  }
}

// Fetch sensitive registration data only when a customer or reviewer opens the record.
export function registrationView(id = null) {
  const block = document.createElement('details')
  block.className = 'dealer-record'
  const summary = document.createElement('summary')
  summary.textContent = 'Registration details'
  const body = document.createElement('div')
  block.append(summary,body)
  bindRegistration(block,body,id)
  return block
}

export function bindRegistration(block,body,id,onEdit) {
  let generation = 0
  const line = (title,value) => {
    const p = document.createElement('p')
    const label = document.createElement('strong')
    label.textContent = title+' · '
    p.append(label,document.createTextNode(value || 'Not provided'))
    body.append(p)
  }
  function button(title,work) {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'button button--line'
    b.textContent = title
    b.onclick = async () => {
      b.disabled = true
      const error = document.createElement('p')
      error.setAttribute('role','alert')
      b.after(error)
      try {
        await work(b)
        error.remove()
      } catch {
        error.textContent = 'Could not open this record. Refresh and check your sign-in.'
      } finally { b.disabled = false }
    }
    body.append(b)
  }
  async function load() {
    const request = ++generation
    body.replaceChildren()
    if (!block.open || body.hidden) return
    body.textContent = 'Loading registration…'
    const {data,error}=await supabase.rpc('dealer_registration',{applicant:id})
    if (generation!==request || !block.isConnected || !block.open || body.hidden) return
    if (error || !data) {
      body.textContent = 'Registration unavailable. Close and reopen to try again.'
      return
    }
    body.replaceChildren()
    if (onEdit) button('Edit details',() => onEdit(data))
    line('Legal name',data.company)
    line('Dealer type',data.dealer_type)
    line('Owner / partner / dealer',data.dealer)
    line('Phone',data.phone)
    line('GSTIN',data.gst==='UNREGISTERED'?'Not registered':data.gst)
    line('Address',[data.address,data.city,data.state,data.pin].filter(Boolean).join(', '))
    line('Accounts contact',[data.accounts_name,data.accounts_phone,data.accounts_email].filter(Boolean).join(' · '))
    line('Bank account',data.bank_last4 ? '•••• '+data.bank_last4 : '')
    if (id && data.bank_last4) {
      button('Reveal bank details',async b => {
        if (!confirm('Show full bank details on this screen for 30 seconds?')) return
        const {data:bank,error} = await supabase.rpc('reveal_dealer_bank',{applicant:id})
        if (error || !bank) throw Error()
        if (generation!==request || !block.isConnected || document.hidden) return
        const info = document.createElement('p')
        info.textContent = [bank.holder,bank.bank_name,bank.bank_number,bank.ifsc].join(' · ')
        b.after(info)
        b.hidden = true
        const hide = () => { info.remove(); b.hidden = false }
        setTimeout(hide,30000)
        document.addEventListener('visibilitychange',hide,{once:true})
      })
    }
    line('Purchase documents',data.documents.length+' attached')
    for (const file of data.documents) {
      button('Download '+file.label,async () => {
        const {data:blob,error} = await bucket.download(file.path)
        if (error) throw error
        const a=document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = file.label.replace(/[^a-zA-Z0-9_. -]/g,'_').replace(/\.[^.]+$/,'')+'.'+file.path.split('.').pop()
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      })
    }
  }
  block.ontoggle = load
  return load
}
