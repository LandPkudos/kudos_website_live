import { supabase } from './supabase-client.js'

const originals = [
  {
    "code": "catalog",
    "url": "KUDOS%20Price%20List%20WEF%2001.09.2026.pdf",
    "title": "Product catalog",
    "description": "Product photos, sizes, finishes and list prices",
    "caption": "Download PDF · 34.0 MB ↓"
  },
  {
    "code": "price",
    "url": "Kudos-products-by-category.csv",
    "title": "Product price list",
    "description": "Product codes, descriptions, sizes, finishes and list prices for Excel",
    "caption": "Download CSV · 115 KB ↓"
  }
]

const library = supabase.storage.from('shop-downloads')
const list = document.querySelector('#file-list')
const status = document.querySelector('#file-status')
const form = document.querySelector('#publish-file')
const kinds = {catalog:'Catalog',price:'Price list',details:'Other details'}
const formats = {
  pdf:'application/pdf', csv:'text/csv', xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', txt:'text/plain'
}

function node(tag,text) {
  const item = document.createElement(tag)
  item.textContent = text
  return item
}

function action(label,handler) {
  const btn = node('button',label)
  btn.type = 'button'
  btn.className = 'secondary'
  btn.onclick = handler
  return btn
}

async function download(file) {
  status.textContent = 'Preparing ' + file.title + '…'
  const {data,error} = await library.download(file.path)
  if (error) {
    status.textContent = 'Download unavailable. Refresh this page and try again.'
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(data)
  link.download = file.path.split('/').pop()
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href),60000)
  status.textContent = ''
}

function showFile(file) {
  const label = node('strong',file.title)
  const description = node('span',file.description)
  if (form) {
    const row = document.createElement('article')
    const info = document.createElement('div')
    info.append(label,description,node('small',file.caption + (file.visible ? ' · Published' : ' · Hidden')))
    const preview = file.code ? node('a','Download') : action('Download',() => download(file))
    if (file.code) {
      preview.href = file.url
      preview.download = ''
    }
    const change = action(file.code ? (file.visible ? 'Hide' : 'Restore') : 'Remove',() => {
      if (!file.code && !confirm('Permanently remove “' + file.title + '” from Downloads?')) return
      if (file.code && file.visible && !confirm('Hide “' + file.title + '” from Downloads? You can restore it later.')) return
      manage(async () => {
        if (file.code) {
          const {error} = await supabase.rpc('set_bundled_download',{file_code:file.code,published:!file.visible})
          if (error) throw error
          return file.visible ? 'Original hidden.' : 'Original restored.'
        }
        const {error} = await library.remove([file.path])
        if (error) throw error
        return 'File removed.'
      })
    })
    row.append(info,preview,change)
    list.append(row)
  } else if (file.visible) {
    const card = document.createElement(file.code ? 'a' : 'button')
    if (file.code) {
      card.href = file.url
      card.download = ''
    } else {
      card.type = 'button'
      card.onclick = () => download(file)
    }
    card.append(label,description,node('b',file.caption))
    list.append(card)
  }
}

export async function loadDownloads(message = '') {
  const {data,error} = await supabase.rpc('shop_downloads')
  if (error || !data) {
    status.textContent = 'Unable to load downloads. Check your sign-in and refresh the page.'
    return
  }
  list.replaceChildren()
  for (const file of data.files) {
    const [kind,,name] = file.path.split('/')
    const ext = name.split('.').pop().toUpperCase()
    const size = file.bytes >= 1000000 ? (file.bytes/1000000).toFixed(1)+' MB' : Math.ceil(file.bytes/1000)+' KB'
    showFile({
      ...file,visible:true,title:file.title || name,
      description:[kinds[kind],file.description].filter(Boolean).join(' · '),
      caption:'Download '+ext+' · '+size+' ↓'
    })
  }
  for (const file of originals) showFile({...file,visible:data.originals[file.code]})
  status.textContent = list.children.length ? message : 'No documents available yet.'
}

async function manage(operation) {
  const panel = form.closest('section')
  if (panel.inert) return
  panel.inert = true
  status.textContent = 'Saving…'
  try {
    const message = await operation()
    await loadDownloads(message)
  } catch (error) {
    status.textContent = 'Could not update downloads. ' + error.message
  } finally {
    panel.inert = false
  }
}

if (form) {
  form.onsubmit = event => {
    event.preventDefault()
    const fields = new FormData(form)
    const file = fields.get('document')
    const extension = file.name.split('.').pop().toLowerCase()
    if (!Object.hasOwn(formats,extension) || !file.size || file.size > 52428800) {
      status.textContent = 'Choose a supported, nonempty file up to 50 MB.'
      return
    }
    const path = [fields.get('kind'),crypto.randomUUID(),file.name.slice(0,file.name.lastIndexOf('.')).replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,90)+'.'+extension].join('/')
    manage(async () => {
      status.textContent = 'Uploading ' + file.name + '…'
      const {error} = await library.upload(path,file,{
        contentType:formats[extension],
        metadata:{title:fields.get('title').trim(),description:fields.get('description').trim()}
      })
      if (error) throw error
      form.reset()
      return 'Published to Downloads.'
    })
  }
} else {
  void loadDownloads()
}
