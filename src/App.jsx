import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag, Search, Menu, X, Plus, Minus, Trash2, ArrowRight,
  Package, LayoutDashboard, LogOut, Boxes, ClipboardList, Settings,
  CheckCircle2, AlertCircle, MapPin, MessageCircle, Heart, Ticket,
  Truck, Palette, Users, Home, Tag, ShieldCheck, BarChart3, Star,
  Clock, Sparkles
} from 'lucide-react';
import { supabase, supabaseConfigured } from './supabase';

function formatMoney(n, currency = 'YER') {
  const unit = currency === 'SAR' ? 'ر.س' : currency === 'USD' ? '$' : 'ر.ي';
  return `${Number(n || 0).toLocaleString('ar-YE')} ${unit}`;
}
const fallback = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=900';
const STORE_LOGO_PATH = `${import.meta.env.BASE_URL}store-logo.png`;
const readStoredArray = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const readStoredTheme = () => { try { const value = JSON.parse(localStorage.getItem('tw_store_theme') || 'null'); return value && typeof value === 'object' ? value : null; } catch { return null; } };
// Product discounts are valid from the start date through the end date (inclusive).
const localDateKey = (value = new Date()) => { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const isProductSaleActive = product => {
  if (!product || product.sale_price == null || Number(product.sale_price) <= 0 || Number(product.sale_price) >= Number(product.price)) return false;
  const today = localDateKey();
  if (product.sale_starts_at && today < String(product.sale_starts_at).slice(0,10)) return false;
  if (product.sale_ends_at && today > String(product.sale_ends_at).slice(0,10)) return false;
  return true;
};
const productCurrentPrice = product => isProductSaleActive(product) ? Number(product.sale_price) : Number(product?.price || 0);
const isAdminHash = () => ['#admin', '#/admin'].includes(String(window.location.hash || '').toLowerCase()) || /\/admin\/?$/i.test(String(window.location.pathname || ''));
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PRODUCT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_STORE_ASSET_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

const ALL_PERMISSIONS = [
  'manage_categories',
  'manage_coupons',
  'manage_customers',
  'manage_inventory',
  'manage_orders',
  'manage_products',
  'manage_reviews',
  'manage_settings',
  'manage_staff',
  'view_reports'
];

const PERMISSION_LABELS = {
  manage_categories: 'إدارة التصنيفات',
  manage_coupons: 'إدارة الكوبونات والعروض',
  manage_customers: 'إدارة العملاء',
  manage_inventory: 'إدارة المخزون',
  manage_orders: 'إدارة الطلبات',
  manage_products: 'إدارة المنتجات',
  manage_reviews: 'إدارة التقييمات',
  manage_settings: 'إدارة الإعدادات والتصاميم',
  manage_staff: 'إدارة الموظفين والصلاحيات',
  view_reports: 'عرض التقارير والإحصائيات'
};

const statusLabels = {
  new: 'جديد',
  under_review: 'قيد المراجعة',
  confirmed: 'تم التأكيد',
  preparing: 'قيد التجهيز',
  ready_for_delivery: 'جاهز للتوصيل',
  out_for_delivery: 'خرج للتوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي'
};

const trackingStages = [
  { key: 'new', label: 'طلب جديد' },
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'preparing', label: 'قيد التجهيز' },
  { key: 'ready_for_delivery', label: 'جاهز للتوصيل' },
  { key: 'delivered', label: 'تم التسليم' }
];

const THEME_DB_KEYS = { official: 'theme_1', luxury: 'theme_2', minimal: 'theme_3', offers: 'theme_4', experience: 'theme_5' };
const THEME_UI_KEYS = Object.fromEntries(Object.entries(THEME_DB_KEYS).map(([ui, db]) => [db, ui]));
const themeDefaults = [
  { theme_key: 'official', db_key: 'theme_1', name: 'الأخضر الرسمي', description: 'واجهة رسمية متوازنة بألوان الأخضر الملكي والأبيض والذهبي', settings: { layout: 'split', accent: '#134e3e' } },
  { theme_key: 'luxury', db_key: 'theme_2', name: 'الأخضر والذهبي', description: 'طابع فاخر بخلفيات داكنة ولمسات ذهبية', settings: { layout: 'luxury', accent: '#c9a24b' } },
  { theme_key: 'minimal', db_key: 'theme_3', name: 'العصري البسيط', description: 'واجهة بيضاء هادئة ومساحات واسعة', settings: { layout: 'minimal', accent: '#1d6b53' } },
  { theme_key: 'offers', db_key: 'theme_4', name: 'عروض التوفير', description: 'تصميم حيوي يبرز التخفيضات والعروض', settings: { layout: 'offers', accent: '#d97724' } },
  { theme_key: 'experience', db_key: 'theme_5', name: 'تجربة التسوق', description: 'واجهة خضراء داكنة تركز على تجربة التسوق', settings: { layout: 'experience', accent: '#1a5c49' } }
];

function Notice({ msg, type = 'info' }) {
  return msg ? <div className={`notice ${type}`}><AlertCircle size={17} /><span>{msg}</span></div> : null;
}

function validateImageFile(file, allowedTypes) {
  if (!file) return null;
  if (!allowedTypes.includes(file.type)) {
    return 'صيغة الصورة غير مدعومة. الصيغ المسموحة: JPG, PNG, WEBP.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميجابايت).';
  }
  return null;
}

