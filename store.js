export const PRODUCTS = Object.freeze({
  'diatomea-2': { id: 'diatomea-2', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 2 kg', image: 'bolsa-2kg-web.png', price: 15000 },
  'diatomea-5': { id: 'diatomea-5', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 5 kg', image: 'bolsa-5kg-web.png', price: 25000 },
  'diatomea-20': { id: 'diatomea-20', family: 'diatomea', name: 'Tierra de diatomeas', variant: 'Bolsa de 20 kg', image: 'deposito-bolsas.jpg', illustrative: true, price: 40000 },
  mezcla: { id: 'mezcla', family: 'mezcla', name: 'Tierra negra con diatomea al 10%', variant: 'Bolsa de 5 kg', image: 'tierra-mezcla-ilustrativa.jpg', illustrative: true, price: 20000 }
});
export const STORAGE_KEY = 'diaterra-cart-v1';
export function normalizeCart(value) {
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
export function readCart(storage) {
  try { return normalizeCart(JSON.parse(storage.getItem(STORAGE_KEY) || '[]')); }
  catch { return []; }
}
export function writeCart(storage, cart) {
  const clean = normalizeCart(cart);
  try { storage.setItem(STORAGE_KEY, JSON.stringify(clean)); } catch { /* In-memory state still works. */ }
  return clean;
}
export function addToCart(cart, id, qty = 1) {
  return normalizeCart([...normalizeCart(cart), {id, qty}]);
}
export function setQuantity(cart, id, qty) {
  const quantity = Number(qty);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) return normalizeCart(cart);
  return normalizeCart(cart).map(item => item.id === id ? {...item, qty: quantity} : item);
}
export function removeFromCart(cart, id) { return normalizeCart(cart).filter(item => item.id !== id); }
export function cartCount(cart) { return normalizeCart(cart).reduce((sum, item) => sum + item.qty, 0); }
export function cartTotal(cart) {
  const lines = normalizeCart(cart);
  if (!lines.length || lines.some(item => !Number.isFinite(PRODUCTS[item.id].price))) return null;
  return lines.reduce((sum, item) => sum + PRODUCTS[item.id].price * item.qty, 0);
}
export function quoteMessage(data) {
  const labels = { hogar: 'Hogares y jardines', huerta: 'Huertas y paisajismo', fumigacion: 'Servicio de fumigaciones', mayorista: 'Mayoristas y proveedores', distribuidor: 'Distribuidores', producto: 'Producto', otro: 'Otra consulta' };
  const openings = { hogar:'Hola, quisiera consultar por productos para mi hogar y jardín.', huerta:'Hola, quisiera consultar por productos para mi huerta o proyecto de paisajismo.', fumigacion:'Hola, quisiera solicitar información sobre el servicio de fumigaciones.', mayorista:'Hola, quisiera consultar por precios y presentaciones para compras por volumen.', distribuidor:'Hola, quisiera recibir información para ser distribuidor de DiaTerra.', producto:'Hola, quisiera consultar por productos o por mi pedido.', otro:'Hola, quisiera hacer una consulta a DiaTerra.' };
  const lines = [openings[data.interest] || 'Hola, quisiera hacer una consulta a DiaTerra.', '', `Consulta: ${labels[data.interest] || data.interest}`, `Nombre: ${data.name}`, `Teléfono: ${data.phone}`, `Localidad: ${data.locality}`, `Entrega: ${data.delivery === 'envio' ? 'Entrega a domicilio' : 'Retiro por depósito'}`];
  if (data.delivery === 'envio' && data.address) lines.push(`Dirección: ${data.address}`);
  if (data.details) lines.push(`Detalle: ${data.details}`);
  return lines.join('\n');
}
