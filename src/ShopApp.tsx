import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { useAuth } from './lib/auth'
import { useCart } from './lib/cart'
import { supabase, storageBucket } from './lib/supabase'
import type { Category, Product, ProductDraft, Profile } from './types'

type OrderItem = {
  id: string
  product_name: string
  unit_price: number
  quantity: number
}

type StoreOrder = {
  id: string
  user_id: string
  status: string
  payment_status: string
  payment_reference: string | null
  total: number
  shipping_name: string
  phone: string
  shipping_address: string
  created_at: string
  order_items: OrderItem[]
}

const money = (amount: number) => `₹${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const upiId = (import.meta.env.VITE_UPI_ID as string | undefined)?.trim() || ''
const whatsappNumber = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined)?.replace(/\D/g, '') || ''
if (import.meta.env.DEV && !whatsappNumber) {
  console.warn('[Glovia Jewellers] VITE_WHATSAPP_NUMBER is missing; WhatsApp links are hidden until it is configured.')
}
const whatsappHref = (message: string) => whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}` : null
const defaultCategories: Category[] = [
  { id: 'silk-thread-bangles', name: 'Silk Thread Bangles', slug: 'silk-thread-bangles' },
  { id: 'pearl-ornaments', name: 'Pearl Ornaments', slug: 'pearl-ornaments' },
  { id: 'cloth-jewellery', name: 'Cloth Jewellery', slug: 'cloth-jewellery' },
  { id: 'resin-jewellery', name: 'Resin Jewellery', slug: 'resin-jewellery' },
  { id: 'customised-jewellery', name: 'Customised Jewellery', slug: 'customised-jewellery' },
]
const legacyCategorySlugs: Record<string, string> = {
  'pearl-jewellery': 'pearl-ornaments',
  'custom-jewellery': 'customised-jewellery',
}

function normalizeCategorySlug(value: string) {
  const slug = value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return legacyCategorySlugs[slug] || slug
}

function requiredCategoryFor(category: { name: string; slug?: string } | null | undefined) {
  if (!category) return null
  return defaultCategories.find(item =>
    [category.slug, category.name].some(value => value && normalizeCategorySlug(value) === item.slug),
  ) || null
}

function customerCategoryName(category: { name: string; slug?: string } | null | undefined, fallback = 'HANDMADE JEWELLERY') {
  return requiredCategoryFor(category)?.name || fallback
}

function displayProductName(name: string) {
  if (name !== name.toLowerCase()) return name
  return name.replace(/(^|\s)[a-z]/g, value => value.toLocaleUpperCase())
}

function productImage(path: string | null) {
  if (!path || !supabase) return ''
  return supabase.storage.from(storageBucket).getPublicUrl(path).data.publicUrl
}

function paymentLink(order: StoreOrder) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: 'Glovia Jewellers',
    am: Number(order.total).toFixed(2),
    cu: 'INR',
    tn: `Glovia order ${order.id.slice(0, 8)}`,
  })
  return `upi://pay?${params.toString()}`
}

function SetupNotice() {
  return <div className="setup-notice">Connect Supabase in the local <code>.env</code> file to load products, accounts, and orders.</div>
}

function Header() {
  const { session, profile } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) window.alert(error.message)
    else navigate('/')
  }

  return <>
    <header className="reference-header">
      <Link className="reference-brand" to="/">Glovia</Link>
      <nav className={menuOpen ? 'reference-nav is-open' : 'reference-nav'}>
        <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
        <a href="/#collection" onClick={() => setMenuOpen(false)}>Collections</a>
        <a href="/#our-story" onClick={() => setMenuOpen(false)}>Our story</a>
        {session && <Link to="/orders" onClick={() => setMenuOpen(false)}>My orders</Link>}
        {profile?.role === 'admin' && <Link to="/admin" onClick={() => setMenuOpen(false)}>Admin studio</Link>}
        {session && <button className="nav-sign-out" onClick={() => { setMenuOpen(false); void signOut() }}>Sign out</button>}
      </nav>
      <div className="reference-actions">
        <Link className="header-icon" to="/wishlist" aria-label="Wishlist"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.3-8.8 10-8.8 10s-8.8-4.7-8.8-10A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.6Z" /></svg></Link>
        <Link className="header-icon bag-icon" to="/cart" aria-label={`Shopping bag, ${itemCount} items`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg><span>{itemCount}</span></Link>
        <Link className="header-icon account-icon" to={session ? '/orders' : '/login'} aria-label={session ? 'My account and orders' : 'Login'}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.3" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></svg></Link>
        <button className="header-icon menu-toggle" onClick={() => setMenuOpen(value => !value)} aria-label="Toggle navigation" aria-expanded={menuOpen}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
      </div>
    </header>
  </>
}

function ShopLayout() {
  return <><Header /><Routes>
    <Route index element={<HomePage />} />
    <Route path="collections/:slug" element={<CollectionPage />} />
    <Route path="products/:id" element={<ProductDetails />} />
    <Route path="login" element={<AuthPage mode="login" />} />
    <Route path="register" element={<AuthPage mode="register" />} />
    <Route path="wishlist" element={<RequireSession message="Please sign in to use your wishlist."><WishlistPage /></RequireSession>} />
    <Route path="cart" element={<CartPage />} />
    <Route path="checkout" element={<RequireSession message="Please sign in to continue checkout."><CheckoutPage /></RequireSession>} />
    <Route path="orders" element={<RequireSession message="Please sign in to view your orders."><OrdersPage /></RequireSession>} />
    <Route path="*" element={<main className="content-width page-space"><h1>This page is not in the collection.</h1><Link to="/">Return to Glovia Jewellers</Link></main>} />
  </Routes><Footer /></>
}

