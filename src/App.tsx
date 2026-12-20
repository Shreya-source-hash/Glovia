import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { supabase, storageBucket } from './lib/supabase'
import type { Category, Product, ProductDraft, Profile } from './types'

function imageUrl(path: string | null) {
  if (!path || !supabase) return ''
  return supabase.storage.from(storageBucket).getPublicUrl(path).data.publicUrl
}

function ConfigMessage() {
  return <div className="config-message">Connect Supabase by adding your project URL and publishable key to the local <code>.env</code> file, then restart the app.</div>
}

function Header() {
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) window.alert(error.message)
    else navigate('/')
  }

  return <header className="site-header">
    <Link className="brand" to="/">glovia<span>✦</span><small>JEWELLERY</small></Link>
    <button className="mobile-menu" onClick={() => setMenuOpen(value => !value)} aria-label="Toggle menu">☰</button>
    <nav className={menuOpen ? 'main-nav open' : 'main-nav'}>
      <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
      <a href="/#collection" onClick={() => setMenuOpen(false)}>Collection</a>
      {session
        ? <button className="nav-link" onClick={() => void signOut()}>Sign out{profile?.full_name ? ` · ${profile.full_name}` : ''}</button>
        : <Link to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>}
      {profile?.role === 'admin' && <Link className="admin-nav" to="/admin">Admin studio</Link>}
    </nav>
  </header>
}

function PageShell() {
  return <><Header /><Routes>
    <Route index element={<HomePage />} />
    <Route path="products/:id" element={<ProductDetails />} />
    <Route path="login" element={<AuthPage mode="login" />} />
    <Route path="register" element={<AuthPage mode="register" />} />
    <Route path="*" element={<main className="section"><h1>Page not found</h1><Link to="/">Back to the collection</Link></main>} />
  </Routes><footer className="site-footer"><Link className="brand" to="/">glovia<span>✦</span><small>JEWELLERY</small></Link><p>Handmade with care, chosen by you.</p><span>© {new Date().getFullYear()} Glovia Jewellery</span></footer></>
}

function HomePage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    if (!supabase) { setLoading(false); return }
    supabase.from('products').select('*, categories(name)').eq('is_available', true).order('created_at', { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(queryError.message)
        else setProducts((data || []) as Product[])
        setLoading(false)
      })
    return () => { active = false }
  }, [])

  return <main>
    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">A LITTLE SPARKLE, A LOT OF HEART</span><h1>Jewellery made<br />for your moments.</h1><p>Thoughtful handmade pieces to celebrate the everyday and everything special.</p><a className="button button-dark" href="#collection">Explore the collection <span>→</span></a><div className="hero-note"><span>✦</span> Made by hand, chosen with love</div></div>
      <div className="hero-art"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-pearl pearl-one" /><div className="art-pearl pearl-two" /><div className="art-caption">THE GLOVIA EDITION<br /><strong>Little things, lasting joy.</strong></div></div>
    </section>
    {!supabase && <ConfigMessage />}
    <section className="collection section" id="collection">
      <div className="section-heading"><div><span className="eyebrow">CURATED WITH CARE</span><h2>The collection</h2><p>Find a little something that feels like you.</p></div></div>
      {error && <p className="error-message">{error}</p>}
      {loading ? <p className="muted">Loading the collection…</p> : products.length
        ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div>
        : <div className="empty-collection"><span>✦</span><h3>Your next favourite piece is on its way.</h3><p>Our collection will appear here once products are added in the admin studio.</p></div>}
    </section>
  </main>
}

function ProductCard({ product }: { product: Product }) {
  const src = imageUrl(product.image_path)
  return <Link className="product-card" to={`/products/${product.id}`}>
    <div className="product-photo">{src ? <img src={src} alt={product.name} /> : <div className="photo-placeholder">✦</div>}<span className="view-label">View piece ↗</span></div>
    <div className="product-info"><span>{product.categories?.name || 'HANDMADE JEWELLERY'}</span><h3>{product.name}</h3><strong>₹{Number(product.price).toLocaleString('en-IN')}</strong></div>
  </Link>
}

