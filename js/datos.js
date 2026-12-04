// Capa de datos compartida (consulta y panel)
(function () {
  const C = window.TIKAL_CONFIG || {};
  const demo = !C.supabaseUrl || !C.supabaseKey;
  const cliente = demo ? null : window.supabase.createClient(C.supabaseUrl, C.supabaseKey);
  const CACHE = 'tikal_catalogo_v1';

  function normalizar(s) {
    return (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  }
  function q(n) {
    if (n === null || n === undefined || n === '') return '';
    return 'Q ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return (s === null || s === undefined ? '' : String(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // Textos de precio de una presentacion
  function precioMenor(p) {
    if (p.precio_menor_texto) return p.precio_menor_texto;
    return p.precio_menor != null ? q(p.precio_menor) : '';
  }
  function precioMayor(p) {
    if (p.precio_mayor == null) return '';
    return q(p.precio_mayor) + (p.mayoreo_por === 'Docena' ? ' doc.' : '');
  }
  function precioCaja(p) {
    if (!p.vende_caja || !p.piezas_caja || p.precio_mayor == null) return null;
    return Number(p.precio_mayor) * p.piezas_caja;
  }
  function sinPrecio(p) { return p.precio_menor == null && !p.precio_menor_texto && p.precio_mayor == null; }

  function armar(cats, marcas, prods) {
    const cm = new Map(cats.map(c => [c.id, c]));
    const mm = new Map(marcas.map(m => [m.id, m]));
    prods.forEach(p => {
      p.categoria = cm.get(p.categoria_id) || { nombre: 'Varios', icono: 'varios' };
      p.marca = mm.get(p.marca_id) || null;
      p.presentaciones = (p.presentaciones || []).sort((a, b) => (a.orden - b.orden) || String(a.nombre || '').localeCompare(String(b.nombre || '')));
      p.agotado = p.presentaciones.length > 0 && p.presentaciones.every(x => x.agotado);
      p.sinPrecio = p.presentaciones.every(sinPrecio);
      p._busca = normalizar([p.nombre, p.nombre_venta, p.marca && p.marca.nombre, p.categoria.nombre, p.observaciones].concat(p.presentaciones.map(x => x.nombre)).join(' '));
    });
    prods.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    cats.sort((a, b) => (a.orden - b.orden) || a.nombre.localeCompare(b.nombre, 'es'));
    marcas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return { categorias: cats, marcas: marcas, productos: prods };
  }

  async function cargarCatalogo() {
    if (demo) {
      if (!window.TIKAL_DEMO) await new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = 'js/demo-data.js'; sc.onload = ok; sc.onerror = mal; document.head.appendChild(sc); });
      const d = JSON.parse(JSON.stringify(window.TIKAL_DEMO));
      return armar(d.categorias, d.marcas, d.productos);
    }
    try {
      const [c, m, p] = await Promise.all([
        cliente.from('categorias').select('*'),
        cliente.from('marcas').select('*'),
        cliente.from('productos').select('id,nombre,nombre_venta,observaciones,fotos,categoria_id,marca_id,activo,presentaciones(id,nombre,orden,precio_menor,precio_menor_texto,precio_mayor,mayoreo_por,vende_caja,piezas_caja,agotado)').eq('activo', true).limit(5000)
      ]);
      const err = c.error || m.error || p.error;
      if (err) throw err;
      const datos = { categorias: c.data, marcas: m.data, productos: p.data };
      try { localStorage.setItem(CACHE, JSON.stringify(datos)); } catch (e) { }
      return armar(datos.categorias, datos.marcas, datos.productos);
    } catch (e) {
      let guardado = null;
      try { guardado = JSON.parse(localStorage.getItem(CACHE)); } catch (x) { }
      if (guardado) { const r = armar(guardado.categorias, guardado.marcas, guardado.productos); r.sinConexion = true; return r; }
      throw e;
    }
  }

  function urlFoto(ruta) {
    if (!ruta) return '';
    if (/^https?:|^data:/.test(ruta)) return ruta;
    return C.supabaseUrl + '/storage/v1/object/public/fotos/' + ruta;
  }

  window.Tikal = { demo, cliente, config: C, normalizar, q, esc, precioMenor, precioMayor, precioCaja, sinPrecio, cargarCatalogo, armar, urlFoto };
})();