function Footer() {
  const whatsappUrl = whatsappHref('Hi Glovia Jewellers, I would like to ask about a custom jewellery order.')
  return <footer className="reference-footer">
    <div className="footer-about"><Link className="reference-brand" to="/">Glovia Jewellers</Link><p>Handmade jewellery with thoughtful detail and a personal touch.</p></div>
    <div className="footer-links"><span className="eyebrow">EXPLORE</span><Link to="/collections/all">Collections</Link><a href="/#our-story">Our story</a><a href="/#contact">Get in touch</a></div>
    <div className="footer-links footer-personal"><span className="eyebrow">CONNECT</span><p>Questions or custom ideas? Find Glovia Jewellers online.</p>{whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">WhatsApp Glovia Jewellers →</a>}<a href="https://www.instagram.com/glovia_jewellers/" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://www.youtube.com/@Glovia_jewellers" target="_blank" rel="noopener noreferrer">YouTube</a></div>
    <div className="footer-copyright">© {new Date().getFullYear()} Glovia Jewellers</div>
  </footer>
}

function HomePage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [products, setProducts] = useState<Product[]>([])
  const [wishlistIds, setWishlistIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { add } = useCart()
  const customOrderUrl = whatsappHref('Hi Glovia Jewellers, I would like to start a custom jewellery order.')

  useEffect(() => {
    let active = true
    if (!supabase) { setLoading(false); return }
    supabase.from('products').select('*, categories(name, slug)').eq('is_available', true).order('created_at', { ascending: false }).then(productResult => {
      if (!active) return
      if (productResult.error) setError(productResult.error.message)
      else setProducts((productResult.data || []) as Product[])
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    if (!supabase || !session) { setWishlistIds([]); return }
    supabase.from('wishlist_items').select('product_id').eq('user_id', session.user.id).then(({ data, error: wishlistError }) => {
      if (!active) return
      if (wishlistError) setError(wishlistError.message)
      else setWishlistIds((data || []).map(item => item.product_id))
    })
    return () => { active = false }
  }, [session])

  const heroProduct = products.find(product => product.image_path)

  const toggleWishlist = async (product: Product) => {
    if (!session) { navigate('/login', { state: { from: location, message: 'Please sign in to use your wishlist.' } }); return }
    if (!supabase) return
    const saved = wishlistIds.includes(product.id)
    const result = saved
      ? await supabase.from('wishlist_items').delete().eq('user_id', session.user.id).eq('product_id', product.id)
      : await supabase.from('wishlist_items').insert({ user_id: session.user.id, product_id: product.id })
    if (result.error) setError(result.error.message)
    else setWishlistIds(current => saved ? current.filter(id => id !== product.id) : [...current, product.id])
  }

  return <main className="storefront">
    <section className="reference-hero content-width has-hero-image">
      <div className="reference-hero-copy">
        <span className="eyebrow">HANDMADE IN SMALL BATCHES</span>
        <h1>Little pieces with<br />a <em>lot of heart.</em></h1>
        <p>Thoughtful jewellery for festive days, soft celebrations, and the stories you want to carry with you.</p>
        <div className="reference-hero-actions"><Link className="pill-button coral-button" to="/collections/all">Explore the collection <span>→</span></Link><a className="pill-button story-button" href="#our-story">Our story</a></div>
        <div className="reference-promises"><span>♧ <small>Made by hand</small></span><span>❀ <small>Custom-friendly</small></span></div>
      </div>
      <div className="reference-hero-visual">
        <Link className="reference-hero-image" to={heroProduct ? `/products/${heroProduct.id}` : '/collections/all'} aria-label={heroProduct ? `View ${displayProductName(heroProduct.name)}` : 'Explore handmade jewellery'}><img src={heroProduct?.image_path ? productImage(heroProduct.image_path) : '/images/glovia-handmade-model.jpg'} alt={heroProduct ? displayProductName(heroProduct.name) : 'Woman wearing statement handmade jewellery'} /></Link>
        <div className="hero-caption"><span>For your next lovely<br />thing</span><p>Personal details and thoughtful handmade design for the moments that matter.</p></div>
      </div>
    </section>
    {!supabase && <SetupNotice />}
    <section className="mood-section" id="collection">
      <div className="content-width">
        <div className="mood-heading"><span className="eyebrow">SHOP BY MOOD</span><Link to="/collections/all">View all <span>→</span></Link></div>
        <div className="category-chips" aria-label="Filter products by category">
        <Link to="/collections/all">All pieces</Link>
        {defaultCategories.map(category => {
          const hasProducts = products.some(product => requiredCategoryFor(product.categories)?.slug === category.slug)
          return <Link key={category.id} to={`/collections/${category.slug}`} aria-label={!loading && !error && supabase && !hasProducts ? `${category.name}, coming soon` : category.name}>
            {category.name}{!loading && !error && supabase && !hasProducts && <small className="category-chip-status">Coming soon</small>}
          </Link>
        })}
        </div>
      </div>
    </section>
    <section className="pieces-section content-width">
      <div className="pieces-heading"><span className="eyebrow">A LITTLE CURATION</span><h2>Pieces to keep close</h2></div>
      {error && <div className="catalog-alert"><strong>Our collection is taking a moment to load.</strong><details><summary>Connection details</summary><span>{error}</span></details></div>}
      {loading ? <p className="soft-copy">Gathering your favourites…</p> : products.length
        ? <div className="jewel-grid">{products.map((product, index) => <JewelCard key={product.id} product={product} index={index} isWishlisted={wishlistIds.includes(product.id)} onWishlist={() => void toggleWishlist(product)} onAdd={() => add(product)} />)}</div>
        : <div className="reference-empty"><p>The collection is taking a quiet moment.<br />Browse all pieces or check back soon.</p><Link to="/collections/all">Browse all pieces →</Link></div>}
      {!loading && products.length > 0 && <Link className="pill-button light-button all-pieces-link" to="/collections/all">View all pieces <span>→</span></Link>}
    </section>
    <section className="story-section content-width" id="our-story">
      <div className="story-intro"><span className="eyebrow">OUR STORY</span><h2>Glovia Jewellers</h2><p>Handmade jewellery, shaped with care and thoughtful detail for everyday expression and special moments.</p></div>
      <article className="story-card story-card-slow"><span>✧</span><h3>Thoughtfully made</h3><p>Careful attention to texture, colour, and finishing details.</p></article>
      <article className="story-card story-card-personal"><span>❀</span><h3>Made personal</h3><p>Jewellery that lets you express your colours, mood, and moment.</p></article>
      <article className="story-card story-card-gift"><span>♧</span><h3>Made to celebrate</h3><p>Pieces for everyday expression, thoughtful gifting, and special occasions.</p></article>
    </section>
    <section className="custom-order content-width">
      <span className="eyebrow">A LITTLE SOMETHING JUST FOR YOU</span>
      <h2>Have something special in mind?</h2>
      <p>Tell us your colours, occasion, and budget for a personalised jewellery idea.</p>
      {customOrderUrl && <a href={customOrderUrl} target="_blank" rel="noopener noreferrer">Start a custom order <span>→</span></a>}
    </section>
    <section className="contact-section content-width" id="contact">
      <span className="eyebrow">GET IN TOUCH</span>
      <h2>Connect with Glovia Jewellers</h2>
      <p>Use the contact links below to reach or follow Glovia Jewellers.</p>
      <div className="contact-links">{customOrderUrl && <a href={customOrderUrl} target="_blank" rel="noopener noreferrer">WhatsApp</a>}<a href="https://www.instagram.com/glovia_jewellers/" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://www.youtube.com/@Glovia_jewellers" target="_blank" rel="noopener noreferrer">YouTube</a></div>
    </section>
  </main>
}

function CollectionPage() {
  const { slug = 'all' } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { add } = useCart()
  const [category, setCategory] = useState<Category | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [wishlistIds, setWishlistIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setCategory(null)
    setProducts([])
    const load = async () => {
      if (!supabase) { setLoading(false); return }
      const requestedCategory = slug === 'all'
        ? null
        : defaultCategories.find(item => normalizeCategorySlug(slug) === item.slug) || null
      if (slug !== 'all' && !requestedCategory) {
        if (active) { setError('This collection is not available.'); setLoading(false) }
        return
      }
      const categoryResult = await supabase.from('categories').select('*').order('name')
      if (categoryResult.error) {
        if (active) { setError(categoryResult.error.message); setLoading(false) }
        return
      }
      const availableCategories = (categoryResult.data || []) as Category[]
      const matchedCategories = requestedCategory
        ? availableCategories.filter(item => requiredCategoryFor(item)?.slug === requestedCategory.slug)
        : []
      if (requestedCategory && !matchedCategories.length) {
        if (active) {
          setCategory(requestedCategory)
          setProducts([])
          setLoading(false)
        }
        return
      }

      let request = supabase.from('products').select('*, categories(name, slug)').eq('is_available', true).order('created_at', { ascending: false })
      if (matchedCategories.length) request = request.in('category_id', matchedCategories.map(item => item.id))
      const productResult = await request
      if (!active) return
      if (productResult.error) setError(productResult.error.message)
      else setProducts((productResult.data || []) as Product[])
      setCategory(requestedCategory)
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [slug])

  useEffect(() => {
    let active = true
    if (!supabase || !session) { setWishlistIds([]); return }
    supabase.from('wishlist_items').select('product_id').eq('user_id', session.user.id).then(({ data, error: wishlistError }) => {
      if (!active) return
      if (wishlistError) setError(wishlistError.message)
      else setWishlistIds((data || []).map(item => item.product_id))
    })
    return () => { active = false }
  }, [session])

  const toggleWishlist = async (product: Product) => {
    if (!session) { navigate('/login', { state: { from: location, message: 'Please sign in to use your wishlist.' } }); return }
    if (!supabase) return
    const saved = wishlistIds.includes(product.id)
    const result = saved
      ? await supabase.from('wishlist_items').delete().eq('user_id', session.user.id).eq('product_id', product.id)
      : await supabase.from('wishlist_items').insert({ user_id: session.user.id, product_id: product.id })
    if (result.error) setError(result.error.message)
    else setWishlistIds(current => saved ? current.filter(id => id !== product.id) : [...current, product.id])
  }

  const displayCategory = category || (!loading ? defaultCategories.find(item => normalizeCategorySlug(slug) === item.slug) || null : null)
  const isCustomisedCollection = normalizeCategorySlug(slug) === 'customised-jewellery'
  return <main className="content-width page-space collection-page">
    <Link className="back-to-shop" to="/">← Back to Glovia Jewellers</Link>
    <div className="page-heading"><span className="eyebrow">{loading ? 'GLOVIA JEWELLERS' : displayCategory ? 'GLOVIA JEWELLERS COLLECTION' : 'SHOP ALL JEWELLERY'}</span><h1>{loading && slug !== 'all' ? 'Loading collection…' : displayCategory?.name || (slug === 'all' ? 'All pieces' : 'Collection')}</h1><p>{displayCategory && !loading ? `Explore our ${displayCategory.name.toLowerCase()} pieces, selected with care.` : slug === 'all' ? 'Every little treasure, together in one place.' : ''}</p></div>
    {!loading && <div className="collection-page-nav"><Link to="/collections/all">All pieces</Link>{defaultCategories.map(item => <Link key={item.id} to={`/collections/${item.slug}`}>{item.name}</Link>)}</div>}
    {error && <div className="catalog-alert"><strong>{error.includes('permission denied') ? 'The collection is not connected yet.' : error}</strong>{error.includes('permission denied') && <details><summary>Connection details</summary><span>{error}</span></details>}</div>}
    {loading ? <p className="soft-copy">Finding your pieces…</p> : products.length
      ? <div className="jewel-grid">{products.map((product, index) => <JewelCard key={product.id} product={product} index={index} isWishlisted={wishlistIds.includes(product.id)} onWishlist={() => void toggleWishlist(product)} onAdd={() => add(product)} />)}</div>
      : !error && <div className="collection-empty"><span>✧</span><h3>{isCustomisedCollection ? 'Want a customised piece?' : 'New pieces are coming soon.'}</h3><p>{isCustomisedCollection ? 'Share your idea with us in Instagram chat, and we’ll help create something just for you.' : 'We’re preparing this collection. Please check back soon.'}</p>{isCustomisedCollection && <div className="contact-links"><a href="https://ig.me/m/glovia_jewellers" target="_blank" rel="noopener noreferrer">Chat with us on Instagram →</a></div>}</div>}
  </main>
}

function JewelCard({ product, index, isWishlisted, onWishlist, onAdd }: { product: Product; index: number; isWishlisted: boolean; onWishlist: () => void; onAdd: () => void }) {
  const src = productImage(product.image_path)
  return <article className="jewel-card">
    <div className={`jewel-photo photo-tone-${index % 4}`}>
      {src ? <img src={src} alt={displayProductName(product.name)} /> : <div className="jewel-placeholder">✧</div>}
      <button className={isWishlisted ? 'heart-button saved' : 'heart-button'} onClick={onWishlist} aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}>{isWishlisted ? '♥' : '♡'}</button>
      <Link className="quick-view" to={`/products/${product.id}`}>View details ↗</Link>
    </div>
    <div className="jewel-meta"><span>{customerCategoryName(product.categories)}</span><Link to={`/products/${product.id}`}><h3>{displayProductName(product.name)}</h3></Link><div><strong>{money(Number(product.price))}</strong><button onClick={onAdd}>Add to bag +</button></div></div>
  </article>
}

function useWishlistForProduct(productId: string | undefined) {
  const { session } = useAuth()
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!supabase || !session || !productId) { setSaved(false); return }
    supabase.from('wishlist_items').select('id').eq('user_id', session.user.id).eq('product_id', productId).maybeSingle()
      .then(({ data, error: queryError }) => {
        if (queryError) setError(queryError.message)
        else setSaved(Boolean(data))
      })
  }, [productId, session])
  const toggle = async () => {
    if (!supabase || !session || !productId) return false
    const result = saved
      ? await supabase.from('wishlist_items').delete().eq('user_id', session.user.id).eq('product_id', productId)
      : await supabase.from('wishlist_items').insert({ user_id: session.user.id, product_id: productId })
    if (result.error) { setError(result.error.message); return false }
    setSaved(!saved)
    return true
  }
  return { saved, error, toggle }
}