function MapPicker({ value, onChange }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const mapRef = React.useRef(null);
  const markerRef = React.useRef(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      if (window.L) { setReady(true); return; }
      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(css);
      }
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      s.onload = () => !cancelled && setReady(true);
      s.onerror = () => setError('تعذر تحميل الخريطة. تحقق من اتصال الإنترنت.');
      document.body.appendChild(s);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const setPoint = latlng => {
    const lat = Number(latlng.lat.toFixed(7));
    const lng = Number(latlng.lng.toFixed(7));
    if (markerRef.current) markerRef.current.setLatLng(latlng);
    else {
      markerRef.current = window.L.marker(latlng, { draggable: true }).addTo(mapRef.current);
      markerRef.current.on('dragend', e => setPoint(e.target.getLatLng()));
    }
    onChange({ lat, lng, url: `https://www.google.com/maps?q=${lat},${lng}` });
  };

  useEffect(() => {
    if (!ready) return;
    const el = document.getElementById('delivery-map');
    if (!el || el._leaflet_id) return;
    const L = window.L;
    const initial = value?.lat != null && value?.lng != null ? [value.lat, value.lng] : [15.3694, 44.1910];
    const map = L.map(el).setView(initial, value?.lat != null ? 16 : 12);
    mapRef.current = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
    if (value?.lat != null && value?.lng != null) {
      markerRef.current = L.marker(initial, { draggable: true }).addTo(map);
      markerRef.current.on('dragend', e => setPoint(e.target.getLatLng()));
    }
    map.on('click', e => setPoint(e.latlng));
    setTimeout(() => map.invalidateSize(), 250);
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [ready]);

  const locateMe = () => {
    if (!navigator.geolocation) { setError('المتصفح لا يدعم تحديد الموقع.'); return; }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      pos => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (mapRef.current) {
          mapRef.current.setView([point.lat, point.lng], 17);
          setPoint(point);
        }
        setLocating(false);
      },
      () => {
        setError('تعذر تحديد موقعك. اسمح للمتصفح بالوصول إلى الموقع ثم حاول مجدداً.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  return (
    <div className="map-picker">
      <div className="map-help"><MapPin size={18} /> حدد موقع المنزل بالضغط على الخريطة أو اسحب الدبوس إلى المكان الصحيح.</div>
      <div id="delivery-map" className="leaflet-map" />
      <div className="map-footer-bar">
        <button type="button" className="map-location-btn" onClick={locateMe} disabled={locating || !ready}>
          <MapPin size={15} /> {locating ? 'جارٍ تحديد موقعك...' : 'تحديد موقعي الحالي'}
        </button>
        <div className="map-coords">{value?.lat != null ? `الإحداثيات: ${value.lat} ، ${value.lng}` : 'لم يتم تحديد الموقع بعد'}</div>
      </div>
      {!ready && <div className="map-loading">{error || 'جارٍ تحميل الخريطة...'}</div>}
      {error && <p className="map-error">{error}</p>}
    </div>
  );
}

function StoreApp() {
  const [page, setPage] = useState(() =>
    isAdminHash() ? 'admin' : 'home'
  );

  useEffect(() => {
    const onHashChange = () => {
      setPage(isAdminHash() ? 'admin' : 'home');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const [todayKey, setTodayKey] = useState(() => localDateKey());
  useEffect(() => { const timer = setInterval(() => setTodayKey(localDateKey()), 60 * 1000); return () => clearInterval(timer); }, []);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({ store_name: 'متجر التوفير', currency: 'YER' });
  const [areas, setAreas] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [themes, setThemes] = useState(() => {
    const cached = readStoredTheme();
    return themeDefaults.map(theme => theme.db_key === cached?.db_key
      ? { ...theme, is_active: true, background_type: cached.background_type || 'color', background_value: cached.background_value || '#f7f8f5' }
      : { ...theme, is_active: false });
  });
  const [activeTheme, setActiveTheme] = useState(() => {
    const cached = readStoredTheme();
    return THEME_UI_KEYS[cached?.db_key] || cached?.theme_key || 'official';
  });
  const [cart, setCart] = useState(() => readStoredArray('tw_cart'));
  const [favorites, setFavorites] = useState(() => readStoredArray('tw_favs'));
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [session, setSession] = useState(null);

  const currency = settings?.currency || 'YER';
  const money = n => formatMoney(n, currency);

  useEffect(() => { localStorage.setItem('tw_cart', JSON.stringify(cart)); }, [cart]);

  useEffect(() => {
    const storeTitle = settings?.store_name || 'متجر التوفير';
    const pageMap = {
      home: `${storeTitle} — تسوق بذكاء ووفر أكثر في اليمن`,
      offers: `عروض التوفير — ${storeTitle} في اليمن`,
      favorites: `المفضلة — ${storeTitle}`,
      cart: `سلة المشتريات — ${storeTitle}`,
      checkout: `إتمام الطلب — ${storeTitle}`,
      track: `تتبع طلبك — ${storeTitle}`,
      about: `من نحن — ${storeTitle} في اليمن`,
      contact: `اتصل بنا — ${storeTitle} في اليمن`,
      admin: `لوحة الإدارة — ${storeTitle}`
    };
    document.title = pageMap[page] || `${storeTitle} — اليمن`;

    const descText =
      page === 'offers'
        ? `اكتشف عروض التوفير والتخفيضات الحالية في ${storeTitle} باليمن.`
        : page === 'about'
          ? (settings?.about_text || `${storeTitle} متجر إلكتروني في اليمن لتوفير المنتجات بأسعار مناسبة.`)
          : page === 'contact'
            ? (settings?.contact_message || `تواصل مع ${storeTitle} في اليمن للاستفسارات ومتابعة الطلبات.`)
            : `${storeTitle} في اليمن — تسوق بسهولة، اكتشف المنتجات والعروض وتوصيل إلى باب منزلك.`;

    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', descText);

    const noIndexPages = ['cart', 'checkout', 'favorites', 'admin'];
    let metaRobots = document.querySelector('meta[name="robots"]');
    if (!metaRobots) {
      metaRobots = document.createElement('meta');
      metaRobots.setAttribute('name', 'robots');
      document.head.appendChild(metaRobots);
    }
    metaRobots.setAttribute(
      'content',
      noIndexPages.includes(page)
        ? 'noindex,nofollow'
        : 'index,follow,max-image-preview:large,max-snippet:-1'
    );
  }, [page, settings]);

  useEffect(() => { localStorage.setItem('tw_favs', JSON.stringify(favorites)); }, [favorites]);

  async function loadStore() {
    if (!supabaseConfigured) { setLoading(false); return; }
    setLoading(true);
    const [p, c, s, a, t, cp] = await Promise.all([
      supabase.from('products').select('*').eq('is_active', true).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').eq('is_active', true).order('sort_order'),
      supabase.from('store_settings').select('*').limit(1).maybeSingle(),
      supabase.from('delivery_areas').select('*').eq('is_active', true).order('name'),
      supabase.from('store_themes').select('*'),
      supabase.from('coupons').select('*').eq('is_active', true)
    ]);
    if (p.error) setMessage('تعذر تحميل المنتجات: ' + p.error.message);
    else setProducts(p.data || []);
    if (!c.error) setCategories(c.data || []);
    if (!s.error && s.data) setSettings(s.data);
    if (!a.error) setAreas(a.data || []);
    if (!t.error && t.data?.length) {
      setThemes(t.data);
      const current = t.data.find(x => x.is_active);
      if (current) {
        const uiThemeKey = THEME_UI_KEYS[current.theme_key] || current.theme_key;
        setActiveTheme(uiThemeKey);
        try {
          localStorage.setItem('tw_store_theme', JSON.stringify({
            theme_key: uiThemeKey,
            db_key: current.theme_key,
            background_type: current.background_type || 'color',
            background_value: current.background_value || '#f7f8f5'
          }));
        } catch (storageError) {
          console.warn('Could not cache storefront theme:', storageError);
        }
      }
    }
    if (!cp.error) setCoupons(cp.data || []);
    setLoading(false);
  }

  useEffect(() => {
    loadStore();
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  const visibleProducts = useMemo(() => products.filter(p =>
    (category === 'all' || p.category_id === category) &&
    (p.name || '').toLowerCase().includes(search.toLowerCase())
  ), [products, category, search]);

  const featuredProducts = useMemo(() => products.filter(p => p.is_featured), [products]);
  const offers = useMemo(() => products.filter(isProductSaleActive), [products, todayKey]);

  const subtotal = cart.reduce((n, x) => n + productCurrentPrice(x) * x.qty, 0);
  const cartCount = cart.reduce((n, x) => n + x.qty, 0);

  const addToCart = p => setCart(old => {
    const stock = Math.max(0, Number(p.stock_quantity) || 0);
    if (stock < 1) return old;
    const f = old.find(x => x.id === p.id);
    if (f) return old.map(x => x.id === p.id ? { ...x, qty: Math.min(x.qty + 1, stock) } : x);
    return [...old, { ...p, qty: 1 }];
  });

  const changeQty = (id, d) => setCart(old => old.map(x =>
    x.id === id ? { ...x, qty: Math.max(1, Math.min(x.qty + d, Math.max(1, Number(x.stock_quantity) || 1))) } : x
  ));

  const go = p => {
    setPage(p);
    if (p === 'admin') {
      window.location.hash = '#admin';
    } else if (['#admin', '#/admin'].includes(window.location.hash.toLowerCase())) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setMobileMenu(false);
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleFav = id => setFavorites(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);

  const themeClass = `theme-${activeTheme}`;
  const activeThemeRecord = themes.find(t => t.is_active);
  const themeBackground = activeThemeRecord?.background_type === 'image' && activeThemeRecord?.background_value
    ? { backgroundImage: `linear-gradient(#f5f7f5eb,#f5f7f5eb),url(${activeThemeRecord.background_value})`, backgroundSize: 'cover', backgroundAttachment: 'fixed' }
    : activeThemeRecord?.background_value
      ? { backgroundColor: activeThemeRecord.background_value }
      : {};

  return (
    <div className={`app-shell ${themeClass} ${page === 'admin' ? 'admin-mode' : ''}`} style={themeBackground}>
      <div className="service-strip">
        <div className="container service-strip-inner">
          <div className="service-items">
            <span><MessageCircle size={13} /> خدمة العملاء</span>
            <span><ShieldCheck size={13} /> تسوق آمن</span>
          </div>

        </div>
      </div>

      <header className="topbar">
        <div className="container topbar-inner">
          <button className="icon-btn mobile-only" onClick={() => setMobileMenu(!mobileMenu)} aria-label="القائمة">
            {mobileMenu ? <X /> : <Menu />}
          </button>

          <button className="brand" onClick={() => go('home')}>
            <img className="brand-logo" src={settings.logo_url || STORE_LOGO_PATH} alt="شعار متجر التوفير" />
            <span>
              {settings.store_name || 'متجر التوفير'}
              <small>تسوق بذكاء ووفر أكثر</small>
            </span>
          </button>

          <nav className={mobileMenu ? 'nav open' : 'nav'}>
            <button className={page === 'home' ? 'active' : ''} onClick={() => go('home')}>الرئيسية</button>
            <button onClick={() => { go('home'); setTimeout(() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }), 80); }}>المنتجات</button>
            <button onClick={() => { go('home'); setTimeout(() => document.getElementById('categories-sec')?.scrollIntoView({ behavior: 'smooth' }), 80); }}>الأقسام</button>
            <button className={page === 'offers' ? 'active' : ''} onClick={() => go('offers')}>العروض</button>
            <button className={page === 'track' ? 'active' : ''} onClick={() => go('track')}>تتبع طلبك</button>
            <button className={page === 'about' ? 'active' : ''} onClick={() => go('about')}>من نحن</button>
            <button className={page === 'contact' ? 'active' : ''} onClick={() => go('contact')}>اتصل بنا</button>
          </nav>

          <div className="header-actions">
            <button className="header-icon" onClick={() => go('favorites')} title="المفضلة">
              <Heart size={18} />
              <b>{favorites.length}</b>
            </button>
            <button className="cart-button" onClick={() => go('cart')}>
              <ShoppingBag size={18} />
              <span>السلة</span>
              <b>{cartCount}</b>
            </button>
            {/* زر الإدارة مخفي من الواجهة العامة */}
          </div>
        </div>
      </header>

      {!supabaseConfigured && (
        <main className="container">
          <Notice type="warning" msg="أضف رابط Supabase ومفتاح anon في ملف .env قبل التشغيل." />
        </main>
      )}
      {message && <div className="container"><Notice msg={message} /></div>}

      {page === 'home' && (
        <main>
          <section className={`hero container hero-${activeTheme}`}>
            <div className="hero-copy">
              <span className="eyebrow">مرحباً بك في {settings.store_name || 'متجر التوفير'}</span>
              <h1>
                {activeTheme === 'luxury' ? 'تسوق راقٍ، وقيمة تستحقها' : activeTheme === 'offers' ? 'فرص توفير لا تفوتك' : settings.store_name || 'متجر التوفير'}
                <br />
                <em>كل ما تحتاجه .. بأسعار أفضل</em>
              </h1>
              <p>اكتشف منتجاتنا وتسوق بسهولة، وسنساعدك في توصيل طلبك إلى باب منزلك بسرعة وأمان.</p>
              <div className="hero-cta-row">
                <button className="primary-btn gold-accent-btn" onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}>
                  <ShoppingBag size={18} /> تسوق الآن
                </button>
                <button className="hero-offers" onClick={() => go('offers')}>{offers.length > 0 ? 'اكتشف العروض الحالية' : 'تصفح صفحة العروض'}</button>
              </div>
            </div>
            <div className="hero-art">
              <div className="hero-circle" />
              <img
  src={settings.hero_image_url || fallback}
  alt="منتجات متنوعة"
  style={{ visibility: loading ? 'hidden' : 'visible' }}
/>
            </div>
          </section>

          {categories.length > 0 && (
            <section className="container category-section" id="categories-sec">
              <div className="category-cards-showcase">
                <button
                  className={category === 'all' ? 'cat-showcase-card cat-all-card active' : 'cat-showcase-card cat-all-card'}
                  onClick={() => {
                    setCategory('all');
                    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <div className="cat-showcase-img"><Boxes size={26} /></div>
                  <b>الكل</b>
                </button>
                {categories.map(c => (
                  <button
                    key={c.id}
                    className={category === c.id ? 'cat-showcase-card active' : 'cat-showcase-card'}
                    onClick={() => {
                      setCategory(c.id);
                      document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    <div className="cat-showcase-img">
                      {c.image_url ? <img src={c.image_url} alt={c.name} /> : <Boxes size={26} />}
                    </div>
                    <b>{c.name}</b>
                  </button>
                ))}
              </div>
            </section>
          )}

          {featuredProducts.length > 0 && (
            <section className="container featured-section">
              <div className="section-heading centered-heading">
                <h2><Star size={20} fill="#eab308" color="#eab308" /> المنتجات المميزة</h2>
              </div>
              <ProductGrid products={featuredProducts.slice(0, 8)} money={money} loading={loading} favorites={favorites} onFav={toggleFav} onAdd={addToCart} />
            </section>
          )}

          <section className={`container offers-band ${offers.length === 0 ? 'offers-band-empty' : ''}`}>
            <div>
              <span className="eyebrow">لفترة محدودة</span>
              <h2>عروض التوفير</h2>
              {offers.length > 0
                ? <p>منتجات مختارة بأسعار مخفضة.</p>
                : <p>لا توجد عروض حاليًا. ترقب عروضنا القادمة ووفّر أكثر مع متجر التوفير.</p>}
            </div>
            <button className="primary-btn" onClick={() => go('offers')}>{offers.length > 0 ? 'عرض جميع العروض' : 'زيارة صفحة العروض'}</button>
          </section>

          <section className="container product-section" id="products">
            <div className="section-heading">
              <div>
                <span className="eyebrow">اختياراتنا</span>
                <h2>جميع المنتجات</h2>
              </div>
              <div className="search-box">
                <Search size={18} />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث عن منتج..." />
              </div>
            </div>


            <ProductGrid products={visibleProducts} money={money} loading={loading} favorites={favorites} onFav={toggleFav} onAdd={addToCart} />
          </section>
        </main>
      )}

      {page === 'offers' && (
        <main className="container page-content">
          <h1>عروض التوفير</h1>
          <p className="muted">العروض النشطة على المنتجات المخفضة حاليًا.</p>
          {offers.length > 0 || loading
            ? <ProductGrid products={offers} money={money} loading={loading} favorites={favorites} onFav={toggleFav} onAdd={addToCart} />
            : <div className="empty-state offers-empty-state"><Tag size={35} /><h3>لا توجد عروض حاليًا</h3><p>ترقب عروضنا القادمة ووفّر أكثر مع متجر التوفير.</p></div>}
        </main>
      )}

      {page === 'favorites' && (
        <main className="container page-content">
          <h1>المنتجات المفضلة</h1>
          <ProductGrid products={products.filter(p => favorites.includes(p.id))} money={money} loading={loading} favorites={favorites} onFav={toggleFav} onAdd={addToCart} />
        </main>
      )}

      {page === 'cart' && (
        <CartPage
          cart={cart}
          subtotal={subtotal}
          onBack={() => go('home')}
          money={money}
          onCheckout={() => go('checkout')}
          onQty={changeQty}
          onRemove={id => setCart(c => c.filter(x => x.id !== id))}
        />
      )}

      {page === 'checkout' && (
        <Checkout
          cart={cart}
          subtotal={subtotal}
          settings={settings}
          areas={areas}
          money={money}
          onBack={() => go('cart')}
          onDone={order => {
            setCart([]);
            go('home');
            setMessage(`تم إرسال طلبك بنجاح. رقم طلبك: #${order}`);
          }}
        />
      )}

      {page === 'track' && <TrackPage />}

      {page === 'about' && (
        <InfoPage title="من نحن" text={settings.about_text || 'متجر التوفير وجهتك للتسوق بسهولة واختيار المنتجات المناسبة بأسعار واضحة وتوصيل سريع.'} />
      )}

      {page === 'contact' && <ContactPage settings={settings} />}

      {page === 'admin' && <Admin session={session} onBack={() => go('home')} onRefresh={loadStore} />}

      <footer>
        <div className="container footer-inner">
          <div className="brand footer-brand">
            <img className="brand-logo" src={settings.logo_url || STORE_LOGO_PATH} alt="شعار متجر التوفير" />
            <span>
              {settings.store_name || 'متجر التوفير'}
              <small>تسوق بذكاء ووفر أكثر</small>
            </span>
          </div>
          <p>© {new Date().getFullYear()} {settings.store_name || 'متجر التوفير'}. جميع الحقوق محفوظة.</p>
          <span>تنفيذ: محمد طارق الزراري</span>
        </div>
      </footer>

      <div className="mobile-bottom">
        <button className={page === 'home' ? 'active' : ''} onClick={() => go('home')}><Home size={18} />الرئيسية</button>
        <button onClick={() => { go('home'); setTimeout(() => document.getElementById('categories-sec')?.scrollIntoView({ behavior: 'smooth' }), 80); }}><Boxes size={18} />الأقسام</button>
        <button className={page === 'track' ? 'active' : ''} onClick={() => go('track')}><Truck size={18} />تتبع طلبك</button>
        <button className={page === 'contact' ? 'active' : ''} onClick={() => go('contact')}><MessageCircle size={18} />اتصل بنا</button>
      </div>
    </div>
  );
}

function ProductGrid({ products, money = n => formatMoney(n, 'YER'), loading, favorites, onFav, onAdd }) {
  const [selected, setSelected] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewForm, setReviewForm] = useState({ customer_name: '', rating: 5, comment: '' });
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  async function openDetails(product) {
    setSelected(product);
    setReviewMessage('');
    setReviewLoading(true);
    const { data, error } = await supabase.from('reviews').select('*').eq('product_id', product.id).order('created_at', { ascending: false }).limit(50);
    if (error) {
      console.warn('Product reviews could not be loaded:', error);
      setReviews([]);
    } else {
      setReviews((data || []).filter(r => r.is_approved !== false));
    }
    setReviewLoading(false);
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!selected) return;
    if (!reviewForm.customer_name.trim() || !reviewForm.comment.trim()) {
      setReviewMessage('⚠️ اكتب اسمك وتعليقك قبل إرسال التقييم.');
      return;
    }
    setReviewBusy(true);
    const { error } = await supabase.from('reviews').insert({
      product_id: selected.id,
      customer_name: reviewForm.customer_name.trim(),
      rating: Number(reviewForm.rating),
      comment: reviewForm.comment.trim(),
      is_approved: false
    });
    setReviewBusy(false);
    
if (error) {
  console.error('Review submission failed:', error);
  setReviewMessage('❌ تعذر إرسال التقييم حاليًا. يرجى المحاولة لاحقًا.');
  return;
}

    setReviewForm({ customer_name: '', rating: 5, comment: '' });
    setReviewMessage('✅ وصل تقييمك، وسيظهر بعد مراجعته واعتماده.');
  }

  if (loading) return <div className="empty-state">⏳ جارٍ تحميل المنتجات...</div>;
  if (!products.length) return <div className="empty-state"><Package size={35} /><h3>لا توجد منتجات حالياً</h3><p>ستظهر المنتجات هنا عند توفرها.</p></div>;
  return <>
    <div className="product-grid">
      {products.map(p => <article className="product-card" key={p.id}>
        <button type="button" className="product-image product-image-open" onClick={() => openDetails(p)} aria-label={`تفاصيل ${p.name}`}>
          <img src={p.image_url || (Array.isArray(p.images) && p.images[0]) || fallback} alt={p.name} />
          {p.is_featured && <span className="tag">مميز</span>}
        </button>
        <button className={`fav-btn ${favorites.includes(p.id) ? 'is-fav' : ''}`} onClick={() => onFav(p.id)} aria-label="المفضلة"><Heart size={16} fill={favorites.includes(p.id) ? 'currentColor' : 'none'} /></button>
        <div className="product-info">
          <button type="button" className="product-title-button" onClick={() => openDetails(p)}><h3>{p.name}</h3></button>
          <p className="product-desc">{p.description ? `${p.description.slice(0, 85)}${p.description.length > 85 ? '…' : ''}` : 'اضغط لعرض تفاصيل المنتج.'}</p>
          <div className="product-price-box"><strong>{money(productCurrentPrice(p))}</strong>{isProductSaleActive(p) && <del>{money(p.price)}</del>}</div>
          <button type="button" className="details-btn" onClick={() => openDetails(p)}>عرض التفاصيل</button>
          <button className="add-btn full-add" onClick={() => onAdd(p)} disabled={Number(p.stock_quantity) <= 0}><ShoppingBag size={15} /> {Number(p.stock_quantity) <= 0 ? 'نفد المخزون' : 'إضافة للسلة'}</button>
        </div>
      </article>)}
    </div>
    {selected && <div className="product-modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}>
      <section className="product-details-modal" role="dialog" aria-modal="true" aria-label={`تفاصيل ${selected.name}`}>
        <button className="product-modal-close" onClick={() => setSelected(null)} aria-label="إغلاق">×</button>
        <div className="product-details-layout">
          <div className="product-details-photo"><img src={selected.image_url || selected.images?.[0] || fallback} alt={selected.name} /></div>
          <div className="product-details-copy">
            <span className="eyebrow">تفاصيل المنتج</span><h2>{selected.name}</h2>
            <div className="product-price-box"><strong>{money(productCurrentPrice(selected))}</strong>{isProductSaleActive(selected) && <del>{money(selected.price)}</del>}</div>
            <p>{selected.description || 'لا يوجد وصف إضافي لهذا المنتج.'}</p>
            <p><b>التوفر:</b> {Number(selected.stock_quantity) > 0 ? `متوفر (${selected.stock_quantity})` : 'نفد المخزون'}</p>
            {selected.sku && <p><b>رمز المنتج:</b> {selected.sku}</p>}
            <button className="add-btn" disabled={Number(selected.stock_quantity) <= 0} onClick={() => onAdd(selected)}><ShoppingBag size={16} /> إضافة للسلة</button>
          </div>
        </div>
        <div className="product-reviews-area"><h3>⭐ تقييمات وآراء العملاء</h3>
          {reviewLoading ? <p>⏳ جارٍ تحميل التقييمات...</p> : reviews.length ? reviews.map(r => <article className="customer-review" key={r.id}><b>{r.customer_name || r.name || 'عميل'}</b><span>{'★'.repeat(Math.max(0, Math.min(5, Number(r.rating) || 0)))}</span><p>{r.comment || r.review_text || ''}</p></article>) : <p className="muted">لا توجد تقييمات معتمدة لهذا المنتج حتى الآن. كن أول من يقيّمه.</p>}
          <form className="customer-review-form" onSubmit={submitReview}><h4>أضف تقييمك</h4>
            <label>اسمك<input required value={reviewForm.customer_name} onChange={e => setReviewForm({ ...reviewForm, customer_name: e.target.value })} /></label>
            <label>التقييم<select value={reviewForm.rating} onChange={e => setReviewForm({ ...reviewForm, rating: e.target.value })}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{'★'.repeat(n)} ({n} من 5)</option>)}</select></label>
            <label>تعليقك<textarea required rows="3" value={reviewForm.comment} onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })} /></label>
            {reviewMessage && <p className="review-message">{reviewMessage}</p>}
            <button className="primary-btn" disabled={reviewBusy}>{reviewBusy ? '⏳ جارٍ الإرسال...' : 'إرسال التقييم'}</button>
          </form>
        </div>
      </section>
    </div>}
  </>;
}

function CartPage({ cart, subtotal, money = n => formatMoney(n, 'YER'), onBack, onCheckout, onQty, onRemove }) {
  return (
    <main className="container page-content">
      <button className="back-link" onClick={onBack}><ArrowRight size={17} /> متابعة التسوق</button>
      <h1>سلة المشتريات</h1>
      {!cart.length ? (
        <div className="empty-state"><ShoppingBag size={38} /><h3>سلتك فارغة</h3></div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {cart.map(x => (
              <div className="cart-item" key={x.id}>
                <img src={x.image_url || fallback} alt={x.name} />
                <div className="cart-item-main">
                  <h3>{x.name}</h3>
                  <b>{money(productCurrentPrice(x))}</b>
                  <div className="qty">
                    <button onClick={() => onQty(x.id, -1)}><Minus size={14} /></button>
                    <span>{x.qty}</span>
                    <button onClick={() => onQty(x.id, 1)}><Plus size={14} /></button>
                  </div>
                </div>
                <button className="delete-btn" onClick={() => onRemove(x.id)}><Trash2 size={18} /></button>
              </div>
            ))}
          </div>
          <aside className="summary">
            <h3>ملخص الطلب</h3>
            <div><span>المجموع الفرعي</span><b>{money(subtotal)}</b></div>
            <div><span>التوصيل</span><span>يحدد حسب المنطقة</span></div>
            <hr />
            <div className="total"><span>الإجمالي قبل التوصيل</span><b>{money(subtotal)}</b></div>
            <button className="primary-btn full" onClick={onCheckout}>إتمام الطلب</button>
          </aside>
        </div>
      )}
    </main>
  );
}

function Checkout({ cart, subtotal, settings, areas, money = n => formatMoney(n, settings?.currency || 'YER'), onBack, onDone }) {
  const [form, setForm] = useState({ customer_name: '', customer_phone: '', governorate: '', city: '', area: '', address: '' });
  const [areaId, setAreaId] = useState('');
  const [location, setLocation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const chosen = areas.find(a => a.id === areaId);
  const fee = Number(chosen?.delivery_fee || 0);
  const update = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (!supabaseConfigured) { setErr('اتصل بقاعدة البيانات أولاً.'); return; }
    if (!form.customer_name.trim() || !form.customer_phone.trim() || !form.address.trim() || !chosen) {
      setErr('أكمل الاسم والهاتف والعنوان واختر منطقة التوصيل.');
      return;
    }
    if (location?.lat == null || location?.lng == null) {
      setErr('حدد موقع التوصيل على الخريطة أو استخدم زر تحديد موقعي الحالي قبل تأكيد الطلب.');
      return;
    }
    if (!cart.length) { setErr('السلة فارغة.'); return; }

    const wa = (settings.whatsapp_number || '').replace(/\D/g, '');
    const waWindow = wa ? window.open('about:blank', '_blank') : null;

    setBusy(true);
    const body = {
      customer: {
        ...form,
        latitude: location?.lat ?? null,
        longitude: location?.lng ?? null,
        location_url: location?.url || ''
      },
      delivery_area_id: areaId,
      items: cart.map(x => ({ product_id: x.id, quantity: Number(x.qty) })),
      location: location ? { latitude: location.lat, longitude: location.lng, location_url: location.url } : null
    };

    const { data, error } = await supabase.functions.invoke('create-order', { body });
    setBusy(false);

    if (error || !data?.success) {
      if (waWindow) waWindow.close();
      setErr(data?.message || error?.message || 'تعذر إرسال الطلب.');
      return;
    }

    const orderNo = data.order_number || data.order?.order_number || data.order_id || '';
    if (wa) {
      const itemLines = cart.map(x => `- ${x.name} × ${x.qty} = ${money(productCurrentPrice(x) * x.qty)}`).join('\n');
      const values = {
        order_number: orderNo,
        customer_name: form.customer_name,
        customer_phone: form.customer_phone,
        governorate: form.governorate,
        city: form.city,
        area: form.area,
        address: `${form.governorate} - ${form.city} - ${form.area} - ${form.address}`,
        items: itemLines,
        subtotal: money(subtotal),
        delivery_fee: money(fee),
        total: money(data.total_amount ?? subtotal + fee),
        location_url: location?.url || 'لم يحدد العميل موقع الخريطة'
      };
      let msg = settings.whatsapp_order_template || 'طلب جديد رقم {order_number}\nالاسم: {customer_name}\nالهاتف: {customer_phone}\nالمنتجات:\n{items}\nالعنوان: {governorate} - {city} - {area} - {address}\nالموقع: {location_url}\nالمجموع: {subtotal}\nالتوصيل: {delivery_fee}\nالإجمالي: {total}';
      msg = msg.replace(/\{(order_number|customer_name|customer_phone|governorate|city|area|address|items|subtotal|delivery_fee|total|location_url)\}/g, (_, key) => values[key] ?? '');
      const url = `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`;
      if (waWindow) waWindow.location.href = url;
      else window.location.href = url;
    }
    onDone(orderNo || '');
  }

  return (
    <main className="container page-content">
      <div className="section-banner-header">
        <button className="back-link light-back" onClick={onBack}><ArrowRight size={17} /> العودة للسلة</button>
        <h1><ClipboardList size={22} /> إتمام الطلب</h1>
      </div>

      <form className="checkout-split-card" onSubmit={submit}>
        <div className="checkout-fields-col">
          <h3>بيانات العميل</h3>
          <div className="form-grid">
            <label>الاسم الكامل<input required value={form.customer_name} onChange={e => update('customer_name', e.target.value)} /></label>
            <label>رقم الهاتف<input required type="tel" value={form.customer_phone} onChange={e => update('customer_phone', e.target.value)} /></label>
          </div>

          <h3>معلومات التوصيل</h3>
          <div className="form-grid">
            <label>المحافظة<input required value={form.governorate} onChange={e => update('governorate', e.target.value)} /></label>
            <label>المدينة<input required value={form.city} onChange={e => update('city', e.target.value)} /></label>
            <label>المنطقة / الحي<input required value={form.area} onChange={e => update('area', e.target.value)} /></label>
            <label>منطقة التوصيل
              <select required value={areaId} onChange={e => setAreaId(e.target.value)}>
                <option value="">اختر المنطقة</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name} — {money(a.delivery_fee)}</option>)}
              </select>
            </label>
          </div>
          <label>العنوان التفصيلي<textarea required value={form.address} onChange={e => update('address', e.target.value)} /></label>

          <div className="checkout-payment-note"><CheckCircle2 size={18} /><div><b>طريقة الدفع</b><span>الدفع عند الاستلام</span></div></div>

          <div className="checkout-total-strip">
            <div>
              <span>المجموع الفرعي: <b>{money(subtotal)}</b></span>
              <span>التوصيل: <b>{money(fee)}</b></span>
            </div>
            <div className="grand-total-box">
              <span>المبلغ الإجمالي</span>
              <strong>{money(subtotal + fee)}</strong>
            </div>
          </div>

          {err && <Notice type="error" msg={err} />}
          <button className="primary-btn full" disabled={busy}>{busy ? 'جارٍ إرسال الطلب...' : 'إرسال الطلب'}</button>
        </div>

        <div className="checkout-map-col">
          <MapPicker value={location} onChange={setLocation} />
          <div className="summary-mini">
            <h4>ملخص المنتجات ({cart.length})</h4>
            {cart.map(x => (
              <div key={x.id} className="mini-item-row">
                <span>{x.name} × {x.qty}</span>
                <b>{money(productCurrentPrice(x) * x.qty)}</b>
              </div>
            ))}
          </div>
        </div>
      </form>
    </main>
  );
}