function ProductDetails() {
  const { id } = useParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const whatsapp = import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined

  useEffect(() => {
    if (!supabase || !id) { setLoading(false); return }
    supabase.from('products').select('*, categories(name)').eq('id', id).maybeSingle().then(({ data, error: queryError }) => {
      if (queryError) setError(queryError.message)
      setProduct(data as Product | null)
      setLoading(false)
    })
  }, [id])

  if (loading) return <main className="section"><p className="muted">Loading piece…</p></main>
  if (error) return <main className="section"><p className="error-message">{error}</p></main>
  if (!product) return <main className="section"><h1>Piece not found</h1><Link to="/">Back to collection</Link></main>

  const message = encodeURIComponent(`Hello! I'm interested in ${product.name}.`)
  return <main className="detail-layout">
    <div className="detail-photo">{product.image_path ? <img src={imageUrl(product.image_path)} alt={product.name} /> : <div className="photo-placeholder">✦</div>}</div>
    <div className="detail-copy"><Link className="back-link" to="/">← Back to collection</Link><span className="eyebrow">{product.categories?.name || 'HANDMADE JEWELLERY'}</span><h1>{product.name}</h1><strong className="detail-price">₹{Number(product.price).toLocaleString('en-IN')}</strong><p>{product.description || 'A little handmade treasure, created to make your day feel special.'}</p>{whatsapp && <a className="button button-dark" href={`https://wa.me/${whatsapp}?text=${message}`} target="_blank" rel="noreferrer">Ask about this piece <span>↗</span></a>}</div>
  </main>
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  return <main className="auth-page"><div className="auth-card"><span className="eyebrow">WELCOME TO GLOVIA</span><h1>{mode === 'login' ? 'Welcome back' : 'Join our little community'}</h1><p>{mode === 'login' ? 'Sign in with your mobile number and password.' : 'Create an account with your name, mobile number and password.'}</p><AuthForm mode={mode} /><Link className="auth-switch" to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}</Link></div></main>
}

function authErrorMessage(message: string) {
  return /email rate limit|rate limit exceeded|too many requests/i.test(message)
    ? 'Too many attempts. Please wait a few minutes and try again.'
    : message
}