function ProductDetails() {
  const { id } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { add } = useCart()
  const { saved, error: wishError, toggle } = useWishlistForProduct(id)
  const [product, setProduct] = useState<Product | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase || !id) { setLoading(false); return }
    supabase.from('products').select('*, categories(name)').eq('id', id).maybeSingle().then(({ data, error: queryError }) => {
      if (queryError) setError(queryError.message)
      setProduct(data as Product | null)
      setLoading(false)
    })
  }, [id])

  if (loading) return <main className="content-width page-space"><p className="soft-copy">Loading this treasure…</p></main>
  if (error) return <main className="content-width page-space"><p className="inline-error">{error}</p></main>
  if (!product) return <main className="content-width page-space"><h1>We couldn't find that piece.</h1><Link to="/">Back to collection</Link></main>

  const save = async () => {
    if (!session) { navigate('/login', { state: { from: location, message: 'Please sign in to use your wishlist.' } }); return }
    await toggle()
  }
  const productWhatsAppUrl = whatsappHref(`Hi Glovia Jewellers, I am interested in ${product.name}.`)
  return <main className="product-detail content-width">
    <Link className="back-to-shop" to="/">← Back to collection</Link>
    <div className="detail-columns">
      <div className="detail-image">{product.image_path ? <img src={productImage(product.image_path)} alt={displayProductName(product.name)} /> : <div className="jewel-placeholder">✧</div>}</div>
      <div className="detail-description"><span className="eyebrow">{customerCategoryName(product.categories, 'GLOVIA ORIGINAL')}</span><h1>{displayProductName(product.name)}</h1><strong className="detail-amount">{money(Number(product.price))}</strong><p>{product.description || 'A handmade piece to bring a little glow to your day.'}</p>{wishError && <p className="inline-error">{wishError}</p>}<div className="detail-actions"><button className="pill-button dark-button" onClick={() => add(product)}>Add to bag <span>＋</span></button><button className="pill-button light-button" onClick={() => void save()}>{saved ? '♥ Saved to wishlist' : '♡ Add to wishlist'}</button>{productWhatsAppUrl && <a className="pill-button light-button" href={productWhatsAppUrl} target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a>}</div><p className="made-note">✦ Handmade with care · UPI payment at checkout</p></div>
    </div>
  </main>
}

