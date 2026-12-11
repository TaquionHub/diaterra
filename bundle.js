'use strict';
const PRODUCTS = Object.freeze({
  'diatomea-2': { id: 'diatomea-2', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 2 kg', image: 'bolsa-2kg-web.png', price: null },
  'diatomea-5': { id: 'diatomea-5', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 5 kg', image: 'bolsa-5kg-web.png', price: null },
  'diatomea-25': { id: 'diatomea-25', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 25 kg', image: 'bolsa-25kg-web.png', price: null },
  mezcla: { id: 'mezcla', family: 'mezcla', name: 'Tierra negra con diatomea al 10%', variant: 'Presentación a confirmar', image: 'tierra-mezcla-ilustrativa.jpg', illustrative: true, price: null }
});
const STORAGE_KEY = 'diaterra-cart-v1';
function normalizeCart(value) {
  if (!Array.isArray(value)) return [];
  const result = new Map();
  for (const item of value) {
    if (!item || !Object.hasOwn(PRODUCTS, item.id)) continue;
    const qty = Number(item.qty);
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 999) continue;
    result.set(item.id, Math.min(999, (result.get(item.id) || 0) + qty));
  }
  return [...result].map(([id, qty]) => ({id, qty}));
}
function readCart(storage) {
  try { return normalizeCart(JSON.parse(storage.getItem(STORAGE_KEY) || '[]')); }
  catch { return []; }
}
function writeCart(storage, cart) {
  const clean = normalizeCart(cart);
  try { storage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch { /* In-memory state still works. */ }
  return clean;
}
function addToCart(cart, id, qty = 1) {
  return normalizeCart([...normalizeCart(cart), {id, qty}]);
}
function setQuantity(cart, id, qty) {
  const quantity = Number(qty);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) return normalizeCart(cart);
  return normalizeCart(cart).map(item => item.id === id ? {...item, qty: quantity} : item);
}
function removeFromCart(cart, id) { return normalizeCart(cart).filter(item => item.id !== id); }
function cartCount(cart) { return normalizeCart(cart).reduce((sum, item) => sum + item.qty, 0); }
function cartTotal(cart) {
  const lines = normalizeCart(cart);
  if (!lines.length || lines.some(item => !Number.isFinite(PRODUCTS[item.id].price))) return null;
  return lines.reduce((sum, item) => sum + PRODUCTS[item.id].price * item.qty, 0);
}
function quoteMessage(data) {
  const labels = { hogar: 'Hogares y jardines', huerta: 'Huertas y paisajismo', fumigacion: 'Servicio de fumigaciones', mayorista: 'Mayoristas y proveedores', distribuidor: 'Distribuidores', producto: 'Producto', otro: 'Otra consulta' };
  const openings = { hogar:'Hola, quisiera consultar por productos para mi hogar y jardín.', huerta:'Hola, quisiera consultar por productos para mi huerta o proyecto de paisajismo.', fumigacion:'Hola, quisiera solicitar información sobre el servicio de fumigaciones.', mayorista:'Hola, quisiera consultar por precios y presentaciones para compras por volumen.', distribuidor:'Hola, quisiera recibir información para ser distribuidor de DiaTerra.', producto:'Hola, quisiera consultar por productos o por mi pedido.', otro:'Hola, quisiera hacer una consulta a DiaTerra.' };
  const lines = [openings[data.interest] || 'Hola, quisiera hacer una consulta a DiaTerra.', '', `Consulta: ${labels[data.interest] || data.interest}`, `Nombre: ${data.name}`, `Teléfono: ${data.phone}`, `Localidad: ${data.locality}`, `Entrega: ${data.delivery === 'envio' ? 'Entrega a domicilio' : 'Retiro por depósito'}`];
  if (data.delivery === 'envio' && data.address) lines.push(`Dirección: ${data.address}`);
  if (data.details) lines.push(`Detalle: ${data.details}`);
  return lines.join('\n');
}

const $ = selector => document.querySelector(selector);
const main = $('#main');
const header = $('#header');
const footer = $('#footer');
const PHONE = '541141470061';
function getStorage() {
  try { const store = window.localStorage; store.getItem('diaterra-cart-v1'); return store; }
  catch { const memory = new Map(); return {getItem:key=>memory.get(key) ?? null,setItem:(key,value)=>memory.set(key,value)}; }
}
const storage = getStorage();
let cart = readCart(storage);
let menuOpen = false;
let filter = 'todos';
let quoteDraft = {};

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset = name => window.__PREVIEW_ASSETS__?.[name] || `./assets/${name}`;
const label = s => `<span class="eyebrow">${s}</span>`;
const btn = (href, text, extra='') => `<a class="btn ${extra}" href="${href}">${text}</a>`;
const media = (name, alt, cls='') => `<div class="${cls}">${name ? `<img src="${asset(name)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" data-fallback>` : ''}<div class="missing" ${name ? 'hidden' : ''}>Imagen de ${escapeHtml(alt)} pendiente</div></div>`;
const link = (href, text) => `<a class="link" href="${href}">${text}</a>`;
const options = [['todos','Todos'],['hogar','Hogar y jardín'],['volumen','Compra por volumen']];
const whatsappLink = message => `https://wa.me/${PHONE}?text=${encodeURIComponent(message)}`;
const advisor = (extra='') => `<a class="btn ${extra}" href="${whatsappLink(footerMessage())}" target="_blank" rel="noopener noreferrer">Hablar con un asesor</a>`;
function footerMessage() {
  const [path] = (location.hash.slice(1) || 'inicio').split('?');
  const [view,id] = path.split('/');
  const p = PRODUCTS[id];
  if (view === 'aplicacion' && APPLICATIONS[id]) return APPLICATIONS[id].message;
  if (view === 'producto' && p) return `Hola, quisiera información sobre ${p.name}, ${p.variant}.`;
  if (view === 'carrito' || view === 'checkout') {
    const items = cart.map(({id,qty}) => `${PRODUCTS[id].name} (${PRODUCTS[id].variant}) × ${qty}`).join(', ');
    return items ? `Hola, quisiera consultar por mi pedido: ${items}.` : 'Hola, quisiera ayuda para armar mi pedido.';
  }
  return ({inicio:'Hola, quisiera conocer los productos de DiaTerra para mi hogar y jardín.', productos:'Hola, quisiera asesoramiento para elegir una presentación de DiaTerra.', aplicaciones:'Hola, quisiera consultar cómo utilizar los productos DiaTerra en mi hogar o jardín.', fumigaciones:'Hola, quisiera información sobre el servicio de fumigaciones para mi hogar o jardín.', nosotros:'Hola, quisiera conocer más sobre DiaTerra y sus productos.', cotizacion:'Hola, quisiera asesoramiento para preparar una consulta o cotización.'})[view] || 'Hola, quisiera información sobre DiaTerra.';
}

function headerView() {
  const count = cartCount(cart);
  header.innerHTML = `<div class="site-header wrap"><a class="brand" href="#inicio" aria-label="DiaTerra, ir al inicio"><img src="${asset('logo-web.png')}" alt="DiaTerra" data-logo><span data-logo-fallback hidden>DiaTerra</span></a>
  <nav class="nav" aria-label="Navegación principal"><a href="#productos">Productos</a><a href="#aplicaciones">Aplicaciones</a><a href="#fumigaciones">Fumigaciones</a><a href="#nosotros">Nosotros</a></nav>
  <div class="header-actions">${advisor('header-advisor')}<button type="button" class="menu-btn" data-action="menu" aria-expanded="${menuOpen}" aria-controls="mobile-nav" aria-label="${menuOpen ? 'Cerrar menú':'Abrir menú'}"><span aria-hidden="true">☰</span></button><a class="cart-link" href="#carrito" aria-label="Carrito${count ? `, ${count} productos`:''}"><img src="${asset('carrito.svg')}" alt="" data-fallback><span class="cart-fallback" hidden>Carrito</span>${count ? `<span class="cart-badge" aria-hidden="true">${count}</span>`:''}</a></div></div>
  <nav id="mobile-nav" class="mobile-nav ${menuOpen?'open':''}" aria-label="Navegación móvil"><a href="#productos">Productos</a><a href="#aplicaciones">Aplicaciones</a><a href="#fumigaciones">Fumigaciones</a><a href="#nosotros">Nosotros</a><a href="${whatsappLink(footerMessage())}" target="_blank" rel="noopener noreferrer">Hablar con un asesor</a></nav>`;
}
function footerView() {
  footer.innerHTML = `<div class="footer"><div class="wrap footer-grid"><div><h3>DiaTerra</h3><p>Minerales de origen natural.<br>Soluciones para cada necesidad.</p></div><div><span class="footer-title">Explorar</span><a href="#productos">Productos</a><a href="#aplicaciones">Aplicaciones</a><a href="#fumigaciones">Fumigaciones</a><a href="#carrito">Carrito</a></div><div><span class="footer-title">Contacto</span><a href="mailto:diatomea.collareco@gmail.com">diatomea.collareco@gmail.com</a><a href="${whatsappLink(footerMessage())}" target="_blank" rel="noopener noreferrer">11 4147-0061</a><p>Manzanares, Pilar</p></div></div></div>`;
}

function home() {
  return `<section class="hero"><div class="wrap hero-content">${label('Minerales para la tierra')}<h1>Cuida tus plantas de manera 100% orgánica</h1><p class="lead">Impulsa su crecimiento y protégelas de plagas con nuestros productos naturales.</p><div class="actions">${btn('#productos','Explorar productos')}${btn('#aplicaciones','Conocer aplicaciones','btn-outline')}</div><div class="hero-notes"><span>Origen natural</span><span>Múltiples usos</span><span>Asesoramiento</span></div></div></section>
  <section class="section"><div class="wrap"><div class="section-head"><div>${label('Una misma tierra. Muchas posibilidades.')}<h2>Encontrá la solución para tu actividad.</h2></div><p>Elegí tu necesidad y descubrí cómo podemos ayudarte.</p></div>
  <div class="category-grid"><article class="category">${media('jardin.jpg','huerta y jardín','category-img')}<div class="category-body"><span class="category-feature">Para tu hogar y tus plantas</span><h3>Hogares y Jardines</h3><p>Conocé nuestros productos y la mezcla de tierra negra con diatomea.</p>${link('#productos','Ver productos')}</div></article>
  <article class="category">${media('huerta-real.avif','Huerta con hortalizas y plantas','category-img')}<div class="category-body">${label('Espacios verdes')}<h3>Huertas y Paisajismo</h3><p>Conocé las opciones para huertas, jardines y proyectos de paisajismo.</p>${link('#productos','Ver productos')}</div></article>
  <article class="category">${media('deposito-bolsas.jpg','Imagen ilustrativa de bolsas DiaTerra en un depósito','category-img')}<div class="category-body">${label('Compras por volumen')}<h3>Mayoristas y Proveedores</h3><p>Consultá por presentaciones y pedidos para tu negocio.</p>${link('#cotizacion?interes=mayorista','Solicitar cotización')}</div></article>
  <article class="category">${media('bolsas-jardin.jpg','productos DiaTerra en una mesa de jardinería','category-img category-distributors-img')}<div class="category-body">${label('Trabajemos juntos')}<h3>Distribuidores</h3><p>Contactanos para conocer las oportunidades de distribución.</p><a class="link" href="${whatsappLink('Hola, quisiera recibir información para ser distribuidor de DiaTerra.')}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a></div></article></div>
  <div class="service-strip"><div>${label('Hogares y Jardines')}<h3>¿Preferís que lo apliquemos por vos?</h3><p>Consultá por nuestro servicio de fumigaciones y aplicación del producto.</p></div>${btn('#fumigaciones','Conocer el servicio','btn-light')}</div></div></section>
  <section class="section feature"><div class="wrap feature-grid">${media('mineral.jpg','tierra de diatomeas','feature-img')}<div class="feature-copy">${label('Nuestro mineral')}<h2>Pequeño en origen.<br>Grande en posibilidades.</h2><p>La tierra de diatomeas es un mineral de origen natural. Te ayudamos a encontrar la presentación adecuada según tu actividad.</p>${btn('#producto/diatomea-2','Conocer el producto','btn-light')}</div></div></section>
  <section class="section"><div class="wrap">${label('Compra las bolsas que necesites de forma simplificada')}<h2>Comprar en simples pasos.</h2><div class="steps"><div class="step"><strong>01</strong><h3>Elegí tu producto</h3><p>Seleccioná la presentación y cantidad.</p></div><div class="step"><strong>02</strong><h3>Revisá tu carrito</h3><p>Comprobá tu pedido antes de continuar.</p></div><div class="step"><strong>03</strong><h3>Finalizá tu compra</h3><p>Completá tus datos y elegí cómo recibirla.</p></div></div><div class="callout"><div><h3>¿Comprás para tu empresa?</h3><p>Consultá por volúmenes y asesoramiento comercial.</p></div>${btn('#cotizacion?interes=mayorista','Solicitar cotización')}</div></div></section>`;
}

function products() {
  const cards = [{id:'diatomea-2',tag:'Hogar y jardín',desc:'Bolsas de 2, 5 y 25 kg.',category:'hogar'},{id:'mezcla',tag:'Hogar y jardín',desc:'Tierra negra mezclada con 10 % de diatomea.',category:'hogar'},{id:'diatomea-25',tag:'Compra por volumen',desc:'Presentación de 25 kg para pedidos por volumen.',category:'volumen'}].filter(x=>filter==='todos'||x.category===filter);
  return `<section class="wrap"><div class="page-intro">${label('Productos / presentaciones')}<h1>Cuidado orgánico para plantas sanas y fuertes</h1><p>Nuestros productos nutren, fortalecen y mantienen las plagas bajo control.</p></div><div class="filter-row"><strong>Para cada escala</strong>${options.map(([key,text])=>`<button type="button" class="chip" data-action="filter" data-value="${key}" aria-pressed="${filter===key}">${text}</button>`).join('')}</div><div class="products-grid">${cards.map(card=>{const p=PRODUCTS[card.id];return `<article>${media(card.id==='diatomea-25'?'deposito-bolsas.jpg':p.image,card.id==='diatomea-25'?'Representación ilustrativa de bolsas de DiaTerra en un depósito':p.name,card.id==='diatomea-25'?'product-img product-lifestyle':'product-img')}<div class="product-meta">${(p.illustrative||card.id==='diatomea-25')?'<p class="image-note">Imagen ilustrativa</p>':''}${label(card.tag)}<h3>${p.name}</h3><p>${card.desc}</p>${btn(`#producto/${card.id}`,'Comprar ahora')}</div></article>`}).join('')}</div><div class="callout"><div><h3>¿No sabés qué presentación necesitás?</h3><p>Estamos para ayudarte a elegir.</p></div>${advisor('btn-light')}</div></section><div class="section-sm"></div>`;
}

function detail(id) {
  const p=PRODUCTS[id] || PRODUCTS['diatomea-2'];
  const variants=p.family==='diatomea'?['diatomea-2','diatomea-5','diatomea-25']:[p.id];
  return `<section class="wrap"><div class="page-intro breadcrumbs"><a href="#inicio">Inicio</a> / <a href="#productos">Productos</a> / ${escapeHtml(p.name)}</div><div class="detail"><div>${media(p.image,p.name,'product-img detail-image')}${p.illustrative?'<p class="image-note">Imagen ilustrativa</p>':''}</div><div class="detail-copy">${label('Producto para hogar y jardín')}<h1>${p.name}</h1><p>${p.family==='mezcla'?'Una mezcla de tierra negra con 10 % de diatomea. Consultanos por presentaciones disponibles.':'Tierra de diatomeas de origen natural en distintas presentaciones. Te ayudamos a elegir la adecuada.'}</p><div class="field"><label for="variant">Presentación</label><select id="variant">${variants.map(v=>`<option value="${v}" ${v===p.id?'selected':''}>${PRODUCTS[v].variant}</option>`).join('')}</select></div><div class="quantity-row"><div class="field"><label for="amount">Cantidad</label><input id="amount" type="number" min="1" max="999" value="1" inputmode="numeric"></div></div><p><strong>Precio a confirmar</strong></p><button class="btn" type="button" data-action="add">Agregar al carrito</button><p class="form-note">Precio, disponibilidad y envío se confirman antes del pago.</p></div></div><div class="callout"><div><h3>¿Necesitás asesoramiento?</h3><p>Contanos qué necesitás y te orientamos.</p></div>${btn(`#cotizacion?interes=producto&producto=${encodeURIComponent(p.id)}`,'Consultar producto','btn-light')}</div></section><div class="section-sm"></div>`;
}

const APPLICATIONS = {
  hogar:{title:'Hogares y Jardines',tag:'Para tu hogar y tus plantas',intro:'Soluciones para acompañar el cuidado de tus espacios cotidianos, desde las macetas hasta el jardín.',image:'jardin.jpg',alt:'Espacio verde junto a una casa',benefits:[['Una opción para cada espacio','Elegí entre distintas presentaciones para tu casa, tus plantas y tu jardín.'],['Asesoramiento cercano','Contanos qué necesitás y te ayudamos a elegir el producto y la presentación.'],['También podemos ayudarte','Consultá por el servicio de aplicación para tu espacio.']],message:'Hola, quisiera asesoramiento sobre los productos DiaTerra para mi hogar y jardín.',primary:'#productos',primaryText:'Ver productos',secondary:'#fumigaciones',secondaryText:'Conocer el servicio'},
  huerta:{title:'Huertas y Paisajismo',tag:'Para tus espacios verdes',intro:'Opciones para quienes cuidan huertas, plantas ornamentales y jardines de distintas escalas.',image:'huerta-real.avif',alt:'Huerta y plantas en un jardín doméstico',benefits:[['Para proyectos de distintas escalas','Conocé las presentaciones disponibles para tus espacios verdes.'],['Un mineral de origen natural','La tierra de diatomeas se forma a partir de restos fosilizados de organismos acuáticos.'],['Elegí con asesoramiento','Consultanos qué producto corresponde a tu necesidad y cómo utilizarlo según su etiqueta.']],message:'Hola, quisiera asesoramiento sobre productos DiaTerra para mi huerta o proyecto de paisajismo.',primary:'#productos',primaryText:'Ver productos'},
  mayorista:{title:'Mayoristas y Proveedores',tag:'Compras por volumen',intro:'Presentaciones para comercios y proveedores que buscan sumar productos para hogar y jardín a su oferta.',image:'deposito-bolsas.jpg',alt:'Imagen ilustrativa de bolsas en un depósito',benefits:[['Presentaciones por volumen','Consultá por bolsas de 25 kg y otras opciones disponibles.'],['Una consulta a tu medida','Contanos cantidades y necesidad para recibir condiciones comerciales.'],['Entrega o retiro','Elegí la modalidad que prefieras al completar tu solicitud.']],message:'Hola, quisiera información sobre compras mayoristas de productos DiaTerra.',primary:'#cotizacion?interes=mayorista',primaryText:'Solicitar cotización'},
  distribuidores:{title:'Distribuidores',tag:'Trabajemos juntos',intro:'Conversemos sobre las posibilidades de ofrecer DiaTerra en tu zona y a tus clientes.',image:'bolsas-jardin.jpg',alt:'Imagen ilustrativa de productos DiaTerra en un entorno de jardinería',benefits:[['Productos para espacios verdes','Conocé las opciones disponibles para hogares, jardines y huertas.'],['Atención comercial directa','Hablemos sobre tu zona, tu negocio y la demanda de tus clientes.'],['Condiciones a consultar','Te brindaremos la información comercial y disponibilidad según tu consulta.']],message:'Hola, quisiera recibir información para ser distribuidor de DiaTerra.',whatsapp:true,primaryText:'Consultar por WhatsApp'}
};
const waButton = (message,text,extra='') => `<a class="btn ${extra}" href="${whatsappLink(message)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
function applications() {
  return `<section class="wrap"><div class="page-intro">${label('Aplicaciones')}<h1>Nutrición y protección 100% orgánica para tus plantas</h1><p>Optimiza su desarrollo y controla plagas de manera segura y natural.</p></div><div class="applications-grid">${Object.entries(APPLICATIONS).map(([id,a])=>`<article class="application-card app-card">${media(a.image,a.alt,'application-img')}<div class="app-card-body">${label(a.tag)}<h3>${a.title}</h3><p>${a.intro}</p>${link(`#aplicacion/${id}`,'Conocer más')}</div></article>`).join('')}</div><section class="section"><div class="callout compact-callout"><div><h3>¿No sabés por dónde empezar?</h3><p>Contanos qué necesitás y te orientamos.</p></div>${advisor('btn-light')}</div></section></section>`;
}
function applicationDetail(id) {
  const a=APPLICATIONS[id]; if(!a) return applications();
  return `<section class="wrap"><div class="breadcrumbs inner-crumb"><a href="#inicio">Inicio</a> / <a href="#aplicaciones">Aplicaciones</a> / ${a.title}</div><div class="editorial-hero"><div class="editorial-copy">${label(a.tag)}<h1>${a.title}</h1><p>${a.intro}</p><div class="actions">${a.whatsapp?waButton(a.message,a.primaryText):btn(a.primary,a.primaryText)}${a.secondary?btn(a.secondary,a.secondaryText,'btn-light'):waButton(a.message,'Hablar con un asesor','btn-light')}</div></div>${media(a.image,a.alt,'editorial-img')}</div>${id==='mayorista'||id==='distribuidores'?'<p class="image-note">Imagen ilustrativa</p>':''}<section class="section"><div class="section-head"><div>${label('Pensado para vos')}<h2>Una solución para tu necesidad.</h2></div><p>Información clara y asesoramiento para elegir con confianza.</p></div><div class="benefits-grid">${a.benefits.map(([title,body],i)=>`<article class="benefit"><span>0${i+1}</span><h3>${title}</h3><p>${body}</p></article>`).join('')}</div></section><div class="callout page-callout"><div><h3>¿Querés saber más?</h3><p>Estamos para ayudarte a encontrar la opción adecuada.</p></div>${waButton(a.message,'Consultar por WhatsApp')}</div><div class="section-sm"></div></section>`;
}
function service() {
  const msg='Hola, quisiera consultar por el servicio de fumigaciones con tierra de diatomeas para mi hogar o jardín.';
  return `<section class="wrap"><div class="breadcrumbs inner-crumb"><a href="#inicio">Inicio</a> / Fumigaciones</div><div class="editorial-hero"><div class="editorial-copy">${label('Hogar y jardín / Servicio')}<h1>El cuidado natural que tus plantas merecen</h1><p>Ayuda a su crecimiento y protégelas de forma ecológica con nuestros productos.</p><div class="actions">${waButton(msg,'Consultar por WhatsApp')}${btn('#productos','Ver productos','btn-light')}</div></div>${media('servicio-jardin.jpg','Imagen ilustrativa de cuidado profesional de un jardín','editorial-img')}</div><p class="image-note">Imagen ilustrativa</p><section class="section"><div class="section-head"><div>${label('Una atención para cada lugar')}<h2>Tu casa y jardín merecen cuidado</h2></div><p>Servicio de control de plagas 100% orgánico a domicilio.</p></div><div class="benefits-grid"><article class="benefit"><span>01</span><h3>Contanos tu necesidad</h3><p>¿Qué problema observaste?</p></article><article class="benefit"><span>02</span><h3>Evaluamos la consulta</h3><p>Te asesoramos sobre la alternativa adecuada y confirmamos disponibilidad y presupuesto.</p></article><article class="benefit"><span>03</span><h3>Coordinamos el servicio</h3><p>Acordamos cómo y cuándo realizar la aplicación.</p></article></div></section><section class="mineral-note"><div>${label('Cómo actúa')}<h2>Un mineral de acción mecánica.</h2><p>La tierra de diatomeas puede ayudar a controlar determinados insectos al actuar sobre su capa externa. Su efectividad depende de la plaga, el producto y las condiciones de aplicación.</p><p>Utilizamos productos apropiados para cada uso y seguimos las indicaciones de la etiqueta. El polvo puede irritar las vías respiratorias y los ojos; consultanos por las precauciones para tu espacio.</p><a class="link small" href="https://npic.orst.edu/factsheets/degen.es.html" target="_blank" rel="noopener noreferrer">Más información sobre la tierra de diatomeas ↗</a></div>${media('mineral.jpg','Tierra de diatomeas de origen mineral','mineral-note-img')}</section><div class="callout page-callout"><div><h3>Conversemos sobre tu espacio.</h3><p>Te ayudamos a evaluar el servicio y sus condiciones.</p></div>${waButton(msg,'Consultar por WhatsApp')}</div><div class="section-sm"></div></section>`;
}
function about() {
  return `<section class="wrap"><div class="breadcrumbs inner-crumb"><a href="#inicio">Inicio</a> / Nosotros</div><div class="editorial-hero"><div class="editorial-copy">${label('DiaTerra')}<h1>La tierra tiene mucho para dar.</h1><p>Acercamos la tierra de diatomeas a personas y negocios que buscan alternativas para el cuidado de sus espacios verdes.</p><div class="actions">${advisor()}${btn('#productos','Conocer productos','btn-light')}</div></div>${media('bolsas-jardin.jpg','Imagen ilustrativa de productos DiaTerra junto a plantas','editorial-img')}</div><p class="image-note">Imagen ilustrativa</p><section class="story-block section"><div>${label('Nuestra historia')}<h2>De una búsqueda personal a un proyecto compartido.</h2></div><div><p>DiaTerra nació de una experiencia familiar en Tucumán y de la curiosidad por encontrar alternativas de origen natural. Ese primer encuentro con la tierra de diatomeas dio forma a un emprendimiento argentino dedicado a acercar este mineral a nuevas necesidades.</p><p>Hoy buscamos acompañar a quienes cuidan su hogar, sus plantas y sus espacios verdes, con atención directa y productos para distintas escalas.</p></div></section><section class="values-section"><div class="section-head"><div>${label('Lo que nos mueve')}<h2>Una forma cercana de hacer las cosas.</h2></div><p>Creemos en las soluciones prácticas y en el valor de una buena conversación.</p></div><div class="benefits-grid"><article class="benefit"><span>01</span><h3>Nuestra misión</h3><p>Acercar productos de origen natural y asesoramiento claro para el cuidado de hogares, jardines y huertas.</p></article><article class="benefit"><span>02</span><h3>Nuestra visión</h3><p>Ser una opción cercana y confiable para más personas y negocios que cuidan sus espacios verdes.</p></article><article class="benefit"><span>03</span><h3>Nuestra filosofía</h3><p>Escuchar cada necesidad, ofrecer información responsable y construir relaciones duraderas.</p></article></div></section><div class="callout page-callout"><div><h3>Conocé nuestras opciones.</h3><p>Encontrá el producto o la presentación para vos.</p></div>${btn('#productos','Explorar productos')}</div><div class="section-sm"></div></section>`;
}

function quote(search) {
  const interest=search.get('interes')||'';
  const selectedProduct=PRODUCTS[search.get('producto')];
  const productDetails=selectedProduct ? `${selectedProduct.name} (${selectedProduct.variant})` : '';
  const sending=quoteDraft.delivery==='envio';
  return `<section class="wrap section-sm"><div class="quote-grid"><div class="quote-intro">${label('Productos / consultar')}<h1 style="margin-top:20px">Contanos qué<br>necesitás.</h1><p>Dejanos los datos esenciales y un asesor te ayudará con disponibilidad, precio y entrega.</p><div class="notice">Elegí si necesitás entrega a domicilio o si preferís retirar por depósito.</div></div><form class="panel" id="quote-form"><h2>Tu consulta</h2><p class="muted small" style="margin-bottom:25px">Los campos marcados con * son obligatorios.</p><div class="field"><label for="interest">¿Para qué lo necesitás? *</label><select id="interest" name="interest" required><option value="">Seleccioná una opción</option>${[['hogar','Hogar y jardín'],['fumigacion','Servicio de fumigaciones'],['producto','Producto'],['huerta','Huertas y paisajismo'],['mayorista','Mayoristas y proveedores'],['distribuidor','Distribuidores'],['otro','Otra consulta']].map(([v,t])=>`<option value="${v}" ${interest===v?'selected':''}>${t}</option>`).join('')}</select></div><div class="form-grid"><div class="field full"><label for="name">Nombre y apellido *</label><input id="name" name="name" value="${escapeHtml(quoteDraft.name)}" autocomplete="name" required maxlength="100"></div><div class="field"><label for="phone">Teléfono o WhatsApp *</label><input id="phone" name="phone" value="${escapeHtml(quoteDraft.phone)}" type="tel" autocomplete="tel" required maxlength="40"></div><div class="field"><label for="locality">Localidad *</label><input id="locality" name="locality" value="${escapeHtml(quoteDraft.locality)}" autocomplete="address-level2" required maxlength="100"></div></div><fieldset class="radio-list"><legend>¿Cómo querés recibir tu pedido? *</legend><label class="radio-option"><input type="radio" name="delivery" value="envio" ${sending?'checked':''} required> Entrega a domicilio</label><label class="radio-option"><input type="radio" name="delivery" value="retiro" ${quoteDraft.delivery==='retiro'?'checked':''} required> Retiro por depósito</label></fieldset><div class="field" id="address-field" ${sending?'':'hidden'}><label for="address">Dirección de entrega *</label><input id="address" name="address" value="${escapeHtml(quoteDraft.address)}" autocomplete="street-address" maxlength="160" ${sending?'required':''}></div><div class="field"><label for="details">Producto, cantidad o detalle de la consulta</label><textarea id="details" name="details" maxlength="1000" placeholder="Contanos qué necesitás">${escapeHtml(productDetails)}</textarea></div><button class="btn" type="submit">Preparar consulta</button><div id="quote-result" aria-live="polite"></div><p class="form-note">Vas a poder revisar y enviar tu consulta por WhatsApp.</p></form></div></section>`;
}

function cartView() {
  const lines=cart.map(item=>({ ...item, product:PRODUCTS[item.id] }));
  return `<section class="wrap"><div class="page-intro">${label('Productos / tu carrito')}<h1>Tu carrito</h1><p>Revisá tu pedido antes de continuar.</p></div>${!lines.length?`<div class="empty"><h2>Tu carrito está vacío.</h2><p>Explorá las presentaciones y elegí la que necesitás.</p>${btn('#productos','Explorar productos')}</div>`:`<div class="cart-layout"><div>${lines.map(({id,qty,product:p})=>`<article class="cart-item">${media(p.image,p.name,'cart-thumb')}<div><h3>${p.name}</h3><p>${p.variant}</p><p>${p.price===null?'Precio unitario a confirmar':formatMoney(p.price)}</p><div class="cart-controls"><div class="qty"><button type="button" data-action="decrease" data-id="${id}" aria-label="Reducir cantidad de ${p.name}">−</button><input type="number" min="1" max="999" value="${qty}" data-cart-qty="${id}" aria-label="Cantidad de ${p.name}"><button type="button" data-action="increase" data-id="${id}" aria-label="Aumentar cantidad de ${p.name}">+</button></div><button class="remove" type="button" data-action="remove" data-id="${id}">Eliminar</button></div></div><strong>${p.price===null?'A confirmar':formatMoney(p.price*qty)}</strong></article>`).join('')}<p class="small muted">Disponibilidad y condiciones de entrega sujetas a confirmación.</p><div class="actions">${btn('#productos','Seguir comprando','btn-light')}</div></div><aside class="summary"><h2>Resumen del pedido</h2><div class="summary-row"><span>Subtotal</span><strong>${cartTotal(cart)===null?'A confirmar':formatMoney(cartTotal(cart))}</strong></div><div class="summary-row"><span>Envío</span><span>Se calcula al continuar</span></div><div class="summary-row total"><span>Total</span><span>A confirmar</span></div><p class="small muted">El importe final se confirmará antes del pago.</p>${btn('#checkout','Continuar compra','btn-full')}</aside></div>`}</section><div class="section-sm"></div>`;
}
function checkout() {
  if (!cart.length) return `<section class="wrap section"><h1>Tu carrito está vacío.</h1><p style="margin:25px 0">Sumá un producto para continuar.</p>${btn('#productos','Ver productos')}</section>`;
  return `<section class="wrap"><div class="page-intro">${label('Carrito / finalizar compra')}<h1>Finalizá tu compra</h1><p>Revisá tu pedido y elegí cómo recibirlo.</p></div><div class="cart-layout"><form class="panel" id="checkout-form"><h2>Tus datos</h2><p class="small muted" style="margin-bottom:25px">Completá tus datos para continuar como invitado.</p><div class="field"><label for="checkout-name">Nombre y apellido *</label><input id="checkout-name" name="name" autocomplete="name" required></div><div class="field"><label for="checkout-email">Correo electrónico *</label><input id="checkout-email" name="email" type="email" autocomplete="email" required></div><div class="field"><label for="checkout-phone">Teléfono *</label><input id="checkout-phone" name="phone" type="tel" autocomplete="tel" required></div><h2 style="margin-top:38px">Entrega</h2><fieldset class="radio-list"><legend>¿Cómo querés recibir tu pedido? *</legend><label class="radio-option"><input type="radio" name="delivery" value="envio" required> Entrega a domicilio</label><label class="radio-option"><input type="radio" name="delivery" value="retiro" required> Retiro por depósito</label></fieldset><div id="checkout-delivery" hidden><div class="field"><label for="checkout-address">Dirección *</label><input id="checkout-address" name="address" autocomplete="street-address"></div><div class="form-grid"><div class="field"><label for="checkout-locality">Localidad *</label><input id="checkout-locality" name="locality" autocomplete="address-level2"></div><div class="field"><label for="checkout-postcode">Código postal *</label><input id="checkout-postcode" name="postcode" autocomplete="postal-code"></div></div></div><h2 style="margin-top:38px">Pago</h2><div class="notice">Estamos preparando los precios y los medios de pago. Por ahora podés consultar tu pedido con un asesor.</div><p>El total se confirmará antes de realizar cualquier cobro.</p><div class="actions"><a href="#cotizacion?interes=producto" class="btn" data-action="quote-from-checkout">Consultar mi pedido</a>${btn('#carrito','Volver al carrito','btn-light')}</div></form><aside class="summary"><h2>Tu pedido</h2>${cart.map(({id,qty})=>`<div class="summary-row"><span>${PRODUCTS[id].name}<br><small>${PRODUCTS[id].variant} · Cantidad: ${qty}</small></span><strong>A confirmar</strong></div>`).join('')}<div class="summary-row total"><span>Total</span><span>A confirmar</span></div><button class="btn btn-full" type="button" disabled>Continuar al pago</button></aside></div></section><div class="section-sm"></div>`;
}
function formatMoney(n){return new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(n)}
function route() {
  const raw=location.hash.slice(1)||'inicio'; const [path, query='']=raw.split('?'); const params=new URLSearchParams(query); const [view,id]=path.split('/');
  const pages={inicio:home,productos:products,aplicaciones:applications,fumigaciones:service,nosotros:about,cotizacion:()=>quote(params),carrito:cartView,checkout};
  main.innerHTML=view==='producto'?detail(id):view==='aplicacion'?applicationDetail(id):(pages[view]||home)();
  menuOpen=false;headerView();footerView();window.scrollTo({top:0});
  if(view==='cotizacion') bindQuote();
  if(view==='checkout' && cart.length) bindCheckout();
}
function toast(message){const t=$('#toast');t.textContent=message;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),2600)}
function saveCart(next){cart=writeCart(storage,next);headerView();footerView()}
function bindQuote(){
  const form=$('#quote-form'), addressField=$('#address-field'),address=$('#address');
  form.addEventListener('change',()=>{const choice=new FormData(form).get('delivery');addressField.hidden=choice!=='envio';address.required=choice==='envio';if(choice!=='envio')address.value=''});
  form.addEventListener('submit',event=>{event.preventDefault();if(!form.reportValidity())return;const data=Object.fromEntries(new FormData(form));if(cart.length&&data.interest==='producto'){data.details=[data.details,...cart.map(({id,qty})=>`${PRODUCTS[id].name} (${PRODUCTS[id].variant}) × ${qty}`)].filter(Boolean).join('\n')}const message=quoteMessage(data);const result=$('#quote-result');result.innerHTML=`<div class="notice">Tu consulta está lista. Al continuar se abrirá WhatsApp con el mensaje para que lo revises y envíes.</div><a class="btn btn-light" href="https://wa.me/${PHONE}?text=${encodeURIComponent(message)}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>`;});
}
function bindCheckout(){
  const form=$('#checkout-form');
  const region=$('#checkout-delivery');
  const fields=['#checkout-address','#checkout-locality','#checkout-postcode'].map($);
  form.addEventListener('change',()=>{const delivery=new FormData(form).get('delivery');region.hidden=delivery!=='envio';fields.forEach(field=>{field.required=delivery==='envio';if(delivery!=='envio')field.value=''})});
  form.addEventListener('submit',event=>event.preventDefault());
}
document.addEventListener('error', event=>{const el=event.target;if(!(el instanceof HTMLImageElement))return;if(el.matches('[data-logo]')){el.hidden=true;el.parentElement.querySelector('[data-logo-fallback]').hidden=false}else if(el.matches('[data-fallback]')){el.hidden=true;const fallback=el.parentElement.querySelector('.missing,.cart-fallback');if(fallback)fallback.hidden=false}},true);
document.addEventListener('click',event=>{const a=event.target.closest('a');if(a&&a.closest('.mobile-nav')){menuOpen=false;headerView()}const action=event.target.closest('[data-action]');if(!action)return;const id=action.dataset.id;switch(action.dataset.action){case 'menu':menuOpen=!menuOpen;headerView();break;case 'filter':filter=action.dataset.value;main.innerHTML=products();break;case 'add':{const variant=$('#variant')?.value,qty=Number($('#amount')?.value);if(!PRODUCTS[variant]||!Number.isSafeInteger(qty)||qty<1||qty>999){$('#amount')?.reportValidity();return}saveCart(addToCart(cart,variant,qty));toast('Producto agregado al carrito');break}case 'quote-from-checkout':{const form=$('#checkout-form');quoteDraft=form?Object.fromEntries(new FormData(form)):{};break}case 'remove':saveCart(removeFromCart(cart,id));main.innerHTML=cartView();break;case 'increase':{const current=cart.find(x=>x.id===id);if(current)saveCart(setQuantity(cart,id,Math.min(999,current.qty+1)));main.innerHTML=cartView();break}case 'decrease':{const current=cart.find(x=>x.id===id);if(current)saveCart(setQuantity(cart,id,Math.max(1,current.qty-1)));main.innerHTML=cartView();break}}});
document.addEventListener('change',event=>{if(event.target.matches('#variant'))location.hash=`producto/${event.target.value}`;if(event.target.matches('[data-cart-qty]')){const id=event.target.dataset.cartQty;saveCart(setQuantity(cart,id,event.target.value));main.innerHTML=cartView()}});
window.addEventListener('hashchange',route);
route();