function AuthForm({ mode, adminOnly = false }: { mode: 'login' | 'register'; adminOnly?: boolean }) {
  const navigate = useNavigate()
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('phone')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured. Add the project URL and publishable key to .env.'); return }
    const normalizedPhone = phone.replace(/[\s()-]/g, '')
    if (!adminOnly && authMethod === 'phone' && !/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError('Enter your mobile number with country code, such as +919876543210.')
      return
    }
    setBusy(true); setError(''); setMessage('')
    if (adminOnly || authMethod === 'email') {
      if (mode === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
        if (signUpError) setError(authErrorMessage(signUpError.message))
        else if (!data.session) setMessage('Account created. Check your email to confirm your account, then sign in.')
        else setMessage('Account created. You can now sign in.')
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
        if (signInError) setError(authErrorMessage(signInError.message))
        else navigate(adminOnly ? '/admin' : '/')
      }
    } else {
      if (mode === 'register') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          phone: normalizedPhone,
          password,
          options: { data: { full_name: name.trim() } },
        })
        if (signUpError) setError(signUpError.message)
        else if (!data.session) setMessage('Account created. Phone confirmation is enabled in Supabase; SMS delivery must be configured.')
        else setMessage('Account created. You are now signed in.')
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ phone: normalizedPhone, password })
        if (signInError) setError(signInError.message)
        else navigate('/')
      }
    }
    setBusy(false)
  }

  return <form className="stack-form" onSubmit={submit}>
    {(adminOnly || authMethod === 'email') ? <>
      {mode === 'register' && <label>Full name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required /></label>}
      <label>Email<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
      <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
    </> : <>
      {mode === 'register' && <label>Full name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required /></label>}
      <label>Mobile number<input type="tel" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" placeholder="+919876543210" required /></label>
      <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
    </>}
    {error && <p className="error-message">{error}</p>}{message && <p className="success-message">{message}</p>}
    <button className="button button-dark full-button" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? (adminOnly ? 'Sign in to admin' : 'Sign in') : 'Create account'} <span>→</span></button>
    {!adminOnly && <button className="auth-switch" type="button" onClick={() => { setAuthMethod(authMethod === 'phone' ? 'email' : 'phone'); setError(''); setMessage('') }}>{authMethod === 'phone' ? 'Use email and password instead' : 'Use mobile number instead'}</button>}
  </form>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (!supabase) return <main className="section"><ConfigMessage /></main>
  if (loading || (session && !profile)) return <main className="section"><p className="muted">Checking your account…</p></main>
  if (!session) return <Navigate to="/admin/login" replace />
  if (profile?.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

function AdminLoginPage() {
  return <main className="auth-page"><div className="auth-card"><Link className="brand" to="/">glovia<span>✦</span><small>STUDIO</small></Link><span className="eyebrow">ADMIN ACCESS</span><h1>Your studio</h1><p>Sign in with your admin account.</p><AuthForm mode="login" adminOnly /></div></main>
}

function AdminPage() {
  const { profile } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [customers, setCustomers] = useState<Profile[]>([])
  const [stock, setStock] = useState<Record<string, number>>({})
  const [tab, setTab] = useState<'products' | 'categories' | 'customers'>('products')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [categoryName, setCategoryName] = useState('')

  const loadData = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const [productResult, categoryResult, customerResult, inventoryResult] = await Promise.all([
      supabase.from('products').select('*, categories(name)').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('product_inventory').select('product_id, quantity'),
    ])
    const errors = [productResult.error, categoryResult.error, customerResult.error, inventoryResult.error].filter(Boolean)
    if (errors.length) setError(errors.map(item => item?.message).join(' · '))
    setProducts((productResult.data || []) as Product[])
    setCategories((categoryResult.data || []) as Category[])
    setCustomers((customerResult.data || []) as Profile[])
    setStock(Object.fromEntries((inventoryResult.data || []).map(item => [item.product_id, item.quantity])))
    setLoading(false)
  }, [])

  useEffect(() => { void loadData() }, [loadData])

  const totalStock = useMemo(() => products.reduce((sum, item) => sum + (stock[item.id] || 0), 0), [products, stock])

  const removeProduct = async (product: Product) => {
    if (!supabase || !window.confirm(`Remove "${product.name}" from the collection?`)) return
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id)
    if (deleteError) { setError(deleteError.message); return }
    let warning = ''
    if (product.image_path) {
      const { error: storageError } = await supabase.storage.from(storageBucket).remove([product.image_path])
      if (storageError) warning = `Product removed, but image cleanup failed: ${storageError.message}`
    }
    setNotice(warning || 'Product removed.')
    void loadData()
  }

  const addCategory = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    const name = categoryName.trim()
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const { error: insertError } = await supabase.from('categories').insert({ name, slug })
    if (insertError) setError(insertError.message)
    else { setCategoryName(''); setNotice('Category added.'); void loadData() }
  }

  const removeCategory = async (category: Category) => {
    if (!supabase || !window.confirm(`Remove category "${category.name}"? Its products will become uncategorised.`)) return
    const { error: deleteError } = await supabase.from('categories').delete().eq('id', category.id)
    if (deleteError) setError(deleteError.message)
    else { setNotice('Category removed.'); void loadData() }
  }

  return <main className="admin-layout">
    <aside className="admin-sidebar"><Link className="brand" to="/">glovia<span>✦</span><small>STUDIO</small></Link><span className="sidebar-label">YOUR STUDIO</span><button className={tab === 'products' ? 'selected' : ''} onClick={() => setTab('products')}>✦ Collection <b>{products.length}</b></button><button className={tab === 'categories' ? 'selected' : ''} onClick={() => setTab('categories')}>◇ Categories</button><button className={tab === 'customers' ? 'selected' : ''} onClick={() => setTab('customers')}>♡ Customers <b>{customers.length}</b></button><div className="sidebar-bottom"><span>Signed in as {profile?.full_name || profile?.email}</span><SignOutButton /></div></aside>
    <section className="admin-content">
      <div className="admin-heading"><div><span className="eyebrow">YOUR LITTLE STUDIO</span><h1>{tab === 'products' ? 'The collection' : tab === 'categories' ? 'Categories' : 'Your customers'}</h1></div>{tab === 'products' && <button className="button button-dark" onClick={() => { setEditing(null); setShowEditor(true) }}>＋ Add a piece</button>}</div>
      {error && <p className="error-banner">{error}<button onClick={() => setError('')}>×</button></p>}
      {notice && <p className="success-banner">{notice}<button onClick={() => setNotice('')}>×</button></p>}
      <div className="stats-grid"><div><span>Pieces</span><strong>{products.length}</strong></div><div><span>Units in stock</span><strong>{totalStock}</strong></div><div><span>Customers</span><strong>{customers.filter(item => item.role === 'customer').length}</strong></div><div><span>Categories</span><strong>{categories.length}</strong></div></div>
      {tab === 'products' && <section className="admin-panel"><div className="panel-title"><div><h2>Your pieces</h2><p>Manage product details and inventory.</p></div></div>{loading ? <p className="muted">Loading products…</p> : products.length ? <div className="product-table"><div className="table-head"><span>PIECE</span><span>PRICE</span><span>STOCK</span><span>STATUS</span><span>ACTIONS</span></div>{products.map(product => <div className="table-row" key={product.id}><div className="table-piece">{product.image_path ? <img src={imageUrl(product.image_path)} alt="" /> : <span className="mini-placeholder">✦</span>}<div><strong>{product.name}</strong><small>{product.categories?.name || 'Uncategorised'}</small></div></div><span>₹{Number(product.price).toLocaleString('en-IN')}</span><strong>{stock[product.id] ?? '—'}</strong><span className={product.is_available ? 'status-live' : 'status-hidden'}>{product.is_available ? 'Live' : 'Hidden'}</span><div className="row-actions"><button onClick={() => { setEditing(product); setShowEditor(true) }}>Edit</button><button className="delete-button" onClick={() => void removeProduct(product)}>Remove</button></div></div>)}</div> : <div className="empty-state"><span>✦</span><p>Your collection is ready for its first piece.</p><button className="text-button" onClick={() => setShowEditor(true)}>Add your first product →</button></div>}</section>}
      {tab === 'categories' && <section className="admin-panel"><div className="panel-title"><div><h2>Categories</h2><p>Organise the collection with helpful labels.</p></div></div><form className="category-form" onSubmit={addCategory}><input value={categoryName} onChange={event => setCategoryName(event.target.value)} placeholder="e.g. Earrings" required /><button className="button button-dark">Add category</button></form>{categories.map(category => <div className="category-row" key={category.id}><strong>{category.name}</strong><button className="delete-button" onClick={() => void removeCategory(category)}>Remove</button></div>)}</section>}
      {tab === 'customers' && <section className="admin-panel"><div className="panel-title"><div><h2>Your customers</h2><p>Accounts registered on your website.</p></div></div>{loading ? <p className="muted">Loading customers…</p> : customers.map(customer => <div className="customer-row" key={customer.id}><div className="avatar">{(customer.full_name || 'G').slice(0, 1).toUpperCase()}</div><div><strong>{customer.full_name || 'Glovia customer'}</strong><small>{customer.email}</small></div><span>{customer.role}</span></div>)}</section>}
    </section>
    {showEditor && <ProductEditor product={editing} stockQuantity={editing ? stock[editing.id] ?? 0 : 0} categories={categories} onClose={() => setShowEditor(false)} onSaved={warning => { setShowEditor(false); setNotice(warning || (editing ? 'Changes saved.' : 'Product added.')); void loadData() }} />}
  </main>
}