function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const location = useLocation()
  const signInMessage = (location.state as { message?: string } | null)?.message
  return <main className="login-layout"><div className="login-art"><span>GLOVIA JEWELLERS</span><strong>Wear the<br />feeling.</strong><i>✧</i></div><div className="login-card"><span className="eyebrow">YOUR GLOVIA ACCOUNT</span><h1>{mode === 'login' ? 'Welcome back' : 'Join the glow'}</h1><p>{mode === 'login' ? 'Sign in to see your wishlist and orders.' : 'Create an account to save favourites and place orders.'}</p>{signInMessage && <p className="signin-notice">{signInMessage}</p>}<AuthForm mode={mode} /><Link className="auth-switch" to={mode === 'login' ? '/register' : '/login'} state={location.state}>{mode === 'login' ? 'New to Glovia? Create an account' : 'Already have an account? Sign in'}</Link></div></main>
}

function authErrorMessage(message: string) {
  return /email rate limit|rate limit exceeded|too many requests/i.test(message)
    ? 'Too many attempts. Please wait a few minutes and try again.'
    : message
}

function AuthForm({ mode, adminOnly = false }: { mode: 'login' | 'register'; adminOnly?: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured in .env.'); return }
    setBusy(true); setError(''); setMessage('')
    if (mode === 'register') {
      const { data, error: signupError } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } })
      if (signupError) setError(authErrorMessage(signupError.message))
      else if (!data.session) setMessage('Account created. You can now sign in.')
      else {
        setMessage('Your Glovia Jewellers account is ready.')
        const returnTo = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
        if (!adminOnly) navigate(returnTo ? `${returnTo.pathname || '/'}${returnTo.search || ''}${returnTo.hash || ''}` : '/')
      }
    } else {
      const { error: signinError } = await supabase.auth.signInWithPassword({ email, password })
      if (signinError) setError(authErrorMessage(signinError.message))
      else {
        const returnTo = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from
        navigate(adminOnly ? '/admin' : returnTo ? `${returnTo.pathname || '/'}${returnTo.search || ''}${returnTo.hash || ''}` : '/')
      }
    }
    setBusy(false)
  }

  return <form className="form-stack" onSubmit={submit}>
    {mode === 'register' && <label>Your name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required /></label>}
    <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required /></label>
    <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
    {error && <p className="inline-error">{error}</p>}{message && <p className="success-message">{message}</p>}
    <button className="pill-button dark-button form-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? (adminOnly ? 'Admin sign in' : 'Sign in') : 'Create account'} <span>→</span></button>
  </form>
}