function TrackPage() {
  const [number, setNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null);
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function track(e) {
    e.preventDefault();
    setErr('');
    setResult(null);
    setItems([]);
    setHistory([]);
    if (!supabaseConfigured) { setErr('تعذر الاتصال بقاعدة البيانات.'); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke('track-order', {
        body: { order_number: number.trim(), phone: phone.trim() }
      });
      
if (error) {
  let serverMessage = '';

  try {
    const response = error.context;
    if (response && typeof response.json === 'function') {
      const body = await response.json();
      serverMessage = body?.error || body?.message || '';
    }
  } catch (_) {}

  if (serverMessage) {
    throw new Error(serverMessage);
  }

  throw new Error('تعذر تنفيذ طلب التتبع حاليًا. حاول مرة أخرى.');
}

      const order = data?.order ?? data?.data?.order ?? null;
      if (!data || data.error || !order) {
        throw new Error(data?.message || data?.error || 'لم يتم العثور على الطلب. تحقق من رقم الطلب ورقم الهاتف.');
      }
      setResult(order);
      setItems(Array.isArray(data.items) ? data.items : (Array.isArray(data.data?.items) ? data.data.items : []));
      const entries = Array.isArray(data.history) ? data.history : (Array.isArray(data.data?.history) ? data.data.history : []);
      setHistory([...entries].sort((a, b) => new Date(a.changed_at || a.created_at || 0) - new Date(b.changed_at || b.created_at || 0)));
    } catch (ex) {
      const rawMsg = ex?.message || '';
      if (/failed to send a request to the edge function/i.test(rawMsg)) {
        setErr('تعذر الاتصال بخدمة تتبع الطلبات حالياً (Edge Function). تأكد من نشر دالة track-order وتفعيل CORS أو حاول لاحقاً.');
      } else {
        setErr(rawMsg || 'تعذر تنفيذ البحث عن الطلب. تحقق من رقم الطلب ورقم الهاتف.');
      }
    } finally {
      setBusy(false);
    }
  }

  const statusText = s => statusLabels[s] || s || 'تحديث حالة';
  const currentStageIndex = result
    ? Math.max(0, trackingStages.findIndex(st => st.key === result.status || (result.status === 'out_for_delivery' && st.key === 'ready_for_delivery')))
    : -1;

  return (
    <main className="container page-content">
      <div className="section-banner-header">
        <h1><Search size={22} /> تتبع طلبك</h1>
      </div>

      <div className="track-box-wrap">
        <form className="form-card track-card" onSubmit={track}>
          <div className="track-inline-fields">
            <label>رقم الطلب<input required inputMode="numeric" value={number} onChange={e => setNumber(e.target.value.replace(/\s/g, ''))} placeholder="مثال: 12345" /></label>
            <label>رقم الهاتف<input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="رقم الهاتف المسجل" /></label>
            <button className="primary-btn track-submit-btn" disabled={busy}>{busy ? 'بحث...' : 'بحث'}</button>
          </div>
          {err && <Notice type="error" msg={err} />}
        </form>

        {result && (
          <div className="panel track-result">
            <div className="track-status-hero">
              <span className="muted">حالة طلبك #{result.order_number || number}</span>
              <h2>{statusText(result.status)}</h2>
              <p className="muted">تاريخ الطلب: {result.created_at ? new Date(result.created_at).toLocaleString('ar-YE') : '—'}</p>
            </div>

            {result.status !== 'cancelled' && (
              <div className="stepper-bar">
                {trackingStages.map((st, idx) => (
                  <div key={st.key} className={`stepper-item ${idx <= currentStageIndex ? 'done' : ''}`}>
                    <span className="stepper-dot"><CheckCircle2 size={14} /></span>
                    <small>{st.label}</small>
                  </div>
                ))}
              </div>
            )}

            <h3 className="section-subtitle">سجل مراحل الطلب</h3>
            {history.length ? (
              <div className="tracking-history">
                {history.map((h, i) => (
                  <div className="history-entry" key={`${h.changed_at || i}-${i}`}>
                    <i />
                    <div>
                      <b>{statusText(h.new_status)}</b>
                      {(h.changed_at || h.created_at) && <time>{new Date(h.changed_at || h.created_at).toLocaleString('ar-YE')}</time>}
                      {h.notes && <p>{h.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="muted">الحالة الحالية: {statusText(result.status)}.</p>}
          </div>
        )}
      </div>
    </main>
  );
}

function InfoPage({ title, text }) {
  return (
    <main className="container page-content">
      <h1>{title}</h1>
      <div className="panel info-panel"><p>{text}</p></div>
    </main>
  );
}

function ContactPage({ settings }) {
  const phone = (settings.phone || '').trim();
  const wa = (settings.whatsapp_number || '').replace(/\D/g, '');
  return (
    <main className="container page-content">
      <h1>اتصل بنا</h1>
      <div className="panel info-panel">
        <p>{settings.contact_message || 'يسعدنا تواصلك معنا للاستفسارات ومتابعة الطلبات.'}</p>
        {phone && <p>الهاتف: <a href={`tel:${phone}`}>{phone}</a></p>}
        {wa && <p><a className="primary-btn" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">تواصل عبر واتساب</a></p>}
        {settings.contact_email && <p>البريد الإلكتروني: <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></p>}
        {settings.store_address && <p>العنوان: {settings.store_address}</p>}
        {settings.instagram_url && <p><a href={settings.instagram_url} target="_blank" rel="noreferrer">إنستغرام</a></p>}
        {settings.facebook_url && <p><a href={settings.facebook_url} target="_blank" rel="noreferrer">فيسبوك</a></p>}
      </div>
    </main>
  );
}

function Admin({ session, onBack, onRefresh }) {
  const [tab, setTab] = useState('overview');
  const [mobileAdminNavOpen, setMobileAdminNavOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [permissions, setPermissions] = useState({});
  const [primary, setPrimary] = useState(false);
  const [login, setLogin] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [staff, setStaff] = useState([]);
  const [staffPerms, setStaffPerms] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);
  const [areas, setAreas] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [themes, setThemes] = useState([]);
  const [settings, setSettings] = useState(null);
  const [audit, setAudit] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [permissionEditor, setPermissionEditor] = useState(null);
  const [permissionDraft, setPermissionDraft] = useState([]);
  const [permissionSaving, setPermissionSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [imageFiles, setImageFiles] = useState([]);
  const [logoFile, setLogoFile] = useState(null);
  const [backgroundFile, setBackgroundFile] = useState(null);
  const [heroImageFile, setHeroImageFile] = useState(null);
  const currency = settings?.currency || 'YER';
  const money = n => formatMoney(n, currency);

  const [productForm, setProductForm] = useState({
    name: '', description: '', price: '', sale_price: '', sale_starts_at: '', sale_ends_at: '', stock_quantity: '0',
    low_stock_threshold: '5', category_id: '', sku: '', is_active: true, is_featured: false
  });
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '', is_active: true, image_url: '' });
  const [categoryImageFile, setCategoryImageFile] = useState(null);
  const [areaForm, setAreaForm] = useState({ name: '', governorate: '', delivery_fee: '0', estimated_delivery: '', is_active: true });
  const [staffForm, setStaffForm] = useState({ username: '', email: '', password: '', full_name: '', phone: '', role: 'employee', permissions: [] });
  const [couponForm, setCouponForm] = useState({ code: '', discount_type: 'percentage', discount_value: '', minimum_order: '0', usage_limit: '', starts_at: '', expires_at: '', is_active: true });
  const [stockForm, setStockForm] = useState({ product_id: '', movement_type: 'addition', quantity: '1', reason: '' });

  const [currentSession, setCurrentSession] = useState(session);

  // The parent App already owns the Supabase auth listener and supplies the session.
  // Do not fetch it again here: a second getSession() can race with username-login
  // and overwrite the newly authenticated session with a stale value.
  useEffect(() => {
    if (session) setCurrentSession(session);
  }, [session]);

  
async function loginNow(e) {
  e.preventDefault();
  setBusy(true);
  setNotice('');

  try {
    const { data, error } = await supabase.functions.invoke('username-login', {
      body: {
        username: login.username.trim(),
        password: login.password
      }
    });

    if (error) {
      if (error.context?.status === 429) {
        throw new Error('تم تجاوز عدد محاولات الدخول. انتظر قليلًا ثم حاول مجددًا.');
      }

      let serverMessage = '';
      try {
        const response = error.context?.clone?.();
        const result = response ? await response.json() : null;
        serverMessage = result?.message || '';
      } catch {}

      throw new Error(
        serverMessage ||
        data?.message ||
        'تعذر تسجيل الدخول. تحقق من اسم المستخدم وكلمة المرور.'
      );
    }

    const sess = data?.session || data;

    if (!sess?.access_token || !sess?.refresh_token) {
      throw new Error(
        data?.message || 'اسم المستخدم أو كلمة المرور غير صحيحة.'
      );
    }

    const { data: authData, error: setError } =
      await supabase.auth.setSession({
        access_token: sess.access_token,
        refresh_token: sess.refresh_token
      });

    if (setError) throw setError;

    setCurrentSession(authData.session);

  } catch (e) {
    setNotice(e.message || 'تعذر تسجيل الدخول.');
  } finally {
    setBusy(false);
  }
}


  async function changeOwnPassword(e) {
    e.preventDefault();
    setNotice('');
    if (!currentSession?.user?.id) { setNotice('انتهت الجلسة. سجل الدخول من جديد.'); return; }
    if (passwordForm.next.length < 8) { setNotice('كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.'); return; }
    if (passwordForm.next !== passwordForm.confirm) { setNotice('تأكيد كلمة المرور غير مطابق.'); return; }
    setPasswordBusy(true);
    try {
      // Supabase Auth updates only the currently authenticated user's own password.
      const { error } = await supabase.auth.updateUser({ password: passwordForm.next });
      if (error) throw error;
      setPasswordForm({ current: '', next: '', confirm: '' });
      setNotice('تم تغيير كلمة مرور حسابك بنجاح.');
    } catch (error) {
      setNotice(error?.message || 'تعذر تغيير كلمة المرور.');
    } finally {
      setPasswordBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setCurrentSession(null);
    setProfile(null);
    setPrimary(false);
    setPermissions({});
  }

  async function load() {
    if (!currentSession?.user?.id) return;
    setBusy(true);
    setNotice('');
    const uid = currentSession.user.id;
    try {
      const results = await Promise.all([
        supabase.from('staff_profiles').select('*').eq('user_id', uid).maybeSingle(),
        supabase.rpc('is_primary_admin'),
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('name'),
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('staff_profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('staff_permissions').select('*'),
        supabase.from('delivery_areas').select('*').order('name'),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
        supabase.from('store_themes').select('*'),
        supabase.from('store_settings').select('*').limit(1).maybeSingle(),
        supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100),
        supabase.from('customers').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('inventory_movements').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(300)
      ]);
      const [pr, isPrimRes, p, c, o, sp, perm, a, cp, t, settingsRes, au, cu, im, rv] = results;

      if (pr.error || !pr.data) {
        setNotice(`تعذر تحميل ملف الموظف: ${pr.error?.message || 'لا يوجد ملف موظف مرتبط بهذا الحساب.'}`);
        return;
      }

      setProfile(pr.data);
      const isPrimaryUser = Boolean(isPrimRes?.data ?? pr.data.is_primary_admin);
      setPrimary(isPrimaryUser);

      if (!pr.data.is_active) {
        setNotice('تم تعطيل حسابك. تواصل مع المسؤول الأساسي.');
        await supabase.auth.signOut();
        setCurrentSession(null);
        return;
      }

      const own = perm.data || [];
      const mine = own.filter(x => x.staff_id === pr.data.id || x.user_id === uid);
      const map = {};
      mine.forEach(x => { map[x.permission_name] = Boolean(x.is_allowed); });
      setPermissions(map);
      const permittedTabs = [
        ['overview', 'view_reports'], ['products', 'manage_products'], ['categories', 'manage_categories'],
        ['orders', 'manage_orders'], ['customers', 'manage_customers'], ['reviews', 'manage_reviews'],
        ['inventory', 'manage_inventory'], ['areas', 'manage_settings'], ['staff', 'manage_staff'],
        ['coupons', 'manage_coupons'], ['reports', 'view_reports'], ['audit', 'manage_settings'],
        ['themes', 'manage_settings'], ['settings', 'manage_settings']
      ];
      const currentAllowed = permittedTabs.some(([id, key]) => id === tab && (isPrimaryUser || map[key] === true));
      if (!currentAllowed) setTab(permittedTabs.find(([, key]) => isPrimaryUser || map[key] === true)?.[0] || 'account');
      setProducts(p.data || []);
      setCategories(c.data || []);
      setOrders(o.data || []);
      setStaff(sp.data || []);
      setStaffPerms(own);
      setAreas(a.data || []);
      setCoupons(cp.data || []);
      setThemes(t.data || []);
      setSettings(settingsRes.data);
      setAudit(au.data || []);
      setCustomers(cu.data || []);
      setStockMovements(im.data || []);
      setReviews(rv?.data || []);

      const failed = results.slice(1).filter((result) => result?.error);
      if (failed.length) {
        const first = failed[0].error;
        setNotice(`تم فتح الإدارة، لكن تعذر تحميل بعض البيانات: ${first.message || 'خطأ غير معروف'}`);
      }
    } catch (error) {
      console.error('Admin data loading failed:', error);
      setNotice(`تعذر تحميل لوحة الإدارة: ${error?.message || 'حدث خطأ غير متوقع'}`);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { load(); }, [currentSession]);

  const allowed = key => primary || permissions[key] === true;

  
async function saveProduct(e) {
  e.preventDefault();

  if (!allowed('manage_products')) {
    setNotice('⛔ لا تملك صلاحية إدارة المنتجات.');
    return;
  }

  if (!productForm.name.trim() || Number(productForm.price) < 0 || productForm.price === '') {
    setNotice('⚠️ أدخل اسم المنتج وسعرًا صحيحًا.');
    return;
  }

  if (productForm.sale_price !== '' && (Number(productForm.sale_price) <= 0 || Number(productForm.sale_price) >= Number(productForm.price))) {
    setNotice('⚠️ سعر التخفيض يجب أن يكون أكبر من صفر وأقل من السعر الأصلي.');
    return;
  }

  if (productForm.sale_starts_at && productForm.sale_ends_at && productForm.sale_ends_at < productForm.sale_starts_at) {
    setNotice('⚠️ تاريخ نهاية العرض يجب ألا يسبق تاريخ بدايته.');
    return;
  }

  setBusy(true);
  setNotice('⏳ جارٍ حفظ المنتج...');

  try {
    let images = Array.isArray(editing?.images) ? [...editing.images] : [];

    if (!images.length && editing?.image_url) {
      images = [editing.image_url];
    }

    const uploadedImages = [];

    for (const imageFile of imageFiles) {
      const checkErr = validateImageFile(imageFile, ALLOWED_PRODUCT_TYPES);
      if (checkErr) throw new Error(checkErr);

      const ext = (imageFile.name.split('.').pop() || 'png').toLowerCase();
      const path = `${crypto.randomUUID()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from('product-images')
        .upload(path, imageFile, {
          upsert: false,
          contentType: imageFile.type
        });

      if (upErr) {
        throw new Error(`فشل رفع صورة المنتج. التفاصيل: ${upErr.message}`);
      }

      const imageUrl = supabase.storage
        .from('product-images')
        .getPublicUrl(path).data.publicUrl;

      uploadedImages.push(imageUrl);
    }

    // اجعل الصور الجديدة في بداية القائمة
    images = [...uploadedImages, ...images];

    const row = {
      ...productForm,
      sku: productForm.sku.trim() || null,
      name: productForm.name.trim(),
      price: Number(productForm.price),
      sale_price: productForm.sale_price === '' ? null : Number(productForm.sale_price),
      sale_starts_at: productForm.sale_price === '' ? null : (productForm.sale_starts_at || null),
      sale_ends_at: productForm.sale_price === '' ? null : (productForm.sale_ends_at || null),
      stock_quantity: Number(productForm.stock_quantity),
      low_stock_threshold: Number(productForm.low_stock_threshold ?? 5),
      category_id: productForm.category_id || null,

      // الصورة الجديدة تصبح الصورة الأساسية
      image_url: uploadedImages[0] || images[0] || editing?.image_url || null,
      images
    };

    const result = editing?.kind === 'product'
      ? await supabase.from('products').update(row).eq('id', editing.id)
      : await supabase.from('products').insert(row);

    if (result.error) throw result.error;

    setNotice('✅ تم حفظ المنتج بنجاح.');
    setEditing(null);
    setImageFiles([]);

    setProductForm({
      name: '',
      description: '',
      price: '',
      sale_price: '',
      sale_starts_at: '',
      sale_ends_at: '',
      stock_quantity: '0',
      low_stock_threshold: '5',
      category_id: '',
      sku: '',
      is_active: true,
      is_featured: false
    });

    await load();
    onRefresh();

  } catch (error) {
    console.error('Saving product failed:', error);
    setNotice(`❌ تعذر حفظ المنتج: ${error?.message || 'حدث خطأ غير معروف'}`);
  } finally {
    setBusy(false);
  }
}


  function editProduct(p) {
    setEditing({ ...p, kind: 'product' });
    setProductForm({
      name: p.name || '',
      description: p.description || '',
      price: p.price ?? '',
      sale_price: p.sale_price ?? '',
      sale_starts_at: p.sale_starts_at ? String(p.sale_starts_at).slice(0,10) : '',
      sale_ends_at: p.sale_ends_at ? String(p.sale_ends_at).slice(0,10) : '',
      stock_quantity: p.stock_quantity ?? 0,
      low_stock_threshold: p.low_stock_threshold ?? 5,
      category_id: p.category_id || '',
      sku: p.sku || '',
      is_active: p.is_active ?? true,
      is_featured: p.is_featured ?? false
    });
  }

  async function deleteProduct(p) {
    if (!confirm(`حذف المنتج ${p.name}؟`)) return;
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    setNotice(error?.message || 'تم حذف المنتج.');
    load();
    onRefresh();
  }


  async function cancelProductOffer(product) {
    if (!allowed('manage_products')) { setNotice('لا تملك صلاحية إدارة المنتجات.'); return; }
    if (!confirm(`إلغاء التخفيض عن المنتج «${product.name}» وإرجاع السعر الأصلي؟`)) return;
    setBusy(true);
    const { error } = await supabase.from('products').update({ sale_price: null, sale_starts_at: null, sale_ends_at: null }).eq('id', product.id);
    setBusy(false);
    if (error) { setNotice(`تعذر إلغاء العرض: ${error.message}`); return; }
    setNotice('تم إلغاء تخفيض المنتج وإرجاع سعره الأصلي.');
    await load(); onRefresh();
  }

  async function cancelAllProductOffers() {
    if (!allowed('manage_products')) { setNotice('لا تملك صلاحية إدارة المنتجات.'); return; }
    const count = products.filter(p => p.sale_price != null).length;
    if (!count) { setNotice('لا توجد تخفيضات على المنتجات لإلغائها.'); return; }
    if (!confirm(`سيتم إلغاء جميع تخفيضات المنتجات (${count}) وإرجاع أسعارها الأصلية. هل تريد المتابعة؟`)) return;
    setBusy(true);
    const { error } = await supabase.from('products').update({ sale_price: null, sale_starts_at: null, sale_ends_at: null }).not('sale_price', 'is', null);
    setBusy(false);
    if (error) { setNotice(`تعذر إلغاء جميع العروض: ${error.message}`); return; }
    setNotice('تم إلغاء جميع تخفيضات المنتجات بنجاح.');
    await load(); onRefresh();
  }

  async function updateStatus(o, status) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', o.id);
    setNotice(error?.message || 'تم تحديث حالة الطلب.');
    load();
  }

  async function saveSettings(e) {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    let logo_url = settings.logo_url || null;
    let hero_image_url = settings.hero_image_url || null;

    if (logoFile) {
  if (!primary) {
    setBusy(false);
    setNotice('رفع شعار المتجر متاح للمسؤول الأساسي فقط.');
    return;
  }

  const checkErr = validateImageFile(logoFile, ALLOWED_STORE_ASSET_TYPES);
  if (checkErr) {
    setBusy(false);
    setNotice(checkErr);
    return;
  }

  const ext = (logoFile.name.split('.').pop() || 'png').toLowerCase();
  const path = `logo-${crypto.randomUUID()}.${ext}`;

  const { error: upErr } = await supabase.storage
    .from('store-assets')
    .upload(path, logoFile, { upsert: false, contentType: logoFile.type });

  if (upErr) {
    setBusy(false);
    setNotice('تعذر رفع الشعار: ' + upErr.message);
    return;
  }

  logo_url = supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl;
}

if (heroImageFile) {
  if (!primary) {
    setBusy(false);
    setNotice('رفع صورة الواجهة الرئيسية متاح للمسؤول الأساسي فقط.');
    return;
  }

  const checkErr = validateImageFile(heroImageFile, ALLOWED_STORE_ASSET_TYPES);
  if (checkErr) {
    setBusy(false);
    setNotice(checkErr);
    return;
  }

  const ext = (heroImageFile.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `hero-${crypto.randomUUID()}.${ext}`;

  const { error: upErr } = await supabase.storage
    .from('store-assets')
    .upload(path, heroImageFile, { upsert: false, contentType: heroImageFile.type });

  if (upErr) {
    setBusy(false);
    setNotice('تعذر رفع صورة الواجهة: ' + upErr.message);
    return;
  }

  hero_image_url = supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl;

}
    const { error } = await supabase.from('store_settings').update({
      store_name: settings.store_name,
      phone: settings.phone,
      whatsapp_number: settings.whatsapp_number,
      store_address: settings.store_address,
      delivery_policy: settings.delivery_policy,
      return_policy: settings.return_policy,
      about_text: settings.about_text,
      contact_message: settings.contact_message,
      whatsapp_order_template: settings.whatsapp_order_template,
      contact_email: settings.contact_email,
      instagram_url: settings.instagram_url,
      facebook_url: settings.facebook_url,
      logo_url,
      hero_image_url,
      default_low_stock_threshold: Number(settings.default_low_stock_threshold ?? 5),
      updated_at: new Date().toISOString()
    }).eq('id', settings.id);

    setBusy(false);
    setLogoFile(null);
    setHeroImageFile(null);
    setNotice(error?.message || 'تم حفظ الإعدادات بنجاح.');
    load();
    onRefresh();
  }

  async function saveCategory(e) {
    e.preventDefault();
    if (!allowed('manage_categories')) { setNotice('⛔ لا تملك صلاحية إدارة الأقسام.'); return; }
    setBusy(true); setNotice('⏳ جارٍ حفظ القسم...');
    try {
      let image_url = categoryForm.image_url || editing?.image_url || null;
      if (categoryImageFile) {
        const checkErr = validateImageFile(categoryImageFile, ALLOWED_PRODUCT_TYPES);
        if (checkErr) throw new Error(checkErr);
        const ext = (categoryImageFile.name.split('.').pop() || 'png').toLowerCase();
        const path = `categories/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('product-images').upload(path, categoryImageFile, { upsert: false, contentType: categoryImageFile.type });
        if (uploadError) throw new Error(`تعذر رفع صورة القسم. تحقق من صلاحيات مخزن product-images: ${uploadError.message}`);
        image_url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      }
      const row = { ...categoryForm, name: categoryForm.name.trim(), image_url };
      const result = editing?.kind === 'category'
        ? await supabase.from('categories').update(row).eq('id', editing.id)
        : await supabase.from('categories').insert(row);
      if (result.error) throw result.error;
      setNotice('✅ تم حفظ القسم وصورته بنجاح.');
      setEditing(null); setCategoryImageFile(null);
      setCategoryForm({ name: '', description: '', is_active: true, image_url: '' });
      await load(); onRefresh();
    } catch (error) {
      console.error('Saving category failed:', error);
      setNotice(`❌ تعذر حفظ القسم: ${error?.message || 'حدث خطأ غير معروف'}`);
    } finally { setBusy(false); }
  }

  async function saveArea(e) {
    e.preventDefault();
    const row = { ...areaForm, delivery_fee: Number(areaForm.delivery_fee) };
    const { error } = editing?.kind === 'area'
      ? await supabase.from('delivery_areas').update(row).eq('id', editing.id)
      : await supabase.from('delivery_areas').insert(row);
    setNotice(error?.message || 'تم حفظ منطقة التوصيل.');
    setEditing(null);
    setAreaForm({ name: '', governorate: '', delivery_fee: '0', estimated_delivery: '', is_active: true });
    load();
    onRefresh();
  }

  async function saveCoupon(e) {
    e.preventDefault();
    if (!allowed('manage_coupons')) { setNotice('لا تملك صلاحية إدارة الكوبونات والعروض.'); return; }
    if (!couponForm.code.trim() || Number(couponForm.discount_value) <= 0) { setNotice('أدخل رمز الكوبون وقيمة خصم أكبر من صفر.'); return; }
    if (couponForm.starts_at && couponForm.expires_at && couponForm.expires_at < couponForm.starts_at) { setNotice('تاريخ انتهاء الكوبون يجب ألا يسبق تاريخ بدايته.'); return; }
    const row = {
      ...couponForm,
      discount_value: Number(couponForm.discount_value),
      minimum_order: Number(couponForm.minimum_order),
      usage_limit: couponForm.usage_limit ? Number(couponForm.usage_limit) : null,
      starts_at: couponForm.starts_at || null,
      expires_at: couponForm.expires_at || null
    };
    const { error } = await supabase.from('coupons').insert(row);
    if (error) { setNotice(`تعذر حفظ الكوبون: ${error.message}`); return; }
    setNotice('تمت إضافة الكوبون بنجاح.');
    setCouponForm({ code: '', discount_type: 'percentage', discount_value: '', minimum_order: '0', usage_limit: '', starts_at: '', expires_at: '', is_active: true });
    await load();
  }


  async function deleteCoupon(coupon) {
    if (!allowed('manage_coupons')) { setNotice('لا تملك صلاحية إدارة الكوبونات والعروض.'); return; }
    if (!confirm(`حذف الكوبون «${coupon.code}» نهائيًا؟`)) return;
    const { error } = await supabase.from('coupons').delete().eq('id', coupon.id);
    if (error) { setNotice(`تعذر حذف الكوبون: ${error.message}`); return; }
    setNotice('تم حذف الكوبون.'); await load();
  }

  async function deactivateAllCoupons() {
    if (!allowed('manage_coupons')) { setNotice('لا تملك صلاحية إدارة الكوبونات والعروض.'); return; }
    const count = coupons.filter(c => c.is_active).length;
    if (!count) { setNotice('لا توجد كوبونات نشطة لإيقافها.'); return; }
    if (!confirm(`سيتم إيقاف جميع الكوبونات النشطة (${count}) دون حذفها. هل تريد المتابعة؟`)) return;
    const { error } = await supabase.from('coupons').update({ is_active: false }).eq('is_active', true);
    if (error) { setNotice(`تعذر إيقاف الكوبونات: ${error.message}`); return; }
    setNotice('تم إيقاف جميع الكوبونات النشطة.'); await load();
  }

  async function addStaff(e) {
    e.preventDefault();
    if (!primary) { setNotice('إضافة الموظفين متاحة للمسؤول الأساسي فقط.'); return; }
    const fullName = staffForm.full_name.trim();
    const username = staffForm.username.trim();
    const email = staffForm.email.trim().toLowerCase();
    const password = staffForm.password;
    if (!fullName || !username || !email || !password) {
      setNotice('أكمل الاسم واسم المستخدم والبريد وكلمة المرور.');
      return;
    }
    if (username.length < 3 || username.length > 30) {
      setNotice('اسم المستخدم يجب أن يكون بين 3 و30 حرفًا.');
      return;
    }
    if (password.length < 8) {
      setNotice('كلمة المرور المؤقتة يجب ألا تقل عن 8 أحرف.');
      return;
    }

    setBusy(true);
    setNotice('جارٍ إنشاء حساب الموظف...');
    try {
      const { data, error } = await supabase.functions.invoke('create-staff', {
        body: {
          full_name: fullName,
          username,
          email,
          password,
          phone: staffForm.phone.trim() || undefined,
          role: staffForm.role,
          permissions: Array.isArray(staffForm.permissions) ? staffForm.permissions : []
        }
      });

      if (error) {
        let serverMessage = '';
        // FunctionsHttpError carries the actual Edge Function Response in context.
        try {
          const response = error.context;
          if (response && typeof response.clone === 'function') {
            const payload = await response.clone().json();
            serverMessage = payload?.error || payload?.message || payload?.msg || '';
          }
        } catch (_) {
          try {
            const response = error.context;
            if (response && typeof response.clone === 'function') {
              serverMessage = (await response.clone().text()).slice(0, 500);
            }
          } catch (_) { /* Keep the safe fallback below. */ }
        }
        const rawMessage = serverMessage || error.message || 'تعذر الاتصال بخدمة إنشاء الموظفين.';
        const friendly = /already registered|already exists|user already/i.test(rawMessage)
          ? 'هذا البريد الإلكتروني مستخدم بالفعل في حساب آخر.'
          : /username is already in use|duplicate key.*username/i.test(rawMessage)
            ? 'اسم المستخدم مستخدم بالفعل، اختر اسمًا آخر.'
            : /only the primary admin/i.test(rawMessage)
              ? 'هذه العملية متاحة للمسؤول الأساسي فقط.'
              : /invalid session|unauthorized/i.test(rawMessage)
                ? 'انتهت جلسة الإدارة. سجّل الدخول من جديد.'
                : `تعذر إنشاء حساب الموظف: ${rawMessage}`;
        throw new Error(friendly);
      }

      if (!data?.success) {
        throw new Error(data?.error || data?.message || 'لم تؤكد الخدمة إنشاء حساب الموظف.');
      }

      setStaffForm({ username: '', email: '', password: '', full_name: '', phone: '', role: 'employee', permissions: [] });
      setNotice('تم إنشاء حساب الموظف بنجاح.');
      await load();
    } catch (error) {
      console.error('Create staff failed:', error);
      setNotice(error?.message || 'تعذر إنشاء حساب الموظف.');
    } finally {
      setBusy(false);
    }
  }

  function toggleNewStaffPerm(permKey) {
    setStaffForm(f => {
      const exists = f.permissions.includes(permKey);
      return {
        ...f,
        permissions: exists ? f.permissions.filter(x => x !== permKey) : [...f.permissions, permKey]
      };
    });
  }

  async function toggleStaffActive(s) {
    if (!primary || s.is_primary_admin) return;
    const { error } = await supabase.rpc('set_staff_active', { p_staff_id: s.id, p_is_active: !s.is_active });
    setNotice(error?.message || 'تم تحديث حالة الموظف.');
    load();
  }

  async function moveStock(e) {
    e.preventDefault();
    setNotice('');

    if (!stockForm.product_id) {
      setNotice('اختر المنتج أولاً.');
      return;
    }
    const quantity = Number(stockForm.quantity);
    if (!Number.isInteger(quantity) || quantity === 0) {
      setNotice('أدخل كمية صحيحة لا تساوي صفرًا.');
      return;
    }
    if (!stockForm.reason.trim()) {
      setNotice('اكتب سبب حركة المخزون.');
      return;
    }

    // Keep the UI values aligned with the database function's accepted movement types.
    const movementType = stockForm.movement_type;
    try {
      const { data, error } = await supabase.rpc('manage_stock_movement', {
        p_product_id: stockForm.product_id,
        p_movement_type: movementType,
        p_quantity: quantity,
        p_reason: stockForm.reason.trim()
      });

      if (error) {
        const raw = error.message || '';
        const message = /ليس لديك صلاحية|permission/i.test(raw)
          ? 'عذرًا، ليس لديك صلاحية إدارة المخزون.'
          : /نوع حركة المخزون غير صحيح/i.test(raw)
            ? 'نوع حركة المخزون غير مدعوم. حدّث الصفحة وحاول مجددًا.'
            : /الكمية الجديدة لا يمكن أن تكون سالبة/i.test(raw)
              ? 'لا يمكن صرف كمية أكبر من المخزون المتوفر.'
              : /يجب كتابة سبب الحركة/i.test(raw)
                ? 'اكتب سبب حركة المخزون.'
                : `تعذر تسجيل حركة المخزون: ${raw || 'حدث خطأ غير معروف.'}`;
        setNotice(message);
        return;
      }

      if (!data?.success) {
        setNotice(data?.message || 'لم تؤكد قاعدة البيانات تسجيل حركة المخزون. لم يتم تفريغ الحقول.');
        return;
      }

      setStockForm({ product_id: '', movement_type: 'addition', quantity: '1', reason: '' });
      await load();
      setNotice('تم تسجيل حركة المخزون وتحديث الرصيد بنجاح.');
    } catch (err) {
      setNotice(`تعذر تسجيل حركة المخزون: ${err?.message || 'تحقق من الاتصال وحاول مجددًا.'}`);
    }
  }

  function openPermissionEditor(member) {
    const assigned = staffPerms
      .filter(x => (x.staff_id === member.id || x.user_id === member.user_id) && x.is_allowed)
      .map(x => x.permission_name);
    setPermissionEditor(member);
    setPermissionDraft(assigned);
  }

  function togglePermissionDraft(key) {
    setPermissionDraft(old => old.includes(key) ? old.filter(x => x !== key) : [...old, key]);
  }

  async function saveStaffPermissions() {
    if (!primary || !permissionEditor) return;
    setPermissionSaving(true);
    setNotice('');
    try {
      for (const permission of ALL_PERMISSIONS) {
        const { error } = await supabase.rpc('set_staff_permission', {
          p_staff_id: permissionEditor.id,
          p_permission_name: permission,
          p_is_allowed: permissionDraft.includes(permission)
        });
        if (error) throw error;
      }
      setNotice('تم حفظ صلاحيات الموظف بنجاح.');
      setPermissionEditor(null);
      await load();
    } catch (error) {
      setNotice(error?.message || 'تعذر حفظ الصلاحيات.');
    } finally {
      setPermissionSaving(false);
    }
  }

  async function applyTheme(theme) {
    if (!primary && !allowed('manage_settings')) { setNotice('لا تملك صلاحية تغيير تصميم المتجر.'); return; }
    const dbKey = theme.db_key || THEME_DB_KEYS[theme.theme_key] || theme.theme_key;
    setBusy(true);
    setNotice('');
    try {
      const { error: clearError } = await supabase.from('store_themes').update({ is_active: false }).neq('theme_key', dbKey);
      if (clearError) throw clearError;
      const { error: activateError } = await supabase.from('store_themes').update({ is_active: true }).eq('theme_key', dbKey);
      if (activateError) throw activateError;
      const selectedTheme = themes.find(x => x.theme_key === dbKey) || theme;
      try {
        localStorage.setItem('tw_store_theme', JSON.stringify({
          theme_key: THEME_UI_KEYS[dbKey] || dbKey,
          db_key: dbKey,
          background_type: selectedTheme.background_type || 'color',
          background_value: selectedTheme.background_value || '#f7f8f5'
        }));
      } catch (storageError) { console.warn('Could not cache selected theme:', storageError); }
      setNotice('تم تطبيق التصميم وحفظه.');
      await load();
      onRefresh();
    } catch (error) {
      setNotice(error?.message || 'تعذر تطبيق التصميم. تحقق من مفاتيح التصاميم في قاعدة البيانات.');
    } finally { setBusy(false); }
  }

  async function saveBackground(e) {
    e.preventDefault();
    if (!primary) { setNotice('⛔ تغيير خلفية المتجر متاح للمسؤول الأساسي فقط.'); return; }
    const theme = themes.find(t => t.is_active) || themes[0];
    if (!theme) { setNotice('⚠️ لا يوجد تصميم نشط لتغيير خلفيته.'); return; }
    setBusy(true); setNotice('⏳ جارٍ حفظ خلفية المتجر...');
    try {
      let background_value = theme.background_value || '#f7f8f5';
      if ((theme.background_type || 'color') === 'image' && backgroundFile) {
        const checkErr = validateImageFile(backgroundFile, ALLOWED_STORE_ASSET_TYPES);
        if (checkErr) throw new Error(checkErr);
        const ext = (backgroundFile.name.split('.').pop() || 'png').toLowerCase();
        const path = `background-${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from('store-assets').upload(path, backgroundFile, { upsert: false, contentType: backgroundFile.type });
        if (uploadError) throw new Error(`تعذر رفع صورة الخلفية: ${uploadError.message}`);
        background_value = supabase.storage.from('store-assets').getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from('store_themes').update({ background_type: theme.background_type || 'color', background_value }).eq('theme_key', theme.theme_key);
      if (error) throw error;
      try {
        localStorage.setItem('tw_store_theme', JSON.stringify({
          theme_key: THEME_UI_KEYS[theme.theme_key] || theme.theme_key,
          db_key: theme.theme_key,
          background_type: theme.background_type || 'color',
          background_value
        }));
      } catch (storageError) { console.warn('Could not cache saved background:', storageError); }
      setBackgroundFile(null); setNotice('✅ تم حفظ خلفية المتجر بنجاح.');
      await load(); onRefresh();
    } catch (error) {
      console.error('Saving store background failed:', error);
      setNotice(`❌ تعذر حفظ الخلفية: ${error?.message || 'حدث خطأ غير معروف'}`);
    } finally { setBusy(false); }
  }

  if (!supabaseConfigured) {
    return (
      <main className="container page-content">
        <h1>لوحة الإدارة</h1>
        <Notice type="warning" msg="أضف بيانات Supabase في ملف .env أولاً." />
      </main>
    );
  }

  if (!currentSession) {
    return (
      <main className="container page-content login-wrap">
        <form className="form-card login-card" onSubmit={loginNow}>
          <span className="eyebrow">منطقة محمية</span>
          <h1>تسجيل دخول الإدارة</h1>
          <p className="muted">الدخول باسم المستخدم وكلمة المرور المخصصين للموظف.</p>
          <label>اسم المستخدم<input required autoComplete="username" value={login.username} onChange={e => setLogin({ ...login, username: e.target.value })} /></label>
          <label>كلمة المرور<input type="password" required autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} /></label>
          {notice && <Notice type="error" msg={notice} />}
          <button className="primary-btn full" disabled={busy}>{busy ? 'جارٍ الدخول...' : 'تسجيل الدخول'}</button>
          <button type="button" className="back-link" onClick={onBack}>العودة للمتجر</button>
        </form>
      </main>
    );
  }

  const nav = [
    ['overview', 'الرئيسية', 'view_reports', LayoutDashboard],
    ['products', 'المنتجات', 'manage_products', Boxes],
    ['categories', 'الأقسام', 'manage_categories', Tag],
    ['orders', 'الطلبات', 'manage_orders', ClipboardList],
    ['customers', 'العملاء', 'manage_customers', Users],
    ['reviews', 'التقييمات', 'manage_reviews', Star],
    ['inventory', 'المخزون', 'manage_inventory', Package],
    ['areas', 'مناطق التوصيل', 'manage_settings', Truck],
    ['staff', 'الموظفون', 'manage_staff', Users],
    ['coupons', 'الكوبونات والعروض', 'manage_coupons', Ticket],
    ['reports', 'التقارير', 'view_reports', BarChart3],
    ['audit', 'سجل التدقيق', 'manage_settings', ShieldCheck],
    ['themes', 'التصاميم', 'manage_settings', Palette],
    ['settings', 'الإعدادات', 'manage_settings', Settings],
    ['account', 'حسابي', null, ShieldCheck]
  ];
  const visibleNav = nav.filter(([id, , perm]) => id === 'account' || primary || allowed(perm));

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const value = orders
      .filter(o => o.status === 'delivered' && (o.created_at || '').slice(0, 10) === key)
      .reduce((n, o) => n + Number(o.total_amount || 0), 0);
    return { label: d.toLocaleDateString('ar-YE', { weekday: 'short' }), value };
  });
  const maxDaily = Math.max(1, ...last7.map(x => x.value));

  return (
    <main className="admin-shell-wrap">
      <div className="admin-top-banner">
        <div className="container admin-banner-inner">
          <div className="admin-welcome">
            <span className="eyebrow">أهلاً وسهلاً، {profile?.full_name || profile?.username || currentSession.user.email}</span>
            <small>{primary ? 'المسؤول الأساسي' : (profile?.role || 'موظف')}</small>
          </div>
          <div className="admin-banner-title">
            <LayoutDashboard size={20} />
            <h1>لوحة التحكم</h1>
          </div>
          <div className="admin-banner-actions">
            <button className="outline-btn light-outline" onClick={onBack}>عرض المتجر</button>
            <button className="outline-btn light-outline" onClick={logout}><LogOut size={16} /> خروج</button>
          </div>
        </div>
      </div>

      <div className="container admin-page">
        {notice && <Notice msg={notice} />}

        <div className="admin-layout">
          <button
            type="button"
            className="admin-mobile-menu-toggle"
            aria-expanded={mobileAdminNavOpen}
            onClick={() => setMobileAdminNavOpen(open => !open)}
          >
            <Menu size={18} /> {mobileAdminNavOpen ? 'إخفاء أقسام الإدارة' : 'قائمة أقسام الإدارة'}
          </button>
          <aside className={`admin-sidebar ${mobileAdminNavOpen ? 'is-open' : ''}`}>
            <div className="sidebar-brand-box">
              <img src={settings?.logo_url || STORE_LOGO_PATH} alt="شعار المتجر" />
              <div>
                <strong>{settings?.store_name || 'متجر التوفير'}</strong>
                <small>لوحة تحكم احترافية</small>
              </div>
            </div>
            <div className="sidebar-links">
              {visibleNav.map(([id, label, , Icon]) => (
                <button key={id} className={tab === id ? 'active' : ''} onClick={() => { setTab(id); setMobileAdminNavOpen(false); }}>
                  <Icon size={17} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </aside>

          <section className="admin-main">
            {busy && <p className="muted">جارٍ تحديث البيانات...</p>}

            {tab === 'overview' && (
              <>
                {products.some(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold ?? settings?.default_low_stock_threshold ?? 5)) && (
                  <div className="notice warning">
                    <AlertCircle size={17} />
                    <span>تنبيه المخزون: {products.filter(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold ?? settings?.default_low_stock_threshold ?? 5)).length} منتج منخفض المخزون أو نافد.</span>
                  </div>
                )}

                <div className="stat-grid four-cols">
                  <div className="stat"><Package /><span>عدد المنتجات</span><b>{products.length}</b></div>
                  <div className="stat"><Users /><span>عدد العملاء</span><b>{customers.length || new Set(orders.map(o => o.customer_phone)).size}</b></div>
                  <div className="stat"><ClipboardList /><span>عدد الطلبات</span><b>{orders.length}</b></div>
                  <div className="stat"><BarChart3 /><span>إجمالي المبيعات</span><b>{money(orders.filter(o => o.status === 'delivered').reduce((n, o) => n + Number(o.total_amount || 0), 0))}</b></div>
                </div>

                <div className="dashboard-charts">
                  <div className="panel">
                    <h3>المبيعات خلال آخر 7 أيام</h3>
                    <div className="sales-bars">
                      {last7.map((d, i) => (
                        <div className="sales-bar" key={i}>
                          <b>{d.value ? money(d.value) : '—'}</b>
                          <span><i style={{ height: `${d.value / maxDaily * 100}%` }} /></span>
                          <small>{d.label}</small>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel">
                    <h3>حالات الطلبات</h3>
                    {['new', 'preparing', 'out_for_delivery', 'delivered'].map(stKey => (
                      <div className="list-row" key={stKey}>
                        <b>{statusLabels[stKey]}</b>
                        <span className="status">{orders.filter(o => o.status === stKey).length}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <h3>أحدث الطلبات</h3>
                  <OrdersTable orders={orders.slice(0, 8)} updateStatus={updateStatus} money={money} />
                </div>
              </>
            )}

            {tab === 'products' && (
              <>
                <form className="panel product-editor" onSubmit={saveProduct}>
                  <h3>{editing?.kind === 'product' ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h3>
                  <div className="form-grid">
                    <label>اسم المنتج<input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} /></label>
                    <label>السعر<input type="number" min="0" required value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} /></label>
                    <label>سعر التخفيض<input type="number" min="0" value={productForm.sale_price} onChange={e => setProductForm({ ...productForm, sale_price: e.target.value })} /></label>
                    <label>بداية العرض (اختياري)<input type="date" value={productForm.sale_starts_at} onChange={e => setProductForm({ ...productForm, sale_starts_at: e.target.value })} disabled={!productForm.sale_price} /></label>
                    <label>نهاية العرض (اختياري)<input type="date" value={productForm.sale_ends_at} onChange={e => setProductForm({ ...productForm, sale_ends_at: e.target.value })} disabled={!productForm.sale_price} /></label>
                    <label>المخزون<input type="number" min="0" required value={productForm.stock_quantity} onChange={e => setProductForm({ ...productForm, stock_quantity: e.target.value })} /></label>
                    <label>حد تنبيه هذا المنتج<input type="number" min="0" value={productForm.low_stock_threshold ?? 5} onChange={e => setProductForm({ ...productForm, low_stock_threshold: e.target.value })} /></label>
                    <label>التصنيف
                      <select value={productForm.category_id} onChange={e => setProductForm({ ...productForm, category_id: e.target.value })}>
                        <option value="">بدون تصنيف</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </label>
                    <label>رمز المنتج SKU<input value={productForm.sku} onChange={e => setProductForm({ ...productForm, sku: e.target.value })} /></label>
                    <label>صور المنتج (حد أقصى 5 ميجابايت)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={e => setImageFiles(Array.from(e.target.files || []))} /></label>
                  </div>
                  <label>وصف المنتج<textarea value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} /></label>
                  <div className="checks">
                    <label><input type="checkbox" checked={productForm.is_active} onChange={e => setProductForm({ ...productForm, is_active: e.target.checked })} /> ظاهر في المتجر</label>
                    <label><input type="checkbox" checked={productForm.is_featured} onChange={e => setProductForm({ ...productForm, is_featured: e.target.checked })} /> منتج مميز</label>
                  </div>
                  <button className="primary-btn" disabled={busy}>حفظ المنتج</button>
                  {editing?.kind === 'product' && <button type="button" className="outline-btn" onClick={() => setEditing(null)}>إلغاء</button>}
                </form>

                <div className="panel">
                  <div className="section-heading"><h3>قائمة المنتجات ({products.length})</h3><button type="button" className="outline-btn danger-text" onClick={cancelAllProductOffers} disabled={busy || !products.some(p => p.sale_price != null)}>إلغاء جميع التخفيضات</button></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>الإجراء</th></tr></thead>
                      <tbody>
                        {products.map(p => (
                          <tr key={p.id}>
                            <td>{p.name}</td>
                            <td>{money(productCurrentPrice(p))}</td>
                            <td>{p.stock_quantity}</td>
                            <td>{p.is_active ? 'نشط' : 'مخفي'}</td>
                            <td>
                              <button className="text-btn" onClick={() => editProduct(p)}>تعديل</button>
                              {p.sale_price != null && <button className="text-btn danger-text" onClick={() => cancelProductOffer(p)}>إلغاء التخفيض</button>}
                              <button className="text-btn danger-text" onClick={() => deleteProduct(p)}>حذف</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'categories' && (
              <>
                <form className="panel" onSubmit={saveCategory}>
                  <h3>{editing?.kind === 'category' ? 'تعديل التصنيف' : 'إدارة التصنيفات'}</h3>
                  <label>اسم التصنيف<input required value={categoryForm.name} onChange={e => setCategoryForm({ ...categoryForm, name: e.target.value })} /></label>
                  <label>الوصف<textarea value={categoryForm.description} onChange={e => setCategoryForm({ ...categoryForm, description: e.target.value })} /></label>
                  <label>صورة القسم<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => setCategoryImageFile(e.target.files?.[0] || null)} /></label>
                  {(categoryImageFile || categoryForm.image_url || editing?.image_url) && <img className="category-image-preview" src={categoryImageFile ? URL.createObjectURL(categoryImageFile) : (categoryForm.image_url || editing?.image_url)} alt="معاينة صورة القسم" />}
                  <button className="primary-btn" disabled={busy}>{editing?.kind === 'category' ? 'حفظ التعديل' : 'إضافة التصنيف'}</button>
                  {editing?.kind === 'category' && (
                    <button type="button" className="outline-btn" onClick={() => { setEditing(null); setCategoryForm({ name: '', description: '', is_active: true }); }}>
                      إلغاء
                    </button>
                  )}
                </form>
                <div className="panel">
                  {categories.map(c => (
                    <div className="list-row" key={c.id}>
                      <b>{c.name}</b>
                      <span>{c.is_active ? 'نشط' : 'مخفي'}</span>
                      <button className="text-btn" onClick={() => { setEditing({ ...c, kind: 'category' }); setCategoryForm({ name: c.name || '', description: c.description || '', is_active: c.is_active ?? true, image_url: c.image_url || '' }); setCategoryImageFile(null); }}>تعديل</button>
                      <button className="text-btn" onClick={async () => { const { error } = await supabase.from('categories').update({ is_active: !c.is_active }).eq('id', c.id); setNotice(error?.message || 'تم التحديث'); load(); onRefresh(); }}>تغيير الحالة</button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'orders' && (
              <div className="panel">
                <h3>إدارة الطلبات</h3>
                <OrdersTable orders={orders} updateStatus={updateStatus} money={money} />
              </div>
            )}

            {tab === 'staff' && (
              <>
                <form className="panel" onSubmit={addStaff}>
                  <h3>إضافة موظف جديد</h3>
                  <div className="form-grid">
                    <label>الاسم الكامل<input required value={staffForm.full_name} onChange={e => setStaffForm({ ...staffForm, full_name: e.target.value })} /></label>
                    <label>اسم المستخدم<input required value={staffForm.username} onChange={e => setStaffForm({ ...staffForm, username: e.target.value })} /></label>
                    <label>البريد الداخلي<input required type="email" value={staffForm.email} onChange={e => setStaffForm({ ...staffForm, email: e.target.value })} /></label>
                    <label>رقم الهاتف<input value={staffForm.phone} onChange={e => setStaffForm({ ...staffForm, phone: e.target.value })} /></label>
                    <label>كلمة المرور المؤقتة (8 أحرف فأكثر)<input required type="password" minLength="8" value={staffForm.password} onChange={e => setStaffForm({ ...staffForm, password: e.target.value })} /></label>
                    <label>الدور
                      <select value={staffForm.role} onChange={e => setStaffForm({ ...staffForm, role: e.target.value })}>
                        <option value="employee">موظف</option>
                        <option value="manager">مدير</option>
                      </select>
                    </label>
                  </div>
                  {primary && (
                    <div className="permission-grid">
                      {ALL_PERMISSIONS.map(k => (
                        <label key={k}>
                          <input type="checkbox" checked={staffForm.permissions.includes(k)} onChange={() => toggleNewStaffPerm(k)} />
                          {PERMISSION_LABELS[k] || k}
                        </label>
                      ))}
                    </div>
                  )}
                  <button className="primary-btn" disabled={!primary || busy}>إنشاء حساب الموظف</button>
                  {!primary && <p className="muted">إدارة الموظفين متاحة للمسؤول الأساسي فقط.</p>}
                </form>

                <div className="panel">
                  <h3>الموظفون والصلاحيات</h3>
                  {staff.map(s => (
                    <div className="staff-card" key={s.id}>
                      <div className="list-row">
                        <b>{s.full_name} ({s.username})</b>
                        <span>{s.role}{s.is_primary_admin ? ' — المسؤول الأساسي' : ''}</span>
                        <button className="outline-btn" disabled={!primary || s.is_primary_admin} onClick={() => toggleStaffActive(s)}>
                          {s.is_active ? 'تعطيل الدخول' : 'تفعيل الدخول'}
                        </button>
                      </div>
                      {primary && !s.is_primary_admin && (
                        <div className="staff-actions-row">
                          <span className="muted">الصلاحيات المفعلة: {staffPerms.filter(x => (x.staff_id === s.id || x.user_id === s.user_id) && x.is_allowed).length} من {ALL_PERMISSIONS.length}</span>
                          <button type="button" className="outline-btn" onClick={() => openPermissionEditor(s)}>تعديل الصلاحيات</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'reviews' && (
              <div className="panel">
                <h3>إدارة تقييمات العملاء</h3>
                <p className="muted">عرض التقييمات المسجلة في المتجر ومراجعتها.</p>
                {reviews.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>التاريخ</th><th>المنتج</th><th>العميل</th><th>التقييم</th><th>التعليق</th><th>الحالة</th></tr></thead>
                      <tbody>{reviews.map(r => (
                        <tr key={r.id}>
                          <td>{r.created_at ? new Date(r.created_at).toLocaleDateString('ar-YE') : '—'}</td>
                          <td>{products.find(p => p.id === r.product_id)?.name || r.product_name || '—'}</td>
                          <td>{r.customer_name || r.name || '—'}</td>
                          <td>{r.rating ?? '—'} / 5</td>
                          <td>{r.comment || r.review_text || '—'}</td>
                          <td>{r.is_approved === false ? 'بانتظار المراجعة' : r.is_approved === true ? 'معتمد' : 'مسجل'}<br /><button className="text-btn" onClick={async () => { const { error } = await supabase.from('reviews').update({ is_approved: r.is_approved !== true }).eq('id', r.id); setNotice(error ? `❌ تعذر تحديث التقييم: ${error.message}` : (r.is_approved === true ? '✅ تم إخفاء التقييم.' : '✅ تم اعتماد التقييم وإظهاره.')); await load(); }}> {r.is_approved === true ? 'إخفاء' : 'اعتماد'} </button></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <p className="muted">لا توجد تقييمات مسجلة حاليًا.</p>}
              </div>
            )}

            {tab === 'customers' && (
              <div className="panel">
                <h3>العملاء</h3>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>الاسم</th><th>الهاتف</th><th>المحافظة</th><th>المدينة</th><th>المنطقة</th><th>العنوان</th></tr></thead>
                    <tbody>
                      {customers.map(c => (
                        <tr key={c.id}>
                          <td>{c.full_name}</td>
                          <td>{c.phone}</td>
                          <td>{c.governorate}</td>
                          <td>{c.city}</td>
                          <td>{c.area}</td>
                          <td>{c.address}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'inventory' && (
              <div className="panel">
                <h3>المخزون</h3>
                <form className="stock-form" onSubmit={moveStock}>
                  <div className="form-grid">
                    <label>المنتج
                      <select required value={stockForm.product_id} onChange={e => setStockForm({ ...stockForm, product_id: e.target.value })}>
                        <option value="">اختر المنتج</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </label>
                    <label>نوع الحركة
                      <select value={stockForm.movement_type} onChange={e => setStockForm({ ...stockForm, movement_type: e.target.value })}>
                        <option value="addition">إضافة مخزون</option>
                        <option value="sale">صرف مخزون</option>
                        <option value="return">مرتجع إلى المخزون</option>
                        <option value="damage">تالف / خصم من المخزون</option>
                        <option value="adjustment">تسوية المخزون</option>
                      </select>
                    </label>
                    <label>الكمية<input type="number" min={stockForm.movement_type === 'adjustment' ? undefined : 1} required value={stockForm.quantity} onChange={e => setStockForm({ ...stockForm, quantity: e.target.value })} />{stockForm.movement_type === 'adjustment' && <small className="muted">أدخل الرصيد المراد تعديله كفرق: موجب للزيادة وسالب للنقص.</small>}</label>
                    <label>السبب<input required value={stockForm.reason} onChange={e => setStockForm({ ...stockForm, reason: e.target.value })} /></label>
                  </div>
                  <button className="primary-btn">تسجيل حركة المخزون</button>
                </form>

                <div className="table-wrap">
                  <table>
                    <thead><tr><th>المنتج</th><th>SKU</th><th>الكمية</th><th>حد التنبيه</th><th>الحالة</th></tr></thead>
                    <tbody>
                      {products.map(p => (
                        <tr key={p.id}>
                          <td>{p.name}</td>
                          <td>{p.sku || '—'}</td>
                          <td>{p.stock_quantity}</td>
                          <td>{p.low_stock_threshold ?? 5}</td>
                          <td>{Number(p.stock_quantity) <= Number(p.low_stock_threshold ?? 5) ? 'مخزون منخفض' : 'متوفر'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h3 className="section-subtitle">سجل حركة المخزون</h3>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>التاريخ</th><th>المنتج</th><th>نوع الحركة</th><th>الكمية</th><th>قبل الحركة</th><th>بعد الحركة</th><th>السبب</th><th>الموظف</th></tr></thead>
                    <tbody>
                      {stockMovements.map(m => (
                        <tr key={m.id}>
                          <td>{m.created_at ? new Date(m.created_at).toLocaleString('ar-YE') : '—'}</td>
                          <td>{products.find(p => p.id === m.product_id)?.name || m.product_id}</td>
                          <td>{({ addition: 'إضافة مخزون', sale: 'صرف / بيع', return: 'مرتجع', damage: 'تالف', adjustment: 'تسوية' })[m.movement_type] || m.movement_type || '—'}</td>
                          <td>{m.quantity ?? '—'}</td>
                          <td>{m.previous_stock ?? '—'}</td>
                          <td>{m.new_stock ?? '—'}</td>
                          <td>{m.reason || '—'}</td>
                          <td>{staff.find(x => x.user_id === m.created_by)?.full_name || staff.find(x => x.id === m.created_by)?.full_name || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!stockMovements.length && <p className="muted">لا توجد حركات مخزون مسجلة حتى الآن.</p>}
                </div>
              </div>
            )}

            {tab === 'areas' && (
              <>
                <form className="panel" onSubmit={saveArea}>
                  <h3>مناطق التوصيل ورسومها</h3>
                  <div className="form-grid">
                    <label>اسم المنطقة<input required value={areaForm.name} onChange={e => setAreaForm({ ...areaForm, name: e.target.value })} /></label>
                    <label>المحافظة<input value={areaForm.governorate} onChange={e => setAreaForm({ ...areaForm, governorate: e.target.value })} /></label>
                    <label>رسوم التوصيل<input type="number" min="0" required value={areaForm.delivery_fee} onChange={e => setAreaForm({ ...areaForm, delivery_fee: e.target.value })} /></label>
                    <label>مدة التوصيل<input value={areaForm.estimated_delivery} onChange={e => setAreaForm({ ...areaForm, estimated_delivery: e.target.value })} /></label>
                  </div>
                  <button className="primary-btn">إضافة منطقة</button>
                </form>
                <div className="panel">
                  {areas.map(a => (
                    <div className="list-row" key={a.id}>
                      <b>{a.name}</b>
                      <span>{money(a.delivery_fee)} — {a.estimated_delivery || 'المدة غير محددة'}</span>
                      <button className="text-btn" onClick={async () => { const { error } = await supabase.from('delivery_areas').update({ is_active: !a.is_active }).eq('id', a.id); setNotice(error?.message || 'تم التحديث'); load(); onRefresh(); }}>
                        {a.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'coupons' && (
              <>
                <form className="panel" onSubmit={saveCoupon}>
                  <h3>إضافة كوبون أو عرض</h3>
                  <div className="form-grid">
                    <label>رمز الكوبون<input required value={couponForm.code} onChange={e => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} /></label>
                    <label>نوع الخصم
                      <select value={couponForm.discount_type} onChange={e => setCouponForm({ ...couponForm, discount_type: e.target.value })}>
                        <option value="percentage">نسبة مئوية</option>
                        <option value="fixed">مبلغ ثابت</option>
                      </select>
                    </label>
                    <label>قيمة الخصم<input type="number" min="0" required value={couponForm.discount_value} onChange={e => setCouponForm({ ...couponForm, discount_value: e.target.value })} /></label>
                    <label>الحد الأدنى للطلب<input type="number" min="0" value={couponForm.minimum_order} onChange={e => setCouponForm({ ...couponForm, minimum_order: e.target.value })} /></label>
                    <label>حد الاستخدام<input type="number" min="1" value={couponForm.usage_limit} onChange={e => setCouponForm({ ...couponForm, usage_limit: e.target.value })} /></label>
                    <label>تاريخ بداية الكوبون<input type="date" value={couponForm.starts_at} onChange={e => setCouponForm({ ...couponForm, starts_at: e.target.value })} /></label>
                    <label>تاريخ انتهاء الكوبون<input type="date" value={couponForm.expires_at} onChange={e => setCouponForm({ ...couponForm, expires_at: e.target.value })} /></label>
                  </div>
                  <button className="primary-btn">حفظ الكوبون</button>
                </form>
                <div className="panel">
                  <div className="section-heading"><h3>الكوبونات والعروض ({coupons.length})</h3><button type="button" className="outline-btn danger-text" onClick={deactivateAllCoupons} disabled={!coupons.some(c => c.is_active)}>إيقاف جميع الكوبونات</button></div>
                  {coupons.map(c => (
                    <div className="list-row" key={c.id}>
                      <b>{c.code}</b>
                      <span>{c.discount_type === 'percentage' ? `${c.discount_value}%` : money(c.discount_value)}</span>
                      <span>{c.is_active ? 'نشط' : 'متوقف'}</span>
                      <button className="text-btn" onClick={async () => { const { error } = await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id); setNotice(error?.message || 'تم التحديث'); await load(); }}>
                        {c.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                      <button className="text-btn danger-text" onClick={() => deleteCoupon(c)}>حذف</button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === 'reports' && (
              <div className="panel">
                <h3>تقارير المبيعات والطلبات</h3>
                <div className="stat-grid">
                  <div className="stat"><span>إجمالي المبيعات المسلمة</span><b>{money(orders.filter(o => o.status === 'delivered').reduce((n, o) => n + Number(o.total_amount || 0), 0))}</b></div>
                  <div className="stat"><span>طلبات قيد التنفيذ</span><b>{orders.filter(o => !['delivered', 'cancelled'].includes(o.status)).length}</b></div>
                  <div className="stat"><span>طلبات ملغاة</span><b>{orders.filter(o => o.status === 'cancelled').length}</b></div>
                </div>
                <h4>ملخص الطلبات حسب الحالة</h4>
                {Object.entries(statusLabels).map(([k, v]) => (
                  <div className="report-row" key={k}>
                    <span>{v}</span>
                    <div><i style={{ width: `${orders.length ? orders.filter(o => o.status === k).length / orders.length * 100 : 0}%` }} /></div>
                    <b>{orders.filter(o => o.status === k).length}</b>
                  </div>
                ))}
              </div>
            )}

            {tab === 'themes' && (
              <div className="panel">
                <h3>معاينة تصاميم المتجر الخمسة</h3>
                <div className="theme-grid">
                  {themeDefaults.map(t => {
                    const saved = themes.find(x => x.theme_key === t.db_key) || t;
                    return (
                      <div className={`theme-card theme-preview-${t.theme_key}`} key={t.theme_key}>
                        <div className="theme-swatch"><span /><span /><span /></div>
                        <b>{t.name}</b>
                        <p>{t.description}</p>
                        <button className="primary-btn" onClick={() => applyTheme(saved)}>معاينة وتطبيق</button>
                      </div>
                    );
                  })}
                </div>
                <form className="theme-background" onSubmit={saveBackground}>
                  <h4>خلفية التصميم النشط</h4>
                  <label>نوع الخلفية
                    <select value={themes.find(t => t.is_active)?.background_type || 'color'} onChange={e => setThemes(old => old.map(t => t.is_active ? { ...t, background_type: e.target.value } : t))}>
                      <option value="color">لون</option>
                      <option value="image">رابط صورة</option>
                    </select>
                  </label>
                  {(themes.find(t => t.is_active)?.background_type || 'color') === 'color' ? (
                    <label>اختر لون الخلفية<input type="color" className="background-color-picker" value={/^#[0-9a-f]{6}$/i.test(themes.find(t => t.is_active)?.background_value || '') ? themes.find(t => t.is_active).background_value : '#f7f8f5'} onChange={e => setThemes(old => old.map(t => t.is_active ? { ...t, background_value: e.target.value } : t))} /></label>
                  ) : (
                    <><label>اختر صورة من جهازك<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => setBackgroundFile(e.target.files?.[0] || null)} /></label><label>أو رابط صورة<input value={themes.find(t => t.is_active)?.background_value || ''} onChange={e => setThemes(old => old.map(t => t.is_active ? { ...t, background_value: e.target.value } : t))} /></label></>
                  )}
                  <button className="primary-btn" disabled={busy}>حفظ الخلفية</button>
                </form>
              </div>
            )}

            {tab === 'account' && (
              <div className="panel account-password-panel">
                <h3>إعدادات حسابي</h3>
                <p className="muted">يمكنك تغيير كلمة مرور حسابك الشخصي فقط. لا يمكنك تغيير كلمات مرور بقية المستخدمين.</p>
                <form onSubmit={changeOwnPassword}>
                  <div className="form-grid">
                    <label>كلمة المرور الجديدة
                      <input type="password" autoComplete="new-password" minLength={8} required value={passwordForm.next} onChange={e => setPasswordForm(f => ({ ...f, next: e.target.value }))} />
                    </label>
                    <label>تأكيد كلمة المرور الجديدة
                      <input type="password" autoComplete="new-password" minLength={8} required value={passwordForm.confirm} onChange={e => setPasswordForm(f => ({ ...f, confirm: e.target.value }))} />
                    </label>
                  </div>
                  <button className="primary-btn" disabled={passwordBusy}>{passwordBusy ? 'جارٍ تغيير كلمة المرور...' : 'حفظ كلمة المرور الجديدة'}</button>
                </form>
              </div>
            )}

            {tab === 'settings' && (
              <div className="panel">
                {settings ? (
                  <form onSubmit={saveSettings}>
                    <h3>إعدادات المتجر</h3>
                    <div className="form-grid">
                      {[
                        ['store_name', 'اسم المتجر'],
                        ['phone', 'رقم الهاتف'],
                        ['whatsapp_number', 'رقم واتساب الدولي بدون +'],
                        ['store_address', 'عنوان المتجر'],
                        ['contact_email', 'البريد الإلكتروني'],
                        ['instagram_url', 'رابط إنستغرام'],
                        ['facebook_url', 'رابط فيسبوك']
                      ].map(([k, l]) => (
                        <label key={k}>{l}<input value={settings[k] || ''} onChange={e => setSettings({ ...settings, [k]: e.target.value })} /></label>
                      ))}
                      {primary && (
                        

  <>
    <label>شعار المتجر (حد أقصى 5 ميجابايت — صور فقط)
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={e => setLogoFile(e.target.files?.[0] || null)}
      />
    </label>

    <label>صورة الخضار في الواجهة الرئيسية
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={e => setHeroImageFile(e.target.files?.[0] || null)}
      />
    </label>
  </>
)}

                      
                    </div>
                    <label>نبذة من نحن<textarea value={settings.about_text || ''} onChange={e => setSettings({ ...settings, about_text: e.target.value })} /></label>
                    <label>رسالة صفحة اتصل بنا<textarea value={settings.contact_message || ''} onChange={e => setSettings({ ...settings, contact_message: e.target.value })} /></label>
                    <label>قالب رسالة تأكيد واتساب (المتغيرات: {'{order_number}'} و{'{customer_name}'} و{'{customer_phone}'} و{'{items}'} و{'{address}'} و{'{location_url}'} و{'{subtotal}'} و{'{delivery_fee}'} و{'{total}'})<textarea value={settings.whatsapp_order_template || ''} onChange={e => setSettings({ ...settings, whatsapp_order_template: e.target.value })} /></label>
                    <label>حد التنبيه الافتراضي للمخزون<input type="number" min="0" value={settings.default_low_stock_threshold ?? 5} onChange={e => setSettings({ ...settings, default_low_stock_threshold: e.target.value })} /></label>
                    <label>سياسة التوصيل<textarea value={settings.delivery_policy || ''} onChange={e => setSettings({ ...settings, delivery_policy: e.target.value })} /></label>
                    <label>سياسة الاستبدال والاسترجاع<textarea value={settings.return_policy || ''} onChange={e => setSettings({ ...settings, return_policy: e.target.value })} /></label>
                    <button className="primary-btn" disabled={busy}>حفظ الإعدادات</button>
                  </form>
                ) : <p>جارٍ تحميل الإعدادات...</p>}
              </div>
            )}

            {permissionEditor && (
              <div className="permission-modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget && !permissionSaving) setPermissionEditor(null); }}>
                <section className="permission-modal panel" role="dialog" aria-modal="true" aria-label="تعديل صلاحيات الموظف">
                  <div className="permission-modal-heading">
                    <div><h3>تعديل صلاحيات الموظف</h3><p className="muted">{permissionEditor.full_name} — {permissionEditor.username}</p></div>
                    <button type="button" className="outline-btn" disabled={permissionSaving} onClick={() => setPermissionEditor(null)}>إغلاق</button>
                  </div>
                  <div className="permission-editor-list">
                    {ALL_PERMISSIONS.map(key => (
                      <label key={key} className="permission-editor-item">
                        <input type="checkbox" checked={permissionDraft.includes(key)} onChange={() => togglePermissionDraft(key)} />
                        <span>{PERMISSION_LABELS[key]}</span>
                      </label>
                    ))}
                  </div>
                  <div className="permission-modal-actions">
                    <button type="button" className="outline-btn" disabled={permissionSaving} onClick={() => setPermissionDraft([...ALL_PERMISSIONS])}>تحديد الكل</button>
                    <button type="button" className="outline-btn" disabled={permissionSaving} onClick={() => setPermissionDraft([])}>إلغاء الكل</button>
                    <button type="button" className="primary-btn" disabled={permissionSaving} onClick={saveStaffPermissions}>{permissionSaving ? 'جارٍ الحفظ...' : 'حفظ الصلاحيات'}</button>
                  </div>
                </section>
              </div>
            )}

            {tab === 'audit' && (
              <div className="panel">
                <h3>سجل التدقيق</h3>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>الجدول</th><th>التفاصيل</th></tr></thead>
                    <tbody>
                      {audit.map(a => (
                        <tr key={a.id}>
                          <td>{new Date(a.created_at).toLocaleString('ar-YE')}</td>
                          <td>{staff.find(x => x.user_id === a.user_id)?.full_name || staff.find(x => x.id === a.user_id)?.full_name || 'مستخدم غير معروف'}</td>
                          <td>{a.action}</td>
                          <td>{a.table_name}</td>
                          <td>{JSON.stringify(a.details || {})}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
        <div className="developer-credit">تنفيذ: محمد طارق الزراري</div>
      </div>
    </main>
  );
}

function OrdersTable({ orders, updateStatus, money = n => formatMoney(n, 'YER') }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>رقم الطلب</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>الحالة</th><th>تحديث الحالة</th></tr></thead>
        <tbody>
          {orders.map(o => (
            <tr key={o.id}>
              <td>#{o.order_number}</td>
              <td>{o.customer_name}</td>
              <td>{o.customer_phone}</td>
              <td>{money(o.total_amount)}</td>
              <td><span className="status">{statusLabels[o.status] || o.status}</span></td>
              <td>
                <select value={o.status} onChange={e => updateStatus(o, e.target.value)}>
                  {Object.entries(statusLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!orders.length && <p className="muted">لا توجد طلبات حتى الآن.</p>}
    </div>
  );
}

// يعرض أخطاء React غير المعالجة بدلاً من ترك الصفحة بيضاء.
class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null, runtimeErrors: [] };
    this.handleWindowError = this.handleWindowError.bind(this);
    this.handleUnhandledRejection = this.handleUnhandledRejection.bind(this);
  }
  componentDidMount() {
    window.addEventListener('error', this.handleWindowError);
    window.addEventListener('unhandledrejection', this.handleUnhandledRejection);
  }
  componentWillUnmount() {
    window.removeEventListener('error', this.handleWindowError);
    window.removeEventListener('unhandledrejection', this.handleUnhandledRejection);
  }
  componentDidCatch(error, info) {
    this.setState({ error, info: info?.componentStack || '' });
    console.error('Storefront React render error:', error, info);
  }
  handleWindowError(event) {
    const message = event?.message || event?.error?.message || 'خطأ JavaScript غير معروف';
    this.setState(state => ({ runtimeErrors: [...state.runtimeErrors, { message, detail: event?.error?.stack || `${event?.filename || ''}:${event?.lineno || ''}:${event?.colno || ''}` }].slice(-5) }));
  }
  handleUnhandledRejection(event) {
    const reason = event?.reason;
    const message = reason?.message || String(reason || 'رفض Promise غير معروف');
    this.setState(state => ({ runtimeErrors: [...state.runtimeErrors, { message, detail: reason?.stack || '' }].slice(-5) }));
  }
  render() {
    if (this.state.error) {
      return <div className="runtime-error-screen" dir="rtl">
        <h1>تعذر عرض الصفحة</h1>
        <p>تم التقاط خطأ أثناء عرض واجهة المتجر أو لوحة الإدارة:</p>
        <pre>{this.state.error.message || String(this.state.error)}</pre>
        <details open><summary>تفاصيل الخطأ ومكان حدوثه</summary><pre>{this.state.error.stack || 'لا يتوفر stack trace'}\n{this.state.info}</pre></details>
        <button type="button" onClick={() => window.location.reload()}>إعادة تحميل الصفحة</button>
      </div>;
    }
    return <React.Fragment>
      {this.props.children}
      {this.state.runtimeErrors.length > 0 && <div className="runtime-error-toast" dir="rtl">
        <strong>تم رصد خطأ JavaScript</strong>
        {this.state.runtimeErrors.map((item, index) => <details key={index}><summary>{item.message}</summary><pre>{item.detail || 'لا توجد تفاصيل إضافية'}</pre></details>)}
        <button type="button" onClick={() => this.setState({ runtimeErrors: [] })}>إخفاء سجل الأخطاء</button>
      </div>}
    </React.Fragment>;
  }
}

export default function App() {
  return <AppErrorBoundary><StoreApp /></AppErrorBoundary>;
}