function SignOutButton() {
  const navigate = useNavigate()
  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) window.alert(error.message)
    else navigate('/')
  }
  return <button className="text-button" onClick={() => void signOut()}>Sign out</button>
}

function ProductEditor({ product, stockQuantity, categories, onClose, onSaved }: { product: Product | null; stockQuantity: number; categories: Category[]; onClose: () => void; onSaved: (warning?: string) => void }) {
  const [draft, setDraft] = useState<ProductDraft>({
    name: product?.name || '',
    description: product?.description || '',
    price: product ? Number(product.price) : 0,
    stock_quantity: stockQuantity,
    category_id: product?.category_id || null,
    is_available: product?.is_available ?? true,
  })
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const setField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft(previous => ({ ...previous, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured.'); return }
    if (!Number.isInteger(draft.stock_quantity) || draft.stock_quantity < 0) { setError('Stock must be a whole number greater than or equal to zero.'); return }
    if (!(draft.price > 0)) { setError('Price must be greater than zero.'); return }
    setBusy(true); setError('')
    let imagePath = product?.image_path || null
    if (file) {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const uploadedPath = `${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from(storageBucket).upload(uploadedPath, file, { upsert: false, contentType: file.type })
      if (uploadError) { setError(uploadError.message); setBusy(false); return }
      imagePath = uploadedPath
    }

    const { stock_quantity, ...fields } = draft
    const record = { ...fields, price: Number(draft.price), category_id: draft.category_id || null, image_path: imagePath }
    const productResult = product
      ? await supabase.from('products').update(record).eq('id', product.id).select('id').single()
      : await supabase.from('products').insert(record).select('id').single()
    if (productResult.error) {
      let saveMessage = productResult.error.message
      if (file && imagePath) {
        const { error: cleanupError } = await supabase.storage.from(storageBucket).remove([imagePath])
        if (cleanupError) saveMessage += ` Image cleanup also failed: ${cleanupError.message}`
      }
      setError(saveMessage); setBusy(false); return
    }

    let warning = ''
    if (file && product?.image_path && imagePath !== product.image_path) {
      const { error: removeError } = await supabase.storage.from(storageBucket).remove([product.image_path])
      if (removeError) warning = `Product saved, but old image cleanup failed: ${removeError.message}`
    }
    const { error: stockError } = await supabase.from('product_inventory').upsert({ product_id: productResult.data.id, quantity: stock_quantity })
    if (stockError) warning += `${warning ? ' ' : ''}Product saved, but stock could not be updated: ${stockError.message}`
    setBusy(false)
    onSaved(warning || undefined)
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}><section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="product-editor-title">
    <div className="modal-heading"><div><span className="eyebrow">THE GLOVIA COLLECTION</span><h2 id="product-editor-title">{product ? 'Edit this piece' : 'Add a new piece'}</h2></div><button className="close-button" onClick={onClose} aria-label="Close" disabled={busy}>×</button></div>
    <form className="stack-form" onSubmit={submit}>
      <label>Piece name<input value={draft.name} onChange={event => setField('name', event.target.value)} required /></label>
      <div className="form-grid"><label>Price (₹)<input type="number" min="0.01" step="0.01" value={draft.price || ''} onChange={event => setField('price', Number(event.target.value))} required /></label><label>Stock quantity<input type="number" min="0" step="1" value={draft.stock_quantity} onChange={event => setField('stock_quantity', Number(event.target.value))} required /></label></div>
      <label>Category<select value={draft.category_id || ''} onChange={event => setField('category_id', event.target.value || null)}><option value="">No category</option>{categories.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
      <label>Description<textarea rows={4} value={draft.description} onChange={event => setField('description', event.target.value)} placeholder="Describe this handmade piece." /></label>
      <label className="upload-field">Product photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const selected = event.target.files?.[0] || null; if (selected && selected.size > 5 * 1024 * 1024) { setError('Choose an image smaller than 5 MB.'); event.target.value = ''; setFile(null); return } if (selected && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { setError('Choose a JPG, PNG, or WebP image.'); event.target.value = ''; setFile(null); return } setError(''); setFile(selected) }} /><small>{file?.name || (product?.image_path ? 'Choose a new photo to replace the current one' : 'JPG, PNG, or WebP · up to 5 MB')}</small></label>
      <label className="availability"><input type="checkbox" checked={draft.is_available} onChange={event => setField('is_available', event.target.checked)} /><span>Show this product in the storefront</span></label>
      {error && <p className="error-message">{error}</p>}
      <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose} disabled={busy}>Cancel</button><button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : product ? 'Save changes' : 'Add to collection'}</button></div>
    </form>
  </section></div>
}

function App() {
  const { error } = useAuth()
  return <>{error && <div className="global-error">{error}</div>}<Routes>
    <Route path="/admin/login" element={<AdminLoginPage />} />
    <Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
    <Route path="/*" element={<PageShell />} />
  </Routes></>
}

export default App