function RequireSession({ children, message }: { children: ReactNode; message: string }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (!supabase) return <main className="content-width page-space"><SetupNotice /></main>
  if (loading) return <main className="content-width page-space"><p className="soft-copy">Checking your account…</p></main>
  if (!session) return <Navigate to="/login" replace state={{ from: location, message }} />
  return <>{children}</>
}

function WishlistPage() {
  const { session } = useAuth()
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState('')
  const { add } = useCart()

  const load = useCallback(async () => {
    if (!supabase || !session) return
    const { data, error: listError } = await supabase.from('wishlist_items').select('product_id').eq('user_id', session.user.id)
    if (listError) { setError(listError.message); return }
    const ids = (data || []).map(item => item.product_id)
    if (!ids.length) { setProducts([]); return }
    const { data: items, error: productsError } = await supabase.from('products').select('*, categories(name)').in('id', ids)
    if (productsError) setError(productsError.message)
    else setProducts((items || []) as Product[])
  }, [session])

  useEffect(() => { void load() }, [load])

  const remove = async (product: Product) => {
    if (!supabase || !session) return
    const { error: deleteError } = await supabase.from('wishlist_items').delete().eq('user_id', session.user.id).eq('product_id', product.id)
    if (deleteError) setError(deleteError.message)
    else void load()
  }

  return <main className="content-width page-space"><div className="page-heading"><span className="eyebrow">SAVED WITH LOVE</span><h1>Your wishlist</h1><p>Pieces you’ve had your eye on.</p></div>{error && <p className="inline-error">{error}</p>}{products.length ? <div className="jewel-grid">{products.map((product, index) => <div key={product.id}><JewelCard product={product} index={index} isWishlisted onWishlist={() => void remove(product)} onAdd={() => add(product)} /></div>)}</div> : <div className="collection-empty"><span>♡</span><h3>Your wishlist is waiting for a little sparkle.</h3><Link className="pill-button dark-button" to="/">Browse jewellery</Link></div>}</main>
}

function CartPage() {
  const { items, total, setQuantity, remove } = useCart()
  return <main className="content-width page-space"><div className="page-heading"><span className="eyebrow">YOUR LITTLE FINDS</span><h1>Shopping bag</h1></div>{items.length ? <div className="cart-layout"><div className="cart-list">{items.map(item => <article className="cart-item" key={item.product.id}><div className="cart-thumb">{item.product.image_path ? <img src={productImage(item.product.image_path)} alt="" /> : '✧'}</div><div className="cart-item-info"><Link to={`/products/${item.product.id}`}><strong>{displayProductName(item.product.name)}</strong></Link><span>{money(Number(item.product.price))}</span><div className="quantity-control"><button onClick={() => setQuantity(item.product.id, item.quantity - 1)} aria-label="Decrease quantity">−</button><span>{item.quantity}</span><button onClick={() => setQuantity(item.product.id, item.quantity + 1)} aria-label="Increase quantity">＋</button><button className="remove-line" onClick={() => remove(item.product.id)}>Remove</button></div></div><strong className="line-total">{money(Number(item.product.price) * item.quantity)}</strong></article>)}</div><aside className="cart-summary"><span>ORDER SUMMARY</span><div><span>Subtotal</span><strong>{money(total)}</strong></div><p>Shipping details are collected at checkout.</p><Link className="pill-button dark-button" to="/checkout">Continue to checkout <span>→</span></Link></aside></div> : <div className="collection-empty"><span>♡</span><h3>Your bag is taking a little break.</h3><Link className="pill-button dark-button" to="/">Explore the collection</Link></div>}</main>
}

function CheckoutPage() {
  const { items, total, clear } = useCart()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured.'); return }
    if (!items.length) { setError('Your bag is empty. Add a piece before checkout.'); return }
    setBusy(true); setError('')
    const { data, error: orderError } = await supabase.rpc('create_store_order', {
      p_items: items.map(item => ({ product_id: item.product.id, quantity: item.quantity })),
      p_shipping_name: name,
      p_phone: phone,
      p_shipping_address: address,
    })
    if (orderError) { setError(orderError.message); setBusy(false); return }
    clear()
    setBusy(false)
    navigate('/orders', { state: { newOrderId: data } })
  }

  if (!items.length) return <main className="content-width page-space"><div className="collection-empty"><h3>Your bag is empty.</h3><Link to="/">Continue shopping</Link></div></main>
  return <main className="content-width page-space"><div className="page-heading"><span className="eyebrow">ALMOST YOURS</span><h1>Delivery details</h1><p>We’ll reserve your pieces while you complete UPI payment.</p></div><div className="checkout-layout"><form className="form-stack checkout-form" onSubmit={submit}><label>Full name<input value={name} onChange={event => setName(event.target.value)} autoComplete="name" required minLength={2} /></label><label>Phone number<input type="tel" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" required minLength={6} /></label><label>Full delivery address<textarea value={address} onChange={event => setAddress(event.target.value)} rows={4} required minLength={8} /></label>{error && <p className="inline-error">{error}</p>}<button className="pill-button dark-button" disabled={busy}>{busy ? 'Placing order…' : 'Place order'} <span>→</span></button></form><aside className="cart-summary"><span>ORDER SUMMARY</span>{items.map(item => <div key={item.product.id}><span>{displayProductName(item.product.name)} × {item.quantity}</span><strong>{money(Number(item.product.price) * item.quantity)}</strong></div>)}<div className="summary-total"><span>Total</span><strong>{money(total)}</strong></div><p>Pay securely using your UPI app after placing your order.</p></aside></div></main>
}

