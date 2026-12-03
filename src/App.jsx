import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag, Search, Menu, X, Plus, Minus, Trash2, ArrowRight,
  Package, LayoutDashboard, LogOut, Boxes, ClipboardList, Settings,
  ImagePlus, CheckCircle2, AlertCircle, Phone, MapPin, MessageCircle
} from 'lucide-react';
import { supabase, supabaseConfigured } from './supabase';

const money = n => `${Number(n || 0).toLocaleString('ar-YE')} ر.ي`;
const imageFallback = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=900';

function Notice({msg, type='info'}) {
  if (!msg) return null;
  return <div className={`notice ${type}`}><AlertCircle size={17}/>{msg}</div>;
}

export default function App() {
  const [page,setPage] = useState('home');
  const [products,setProducts] = useState([]);
  const [categories,setCategories] = useState([]);
  const [settings,setSettings] = useState({store_name:'متجر التوفير',currency:'YER'});
  const [cart,setCart] = useState([]);
  const [search,setSearch] = useState('');
  const [category,setCategory] = useState('all');
  const [loading,setLoading] = useState(true);
  const [message,setMessage] = useState('');
  const [mobileMenu,setMobileMenu] = useState(false);
  const [session,setSession] = useState(null);

  async function loadStore() {
    if (!supabaseConfigured) { setLoading(false); return; }
    setLoading(true);
    const [p,c,s] = await Promise.all([
      supabase.from('products').select('*').eq('is_active',true).order('created_at',{ascending:false}),
      supabase.from('categories').select('*').eq('is_active',true).order('name'),
      supabase.from('store_settings').select('*').limit(1).maybeSingle()
    ]);
    if (p.error) setMessage('تعذر تحميل المنتجات: '+p.error.message);
    else setProducts(p.data || []);
    if (!c.error) setCategories(c.data || []);
    if (!s.error && s.data) setSettings(s.data);
    setLoading(false);
  }

  useEffect(() => {
    loadStore();
    if (!supabaseConfigured) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  const visibleProducts = useMemo(()=>products.filter(p =>
    (category==='all' || p.category_id===category) &&
    (p.name || '').toLowerCase().includes(search.toLowerCase())
  ),[products,category,search]);

  const addToCart = p => setCart(old => {
    const found=old.find(x=>x.id===p.id);
    if (found) return old.map(x=>x.id===p.id?{...x,qty:Math.min(x.qty+1,Number(p.stock_quantity)||99)}:x);
    return [...old,{...p,qty:1}];
  });
  const changeQty=(id,delta)=>setCart(old=>old.map(x=>x.id===id?{...x,qty:Math.max(1,Math.min(x.qty+delta,Number(x.stock_quantity)||99))}:x));
  const removeItem=id=>setCart(old=>old.filter(x=>x.id!==id));
  const subtotal=cart.reduce((n,x)=>n+(Number(x.sale_price ?? x.price)*x.qty),0);

  function go(p) {setPage(p);setMobileMenu(false);setMessage('');window.scrollTo(0,0);}

  return <div className="app-shell">
    <header className="topbar">
      <button className="icon-btn mobile-only" onClick={()=>setMobileMenu(!mobileMenu)} aria-label="القائمة">{mobileMenu?<X/>:<Menu/>}</button>
      <button className="brand" onClick={()=>go('home')}><span className="brand-mark"><ShoppingBag/></span><span>{settings.store_name || 'متجر التوفير'}<small>تسوق بذكاء ووفر أكثر</small></span></button>
      <nav className={mobileMenu?'nav open':'nav'}>
        <button className={page==='home'?'active':''} onClick={()=>go('home')}>الرئيسية</button>
        <button onClick={()=>go('home')}>المنتجات</button>
        <button onClick={()=>go('cart')}>سلة المشتريات</button>
      </nav>
      <div className="header-actions">
        <button className="cart-button" onClick={()=>go('cart')}><ShoppingBag size={19}/> السلة <b>{cart.reduce((n,x)=>n+x.qty,0)}</b></button>
        <button className="admin-link" onClick={()=>go('admin')}>الإدارة</button>
      </div>
    </header>

    {!supabaseConfigured && <main className="container"><Notice type="warning" msg="اربط المشروع بقاعدة Supabase أولاً: انسخ ملف .env.example إلى .env وضع رابط المشروع ومفتاح anon فقط."/></main>}
    {message && <div className="container"><Notice msg={message}/></div>}

    {page==='home' && <main>
      <section className="hero container">
        <div className="hero-copy"><span className="eyebrow">مرحباً بك في متجر التوفير</span><h1>كل ما تحتاجه،<br/><em>بسعر يوفر عليك</em></h1><p>اكتشف منتجاتنا وتسوق بسهولة، وسنساعدك في توصيل طلبك إلى باب منزلك.</p><button className="primary-btn" onClick={()=>document.getElementById('products')?.scrollIntoView({behavior:'smooth'})}>تصفح المنتجات <ArrowRight size={18}/></button></div>
        <div className="hero-art"><div className="hero-circle"></div><img src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=900" alt="منتجات متنوعة"/></div>
      </section>
      <section className="container product-section" id="products">
        <div className="section-heading"><div><span className="eyebrow">اختياراتنا</span><h2>تسوق المنتجات</h2></div><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث عن منتج..."/></div></div>
        <div className="category-row"><button className={category==='all'?'selected':''} onClick={()=>setCategory('all')}>الكل</button>{categories.map(c=><button key={c.id} className={category===c.id?'selected':''} onClick={()=>setCategory(c.id)}>{c.name}</button>)}</div>
        {loading?<div className="empty-state">جارٍ تحميل المنتجات...</div>:visibleProducts.length===0?<div className="empty-state"><Package size={35}/><h3>لا توجد منتجات حالياً</h3><p>ستظهر المنتجات هنا عندما تضيفها من لوحة الإدارة.</p></div>:
        <div className="product-grid">{visibleProducts.map(p=><article className="product-card" key={p.id}><div className="product-image"><img src={p.image_url || (Array.isArray(p.images)&&p.images[0]) || imageFallback} alt={p.name}/>{p.is_featured&&<span className="tag">مميز</span>}</div><div className="product-info"><h3>{p.name}</h3><p>{p.description || 'منتج متوفر لدينا.'}</p><div className="product-bottom"><strong>{money(p.sale_price ?? p.price)}</strong><button className="add-btn" onClick={()=>addToCart(p)} disabled={Number(p.stock_quantity)<=0}><Plus size={17}/> أضف للسلة</button></div></div></article>)}</div>}
      </section>
    </main>}

    {page==='cart' && <main className="container page-content"><button className="back-link" onClick={()=>go('home')}><ArrowRight size={17}/> متابعة التسوق</button><h1>سلة المشتريات</h1>{cart.length===0?<div className="empty-state"><ShoppingBag size={38}/><h3>سلتك فارغة</h3><button className="primary-btn" onClick={()=>go('home')}>تصفح المنتجات</button></div>:<div className="cart-layout"><div className="cart-items">{cart.map(x=><div className="cart-item" key={x.id}><img src={x.image_url||imageFallback}/><div className="cart-item-main"><h3>{x.name}</h3><b>{money(x.sale_price??x.price)}</b><div className="qty"><button onClick={()=>changeQty(x.id,-1)}><Minus size={14}/></button><span>{x.qty}</span><button onClick={()=>changeQty(x.id,1)}><Plus size={14}/></button></div></div><button className="delete-btn" onClick={()=>removeItem(x.id)}><Trash2 size={18}/></button></div>)}</div><aside className="summary"><h3>ملخص الطلب</h3><div><span>المجموع الفرعي</span><b>{money(subtotal)}</b></div><div><span>التوصيل</span><span>يحدد حسب المنطقة</span></div><hr/><div className="total"><span>الإجمالي قبل التوصيل</span><b>{money(subtotal)}</b></div><button className="primary-btn full" onClick={()=>go('checkout')}>إتمام الطلب</button></aside></div>}</main>}

    {page==='checkout' && <Checkout cart={cart} subtotal={subtotal} settings={settings} onBack={()=>go('cart')} onDone={()=>{setCart([]);go('home');setMessage('تم إرسال طلبك بنجاح. سنتواصل معك لتأكيده.')}}/>}
    {page==='admin' && <Admin session={session} onBack={()=>go('home')} onRefresh={loadStore}/>}
    <footer><div className="container footer-inner"><div className="brand footer-brand"><span className="brand-mark"><ShoppingBag/></span><span>{settings.store_name || 'متجر التوفير'}<small>تسوق بذكاء ووفر أكثر</small></span></div><p>© {new Date().getFullYear()} متجر التوفير. جميع الحقوق محفوظة.</p><span>تنفيذ: محمد طارق الزراري</span></div></footer>
  </div>;
}

function Checkout({cart,subtotal,settings,onBack,onDone}) {
  const [form,setForm]=useState({customer_name:'',customer_phone:'',governorate:'',city:'',area:'',address:'',location_url:''});
  const [areas,setAreas]=useState([]); const [areaId,setAreaId]=useState(''); const [busy,setBusy]=useState(false); const [err,setErr]=useState('');
  useEffect(()=>{if(supabaseConfigured)supabase.from('delivery_areas').select('*').eq('is_active',true).order('name').then(({data})=>setAreas(data||[]));},[]);
  const chosen=areas.find(a=>a.id===areaId); const fee=Number(chosen?.delivery_fee||0);
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  async function submit(e){
    e.preventDefault();setErr('');
    if(!supabaseConfigured){setErr('اربط Supabase أولاً.');return;}
    if(!form.customer_name.trim()||!form.customer_phone.trim()||!form.address.trim()){setErr('أكمل الاسم ورقم الهاتف والعنوان التفصيلي.');return;}
    if(!chosen){setErr('اختر منطقة التوصيل حتى يتم احتساب الرسوم.');return;}
    setBusy(true);
    // الطلب يرسل إلى Edge Function آمنة؛ لا ننشئ الطلب مباشرة من المتصفح حتى لا يعبث العميل بالأسعار أو المخزون.
    const {data,error}=await supabase.functions.invoke('create-order',{body:{
      customer:{...form},delivery_area_id:areaId,
      items:cart.map(x=>({product_id:x.id,quantity:x.qty}))
    }});
    setBusy(false);
    if(error||!data?.success){setErr(data?.message||error?.message||'تعذر إرسال الطلب.');return;}
    const lines=cart.map(x=>`• ${x.name} × ${x.qty}`).join('%0A');
    const msg=encodeURIComponent(`طلب جديد رقم ${data.order_number}%0Aالاسم: ${form.customer_name}%0Aالهاتف: ${form.customer_phone}%0Aالعنوان: ${form.governorate} - ${form.city} - ${form.area} - ${form.address}%0A${decodeURIComponent(lines)}%0Aالإجمالي: ${money(data.total_amount)}`);
    const wa=(settings.whatsapp_number||'').replace(/[^\d]/g,'');
    if(wa) window.open(`https://wa.me/${wa}?text=${msg}`,'_blank');
    onDone();
  }
  return <main className="container page-content"><button className="back-link" onClick={onBack}><ArrowRight size={17}/> العودة للسلة</button><h1>بيانات التوصيل</h1><div className="checkout-layout"><form className="form-card" onSubmit={submit}><h3>معلومات العميل</h3>{[['customer_name','الاسم الكامل','text'],['customer_phone','رقم الهاتف','tel'],['governorate','المحافظة','text'],['city','المدينة','text'],['area','المنطقة / الحي','text'],['address','العنوان التفصيلي','textarea'],['location_url','رابط موقعك على الخريطة (اختياري)','url']].map(([k,label,type])=><label key={k}>{label}{type==='textarea'?<textarea value={form[k]} onChange={e=>set(k,e.target.value)} required/>:<input type={type} value={form[k]} onChange={e=>set(k,e.target.value)} required={['customer_name','customer_phone'].includes(k)}/>}</label>)}<label>منطقة التوصيل<select value={areaId} onChange={e=>setAreaId(e.target.value)}><option value="">اختر المنطقة</option>{areas.map(a=><option key={a.id} value={a.id}>{a.name} — {money(a.delivery_fee)}</option>)}</select></label><p className="muted">طريقة الدفع: الدفع عند الاستلام</p>{err&&<Notice type="error" msg={err}/>}<button className="primary-btn full" disabled={busy}>{busy?'جارٍ إرسال الطلب...':'تأكيد الطلب'}</button></form><aside className="summary"><h3>ملخص طلبك</h3>{cart.map(x=><div key={x.id}><span>{x.name} × {x.qty}</span><b>{money((x.sale_price??x.price)*x.qty)}</b></div>)}<hr/><div><span>المجموع الفرعي</span><b>{money(subtotal)}</b></div><div><span>رسوم التوصيل</span><b>{money(fee)}</b></div><div className="total"><span>الإجمالي التقديري</span><b>{money(subtotal+fee)}</b></div><small className="muted">سيتم التحقق من الأسعار والمخزون ورسوم التوصيل على الخادم قبل اعتماد الطلب.</small></aside></div></main>;
}

function Admin({session,onBack,onRefresh}) {
  const [login,setLogin]=useState({email:'',password:''});const [tab,setTab]=useState('overview');
  const [products,setProducts]=useState([]);const [categories,setCategories]=useState([]);const [orders,setOrders]=useState([]);const [settings,setSettings]=useState(null);
  const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [editing,setEditing]=useState(null);
  const [productForm,setProductForm]=useState({name:'',description:'',price:'',sale_price:'',stock_quantity:'0',category_id:'',is_active:true,is_featured:false});
  const [imageFile,setImageFile]=useState(null);
  const [currentSession,setCurrentSession]=useState(session);
  useEffect(()=>{if(supabaseConfigured)supabase.auth.getSession().then(({data})=>setCurrentSession(data.session));},[]);
  async function loginNow(e){e.preventDefault();setBusy(true);const {error}=await supabase.auth.signInWithPassword(login);setBusy(false);if(error)setNotice(error.message);else{const {data}=await supabase.auth.getSession();setCurrentSession(data.session);}}
  async function logout(){await supabase.auth.signOut();setCurrentSession(null);}
  async function load(){
    if(!currentSession)return;
    const [p,c,o,s]=await Promise.all([
      supabase.from('products').select('*').order('created_at',{ascending:false}),
      supabase.from('categories').select('*').order('name'),
      supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(100),
      supabase.from('store_settings').select('*').limit(1).maybeSingle()
    ]);
    if(p.error)setNotice(p.error.message);else setProducts(p.data||[]);
    if(!c.error)setCategories(c.data||[]);if(!o.error)setOrders(o.data||[]);if(!s.error)setSettings(s.data);
  }
  useEffect(()=>{load();},[currentSession]);
  async function saveProduct(e){
    e.preventDefault();setBusy(true);setNotice('');
    let image_url=editing?.image_url||null;
    if(imageFile){
      const ext=imageFile.name.split('.').pop().toLowerCase();const path=`${crypto.randomUUID()}.${ext}`;
      const {error:upErr}=await supabase.storage.from('product-images').upload(path,imageFile,{upsert:false,contentType:imageFile.type});
      if(upErr){setBusy(false);setNotice('تعذر رفع الصورة: '+upErr.message);return;}
      const {data}=supabase.storage.from('product-images').getPublicUrl(path);image_url=data.publicUrl;
    }
    const row={...productForm,price:Number(productForm.price),sale_price:productForm.sale_price===''?null:Number(productForm.sale_price),stock_quantity:Number(productForm.stock_quantity),category_id:productForm.category_id||null,image_url};
    const result=editing?await supabase.from('products').update(row).eq('id',editing.id):await supabase.from('products').insert(row);
    setBusy(false);if(result.error){setNotice(result.error.message);return;}
    setNotice('تم حفظ المنتج.');setEditing(null);setImageFile(null);setProductForm({name:'',description:'',price:'',sale_price:'',stock_quantity:'0',category_id:'',is_active:true,is_featured:false});load();onRefresh();
  }
  function editProduct(p){setEditing(p);setProductForm({name:p.name||'',description:p.description||'',price:p.price??'',sale_price:p.sale_price??'',stock_quantity:p.stock_quantity??0,category_id:p.category_id||'',is_active:p.is_active??true,is_featured:p.is_featured??false});window.scrollTo(0,0);}
  async function deleteProduct(p){if(!confirm(`هل تريد حذف المنتج "${p.name}"؟`))return;const {error}=await supabase.from('products').delete().eq('id',p.id);setNotice(error?.message||'تم حذف المنتج.');load();onRefresh();}
  async function updateStatus(o,status){const {error}=await supabase.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',o.id);setNotice(error?.message||'تم تحديث حالة الطلب.');load();}
  async function saveSettings(e){e.preventDefault();const {error}=await supabase.from('store_settings').update({store_name:settings.store_name,phone:settings.phone,whatsapp_number:settings.whatsapp_number,store_address:settings.store_address,delivery_policy:settings.delivery_policy,return_policy:settings.return_policy,updated_at:new Date().toISOString()}).eq('id',settings.id);setNotice(error?.message||'تم حفظ الإعدادات.');}
  if(!supabaseConfigured)return <main className="container page-content"><h1>لوحة الإدارة</h1><Notice type="warning" msg="أضف بيانات Supabase في ملف .env أولاً."/></main>;
  if(!currentSession)return <main className="container page-content login-wrap"><form className="form-card login-card" onSubmit={loginNow}><span className="eyebrow">منطقة محمية</span><h1>تسجيل دخول الإدارة</h1><p className="muted">استخدم بريد وكلمة مرور حساب المسؤول الذي أنشأته في Supabase.</p><label>البريد الإلكتروني<input type="email" required value={login.email} onChange={e=>setLogin({...login,email:e.target.value})}/></label><label>كلمة المرور<input type="password" required value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/></label>{notice&&<Notice type="error" msg={notice}/>}<button className="primary-btn full" disabled={busy}>{busy?'جارٍ الدخول...':'تسجيل الدخول'}</button><button type="button" className="back-link" onClick={onBack}>العودة للمتجر</button></form></main>;
  return <main className="container admin-page"><div className="admin-head"><div><span className="eyebrow">إدارة المتجر</span><h1>لوحة التحكم</h1></div><div><button className="outline-btn" onClick={onBack}>عرض المتجر</button><button className="outline-btn" onClick={logout}><LogOut size={16}/> خروج</button></div></div>{notice&&<Notice msg={notice}/>}<div className="admin-layout"><aside className="admin-sidebar">{[['overview','نظرة عامة',LayoutDashboard],['products','المنتجات',Boxes],['orders','الطلبات',ClipboardList],['settings','إعدادات المتجر',Settings]].map(([id,label,Icon])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><Icon size={18}/>{label}</button>)}</aside><section className="admin-main">
    {tab==='overview'&&<><div className="stat-grid"><div className="stat"><Package/><span>المنتجات</span><b>{products.length}</b></div><div className="stat"><ClipboardList/><span>الطلبات</span><b>{orders.length}</b></div><div className="stat"><CheckCircle2/><span>طلبات تم تسليمها</span><b>{orders.filter(o=>o.status==='delivered').length}</b></div></div><div className="panel"><h3>أحدث الطلبات</h3><OrdersTable orders={orders.slice(0,6)} updateStatus={updateStatus}/></div></>}
    {tab==='products'&&<><form className="panel product-editor" onSubmit={saveProduct}><h3>{editing?'تعديل المنتج':'إضافة منتج جديد'}</h3><div className="form-grid"><label>اسم المنتج<input required value={productForm.name} onChange={e=>setProductForm({...productForm,name:e.target.value})}/></label><label>السعر<input type="number" min="0" step="0.01" required value={productForm.price} onChange={e=>setProductForm({...productForm,price:e.target.value})}/></label><label>سعر التخفيض (اختياري)<input type="number" min="0" step="0.01" value={productForm.sale_price} onChange={e=>setProductForm({...productForm,sale_price:e.target.value})}/></label><label>الكمية في المخزون<input type="number" min="0" required value={productForm.stock_quantity} onChange={e=>setProductForm({...productForm,stock_quantity:e.target.value})}/></label><label>التصنيف<select value={productForm.category_id} onChange={e=>setProductForm({...productForm,category_id:e.target.value})}><option value="">بدون تصنيف</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>صورة المنتج<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label></div><label>وصف المنتج<textarea value={productForm.description} onChange={e=>setProductForm({...productForm,description:e.target.value})}/></label><div className="checks"><label><input type="checkbox" checked={productForm.is_active} onChange={e=>setProductForm({...productForm,is_active:e.target.checked})}/> ظاهر في المتجر</label><label><input type="checkbox" checked={productForm.is_featured} onChange={e=>setProductForm({...productForm,is_featured:e.target.checked})}/> منتج مميز</label></div><button className="primary-btn" disabled={busy}>{busy?'جارٍ الحفظ...':editing?'حفظ التعديلات':'إضافة المنتج'}</button>{editing&&<button type="button" className="outline-btn" onClick={()=>{setEditing(null);setProductForm({name:'',description:'',price:'',sale_price:'',stock_quantity:'0',category_id:'',is_active:true,is_featured:false});}}>إلغاء التعديل</button>}</form><div className="panel"><h3>قائمة المنتجات ({products.length})</h3><div className="table-wrap"><table><thead><tr><th>المنتج</th><th>السعر</th><th>المخزون</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td>{p.name}</td><td>{money(p.sale_price??p.price)}</td><td>{p.stock_quantity}</td><td>{p.is_active?'نشط':'مخفي'}</td><td><button className="text-btn" onClick={()=>editProduct(p)}>تعديل</button><button className="text-btn danger-text" onClick={()=>deleteProduct(p)}>حذف</button></td></tr>)}</tbody></table></div></div></>}
    {tab==='orders'&&<div className="panel"><h3>إدارة الطلبات</h3><OrdersTable orders={orders} updateStatus={updateStatus}/></div>}
    {tab==='settings'&&<div className="panel">{settings?<form onSubmit={saveSettings}><h3>إعدادات المتجر</h3><div className="form-grid">{[['store_name','اسم المتجر'],['phone','رقم الهاتف'],['whatsapp_number','رقم واتساب الدولي بدون +'],['store_address','عنوان المتجر']].map(([k,l])=><label key={k}>{l}<input value={settings[k]||''} onChange={e=>setSettings({...settings,[k]:e.target.value})}/></label>)}</div><label>سياسة التوصيل<textarea value={settings.delivery_policy||''} onChange={e=>setSettings({...settings,delivery_policy:e.target.value})}/></label><label>سياسة الاستبدال والاسترجاع<textarea value={settings.return_policy||''} onChange={e=>setSettings({...settings,return_policy:e.target.value})}/></label><button className="primary-btn">حفظ الإعدادات</button></form>:<p>جارٍ تحميل الإعدادات...</p>}</div>}
  </section></div></main>;
}

function OrdersTable({orders,updateStatus}) {
  const labels={new:'جديد',confirmed:'تم التأكيد',preparing:'قيد التجهيز',out_for_delivery:'خرج للتوصيل',delivered:'تم التسليم',cancelled:'ملغي'};
  return <div className="table-wrap"><table><thead><tr><th>رقم الطلب</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>الحالة</th><th>تحديث الحالة</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{o.customer_name}</td><td>{o.customer_phone}</td><td>{money(o.total_amount)}</td><td><span className="status">{labels[o.status]||o.status}</span></td><td><select value={o.status} onChange={e=>updateStatus(o,e.target.value)}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></td></tr>)}</tbody></table>{!orders.length&&<p className="muted">لا توجد طلبات حتى الآن.</p>}</div>;
}