function OrdersPage() {
  const { session } = useAuth()
  const location = useLocation()
  const [orders, setOrders] = useState<StoreOrder[]>([])
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [references, setReferences] = useState<Record<string, string>>({})
  const newOrderId = (location.state as { newOrderId?: string } | null)?.newOrderId

  const load = useCallback(async () => {
    if (!supabase || !session) return
    const { data, error: loadError } = await supabase.from('orders').select('*, order_items(*)').eq('user_id', session.user.id).order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setOrders((data || []) as StoreOrder[])
  }, [session])

  useEffect(() => { void load() }, [load])

  const submitReference = async (order: StoreOrder) => {
    if (!supabase) return
    setBusyId(order.id); setError('')
    const { error: updateError } = await supabase.rpc('submit_upi_reference', { p_order_id: order.id, p_reference: references[order.id] || '' })
    if (updateError) setError(updateError.message)
    else {
      setReferences(current => ({ ...current, [order.id]: '' }))
      await load()
    }
    setBusyId('')
  }

  return <main className="content-width page-space"><div className="page-heading"><span className="eyebrow">YOUR GLOVIA JOURNEY</span><h1>My orders</h1><p>Order updates and payment details live here.</p></div>{error && <p className="inline-error">{error}</p>}{orders.length ? <div className="orders-list">{orders.map(order => <article className={`order-card ${newOrderId === order.id ? 'new-order' : ''}`} key={order.id}><div className="order-top"><div><span className="eyebrow">ORDER {order.id.slice(0, 8).toUpperCase()}</span><h2>{new Date(order.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</h2></div><div className="order-status"><span>{order.status.replace(/_/g, ' ')}</span><small>Payment: {order.payment_status}</small></div></div><div className="order-items">{order.order_items?.map(item => <div key={item.id}><span>{displayProductName(item.product_name)} × {item.quantity}</span><strong>{money(Number(item.unit_price) * item.quantity)}</strong></div>)}</div><div className="order-total"><span>Total</span><strong>{money(Number(order.total))}</strong></div>{order.status === 'pending_payment' && order.payment_status === 'pending' && <div className="upi-payment"><div><h3>Pay by UPI</h3><p>Scan the QR code or open your UPI app. Then share the transaction reference below. We’ll confirm it after checking the payment.</p>{upiId ? <><div className="qr-box"><QRCodeSVG value={paymentLink(order)} size={172} level="M" includeMargin /></div><a className="pill-button dark-button upi-open" href={paymentLink(order)}>Open UPI app ↗</a><small>Pay to {upiId}</small></> : <p className="inline-error">Add your UPI ID as <code>VITE_UPI_ID</code> in .env and restart the app to enable payment.</p>}</div><form className="reference-form" onSubmit={event => { event.preventDefault(); void submitReference(order) }}><label>UPI transaction reference / UTR<input value={references[order.id] || ''} onChange={event => setReferences(current => ({ ...current, [order.id]: event.target.value }))} placeholder="Enter UTR after paying" minLength={6} required /></label><button className="pill-button light-button" disabled={busyId === order.id}>{busyId === order.id ? 'Sending…' : 'I’ve paid — send reference'}</button>{order.payment_reference && <small>Reference sent: {order.payment_reference} · Awaiting admin verification</small>}</form></div>}{order.payment_status === 'paid' && <p className="success-message">Payment verified. Thank you for shopping with Glovia Jewellers!</p>}</article>)}</div> : <div className="collection-empty"><span>✧</span><h3>No orders just yet.</h3><Link className="pill-button dark-button" to="/">Find your first treasure</Link></div>}</main>
}

function AdminLoginPage() {
  return <main className="login-layout"><div className="login-art"><span>GLOVIA JEWELLERS STUDIO</span><strong>Your shop,<br />beautifully managed.</strong><i>✧</i></div><div className="login-card"><span className="eyebrow">PRIVATE ADMIN ACCESS</span><h1>Welcome, owner</h1><p>Sign in with your admin account to manage the shop.</p><AuthForm mode="login" adminOnly /></div></main>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()
  if (!supabase) return <main className="content-width page-space"><SetupNotice /></main>
  if (loading || (session && !profile)) return <main className="content-width page-space"><p className="soft-copy">Checking your admin access…</p></main>
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location }} />
  if (profile?.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

function AdminPage() {
  const { profile } = useAuth()
  const [tab, setTab] = useState<'products' | 'orders' | 'categories' | 'customers'>('products')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [customers, setCustomers] = useState<Profile[]>([])
  const [orders, setOrders] = useState<StoreOrder[]>([])
  const [stock, setStock] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [categoryName, setCategoryName] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return
    setLoading(true); setError('')
    const [productResult, categoryResult, customerResult, inventoryResult, orderResult] = await Promise.all([
      supabase.from('products').select('*, categories(name)').order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('product_inventory').select('product_id, quantity'),
      supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }),
    ])
    const errors = [productResult.error, categoryResult.error, customerResult.error, inventoryResult.error, orderResult.error].filter(Boolean)
    if (errors.length) setError(errors.map(item => item?.message).join(' · '))
    setProducts((productResult.data || []) as Product[])
    setCategories((categoryResult.data || []) as Category[])
    setCustomers((customerResult.data || []) as Profile[])
    setStock(Object.fromEntries((inventoryResult.data || []).map(item => [item.product_id, item.quantity])))
    setOrders((orderResult.data || []) as StoreOrder[])
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  const totalStock = products.reduce((sum, product) => sum + (stock[product.id] || 0), 0)
  const updateOrder = async (order: StoreOrder, changes: { payment_status?: string; status?: string }) => {
    if (!supabase) return
    const { error: updateError } = await supabase.from('orders').update(changes).eq('id', order.id)
    if (updateError) setError(updateError.message)
    else { setNotice(`Order ${order.id.slice(0, 8)} updated.`); void load() }
  }
  const deleteProduct = async (product: Product) => {
    if (!supabase || !window.confirm(`Remove "${product.name}" from the shop?`)) return
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id)
    if (deleteError) { setError(deleteError.message); return }
    if (product.image_path) {
      const { error: imageError } = await supabase.storage.from(storageBucket).remove([product.image_path])
      if (imageError) setNotice(`Product deleted. Image cleanup failed: ${imageError.message}`)
    }
    void load()
  }
  const addCategory = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    const name = categoryName.trim()
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const { error: insertError } = await supabase.from('categories').insert({ name, slug })
    if (insertError) setError(insertError.message)
    else { setCategoryName(''); setNotice('Collection category added.'); void load() }
  }
  const deleteCategory = async (category: Category) => {
    if (!supabase || !window.confirm(`Remove ${category.name}? Products will remain but be uncategorised.`)) return
    const { error: deleteError } = await supabase.from('categories').delete().eq('id', category.id)
    if (deleteError) setError(deleteError.message)
    else { setNotice('Category removed.'); void load() }
  }
  const signOut = async () => {
    if (!supabase) return
    const { error: signoutError } = await supabase.auth.signOut()
    if (signoutError) setError(signoutError.message)
  }

  return <main className="admin-shell">
    <aside className="admin-rail"><Link className="shop-brand" to="/">glovia<span>✦</span><small>STUDIO</small></Link><span className="rail-caption">SHOP MANAGEMENT</span><button className={tab === 'products' ? 'current' : ''} onClick={() => setTab('products')}>◇ Products</button><button className={tab === 'orders' ? 'current' : ''} onClick={() => setTab('orders')}>▤ Orders <b>{orders.filter(order => order.payment_status === 'pending').length}</b></button><button className={tab === 'categories' ? 'current' : ''} onClick={() => setTab('categories')}>✧ Collections</button><button className={tab === 'customers' ? 'current' : ''} onClick={() => setTab('customers')}>♡ Customers</button><div className="rail-bottom"><span>{profile?.full_name || profile?.email}</span><button onClick={() => void signOut()}>Sign out</button><Link to="/">← Back to shop</Link></div></aside>
    <section className="admin-workspace">
      <div className="admin-title-row"><div><span className="eyebrow">GLOVIA JEWELLERS · ADMIN</span><h1>{tab === 'products' ? 'Your products' : tab === 'orders' ? 'Orders & payments' : tab === 'categories' ? 'Collections' : 'Customer accounts'}</h1></div>{tab === 'products' && <button className="pill-button dark-button" onClick={() => { setEditing(null); setShowEditor(true) }}>＋ Add product</button>}</div>
      {error && <p className="admin-error">{error}<button onClick={() => setError('')}>×</button></p>}
      {notice && <p className="admin-notice">{notice}<button onClick={() => setNotice('')}>×</button></p>}
      <div className="admin-stats"><div><span>Products</span><strong>{products.length}</strong></div><div><span>Units in stock</span><strong>{totalStock}</strong></div><div><span>Orders</span><strong>{orders.length}</strong></div><div><span>Customers</span><strong>{customers.filter(customer => customer.role === 'customer').length}</strong></div></div>
      {tab === 'products' && <section className="admin-card"><div className="admin-card-heading"><div><h2>Shop inventory</h2><p>Product changes save straight to Supabase.</p></div></div>{loading ? <p className="soft-copy">Loading inventory…</p> : products.length ? <div className="admin-product-list"><div className="admin-table-head"><span>PRODUCT</span><span>COLLECTION</span><span>PRICE</span><span>STOCK</span><span>STATUS</span><span>ACTIONS</span></div>{products.map(product => <div className="admin-product-row" key={product.id}><div className="admin-product-name">{product.image_path ? <img src={productImage(product.image_path)} alt="" /> : <div className="tiny-jewel">✧</div>}<strong>{displayProductName(product.name)}</strong></div><span>{product.categories?.name || 'Uncategorised'}</span><span>{money(Number(product.price))}</span><strong>{stock[product.id] ?? '—'}</strong><span className={product.is_available ? 'state-live' : 'state-hidden'}>{product.is_available ? 'Live' : 'Hidden'}</span><div className="admin-actions"><button onClick={() => { setEditing(product); setShowEditor(true) }}>Edit</button><button className="danger-text" onClick={() => void deleteProduct(product)}>Remove</button></div></div>)}</div> : <div className="admin-empty"><p>No products added yet.</p><button className="pill-button dark-button" onClick={() => setShowEditor(true)}>Add your first product</button></div>}</section>}
      {tab === 'orders' && <section className="admin-card"><div className="admin-card-heading"><div><h2>Order management</h2><p>Check UPI references against your bank or UPI app before marking paid.</p></div></div>{loading ? <p className="soft-copy">Loading orders…</p> : orders.length ? <div className="admin-orders">{orders.map(order => <article className="admin-order" key={order.id}><div className="admin-order-top"><div><strong>#{order.id.slice(0, 8).toUpperCase()}</strong><small>{new Date(order.created_at).toLocaleString('en-IN')}</small><small>{order.shipping_name} · {order.phone}</small><small>{order.shipping_address}</small></div><div className="order-money"><strong>{money(Number(order.total))}</strong><span>{order.payment_status} · {order.status.replace(/_/g, ' ')}</span></div></div><div className="admin-order-items">{order.order_items?.map(item => <span key={item.id}>{item.product_name} × {item.quantity}</span>)}</div><p className="reference-display">UPI reference: <strong>{order.payment_reference || 'Not submitted yet'}</strong></p><div className="admin-order-controls">{order.payment_status !== 'paid' && <button className="pill-button dark-button" onClick={() => void updateOrder(order, { payment_status: 'paid', status: 'confirmed' })}>Verify & mark paid</button>}<label>Order status<select value={order.status} onChange={event => void updateOrder(order, { status: event.target.value })}><option value="pending_payment">Pending payment</option><option value="confirmed">Confirmed</option><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled / release stock</option></select></label></div></article>)}</div> : <div className="admin-empty"><p>No orders to manage yet.</p></div>}</section>}
      {tab === 'categories' && <section className="admin-card"><div className="admin-card-heading"><div><h2>Jewellery collections</h2><p>Silk Thread Bangles, Pearl Ornaments, Cloth, Resin, and Customised Jewellery.</p></div></div><form className="category-create" onSubmit={addCategory}><input value={categoryName} onChange={event => setCategoryName(event.target.value)} placeholder="New collection name" required /><button className="pill-button dark-button">Add collection</button></form>{categories.map(category => <div className="admin-category-row" key={category.id}><strong>{category.name}</strong><button className="danger-text" onClick={() => void deleteCategory(category)}>Remove</button></div>)}</section>}
      {tab === 'customers' && <section className="admin-card"><div className="admin-card-heading"><div><h2>Customer accounts</h2><p>Login accounts are securely maintained by Supabase Auth.</p></div></div>{loading ? <p className="soft-copy">Loading accounts…</p> : customers.map(customer => <div className="admin-customer" key={customer.id}><div className="customer-initial">{(customer.full_name || 'G').slice(0, 1).toUpperCase()}</div><div><strong>{customer.full_name || 'Glovia customer'}</strong><small>{customer.email}</small></div><span>{customer.role}</span></div>)}</section>}
    </section>
    {showEditor && <ProductEditor product={editing} stockQuantity={editing ? stock[editing.id] ?? 0 : 0} categories={categories} onClose={() => setShowEditor(false)} onSaved={warning => { setShowEditor(false); setNotice(warning || (editing ? 'Product changes saved.' : 'Product added to the shop.')); void load() }} />}
  </main>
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
  const setField = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft(current => ({ ...current, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setError('Supabase is not configured.'); return }
    if (!Number.isInteger(draft.stock_quantity) || draft.stock_quantity < 0) { setError('Stock must be a whole number at least zero.'); return }
    if (!(draft.price > 0)) { setError('Price must be greater than zero.'); return }
    setBusy(true); setError('')
    let imagePath = product?.image_path || null
    if (file) {
      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${crypto.randomUUID()}.${extension}`
      const { error: uploadError } = await supabase.storage.from(storageBucket).upload(path, file, { upsert: false, contentType: file.type })
      if (uploadError) { setError(uploadError.message); setBusy(false); return }
      imagePath = path
    }
    const { stock_quantity, ...fields } = draft
    const record = { ...fields, price: Number(draft.price), category_id: draft.category_id || null, image_path: imagePath }
    const result = product
      ? await supabase.from('products').update(record).eq('id', product.id).select('id').single()
      : await supabase.from('products').insert(record).select('id').single()
    if (result.error) {
      let saveMessage = result.error.message
      if (file && imagePath) {
        const { error: cleanupError } = await supabase.storage.from(storageBucket).remove([imagePath])
        if (cleanupError) saveMessage += ` Uploaded image cleanup failed: ${cleanupError.message}`
      }
      setError(saveMessage); setBusy(false); return
    }
    let warning = ''
    if (file && product?.image_path && imagePath !== product.image_path) {
      const { error: oldImageError } = await supabase.storage.from(storageBucket).remove([product.image_path])
      if (oldImageError) warning = `Product saved, but old image cleanup failed: ${oldImageError.message}`
    }
    const { error: stockError } = await supabase.from('product_inventory').upsert({ product_id: result.data.id, quantity: stock_quantity })
    if (stockError) warning += `${warning ? ' ' : ''}Product saved, but stock save failed: ${stockError.message}`
    setBusy(false)
    onSaved(warning || undefined)
  }

  return <div className="modal-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}><section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><div className="modal-head"><div><span className="eyebrow">GLOVIA JEWELLERS COLLECTION</span><h2 id="product-modal-title">{product ? 'Edit piece' : 'Add a piece'}</h2></div><button className="modal-close" onClick={onClose} disabled={busy} aria-label="Close">×</button></div><form className="form-stack" onSubmit={submit}><label>Jewellery name<input value={draft.name} onChange={event => setField('name', event.target.value)} required /></label><div className="form-two"><label>Price (₹)<input type="number" min="0.01" step="0.01" value={draft.price || ''} onChange={event => setField('price', Number(event.target.value))} required /></label><label>Stock quantity<input type="number" min="0" step="1" value={draft.stock_quantity} onChange={event => setField('stock_quantity', Number(event.target.value))} required /></label></div><label>Collection<select value={draft.category_id || ''} onChange={event => setField('category_id', event.target.value || null)}><option value="">Uncategorised</option>{categories.map(category => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label><label>Description<textarea rows={4} value={draft.description} onChange={event => setField('description', event.target.value)} placeholder="Tell customers what makes this piece special." /></label><label className="photo-upload">Product photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const selected = event.target.files?.[0] || null; if (selected && selected.size > 5 * 1024 * 1024) { setError('Choose an image smaller than 5 MB.'); event.target.value = ''; setFile(null); return } if (selected && !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { setError('Choose a JPG, PNG, or WebP image.'); event.target.value = ''; setFile(null); return } setError(''); setFile(selected) }} /><small>{file?.name || (product?.image_path ? 'Choose a new photo to replace current photo' : 'JPG, PNG, WebP · maximum 5 MB')}</small></label><label className="checkbox-line"><input type="checkbox" checked={draft.is_available} onChange={event => setField('is_available', event.target.checked)} /> Visible in the shop</label>{error && <p className="inline-error">{error}</p>}<div className="modal-actions"><button className="pill-button light-button" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="pill-button dark-button" disabled={busy}>{busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button></div></form></section></div>
}

function App() {
  const { error } = useAuth()
  return <>{error && <div className="global-error">{error}</div>}<Routes><Route path="/admin/login" element={<AdminLoginPage />} /><Route path="/admin" element={<RequireAdmin><AdminPage /></RequireAdmin>} /><Route path="/*" element={<ShopLayout />} /></Routes></>
}

export default App
