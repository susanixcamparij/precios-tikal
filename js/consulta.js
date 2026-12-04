// Vista de consulta de precios (trabajadores)
(function () {
  const T = window.Tikal, $ = s => document.querySelector(s);
  let datos = null, catSel = '', modoCat = 'menor', marcados = new Set();
  const LIMITE = 120; let mostrar = LIMITE;

  // iconos fijos
  $('#ico-admin').innerHTML = icono('usuario');
  $('#ico-buscar').innerHTML = icono('buscar', 20);
  $('#nav-buscar').innerHTML = icono('buscar') + 'Buscar';
  $('#nav-catalogo').innerHTML = icono('catalogo') + 'Catálogos';
  if ($('#nombre-negocio')) $('#nombre-negocio').textContent = T.config.negocio || 'Distribuidora Tikal';

  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
  function miniatura(p, tam) {
    if (p.fotos && p.fotos.length) return '<div class="miniatura"><img loading="lazy" alt="" src="' + T.esc(T.urlFoto(p.fotos[0])) + '"></div>';
    return '<div class="miniatura">' + icono(p.categoria.icono, tam || 30, 1.4) + '</div>';
  }

  function resumenPrecio(p) {
    const ps = p.presentaciones.filter(x => !T.sinPrecio(x));
    if (!ps.length) return '<span class="pill sinprecio">SIN PRECIO</span>';
    if (p.presentaciones.length === 1) {
      const x = p.presentaciones[0], men = T.precioMenor(x), may = T.precioMayor(x);
      return (men ? '<span>Menor <b>' + T.esc(men) + '</b></span>' : '') + (may ? '<span class="mayor">Mayor <b>' + T.esc(may) + '</b></span>' : '');
    }
    const nums = ps.map(x => x.precio_menor).filter(v => v != null);
    const desde = nums.length ? Math.min(...nums) : null;
    return (desde != null ? '<span>Desde <b>' + T.q(desde) + '</b></span>' : '') + '<span class="pill pres">' + p.presentaciones.length + ' presentaciones</span>';
  }

  function filtrar() {
    const q = T.normalizar($('#q').value), marca = $('#f-marca').value, ocultar = $('#f-agotados').checked;
    const palabras = q ? q.split(' ') : [];
    return datos.productos.filter(p =>
      (!catSel || String(p.categoria_id) === catSel) &&
      (!marca || String(p.marca_id) === marca) &&
      (!ocultar || !p.agotado) &&
      palabras.every(w => p._busca.includes(w)));
  }

  function pintarLista() {
    const res = filtrar();
    $('#conteo').textContent = res.length + (res.length === 1 ? ' producto' : ' productos');
    if (!res.length) { $('#lista').innerHTML = '<div class="vacio">No se encontraron productos.<br>Prueba con otra palabra o quita los filtros.</div>'; return; }
    const html = res.slice(0, mostrar).map(p => {
      const ag = p.agotado;
      return '<button class="item' + (ag ? ' apagado' : '') + '" data-id="' + p.id + '">' + miniatura(p) +
        '<div class="info"><div class="fila" style="gap:8px;align-items:flex-start"><span class="nombre">' + T.esc(p.nombre) + '</span>' + (ag ? '<span class="pill agotado">AGOTADO</span>' : '') + '</div>' +
        '<div class="meta">' + T.esc([p.marca && p.marca.nombre, p.categoria.nombre, p.nombre_venta && ('"' + p.nombre_venta + '"')].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="precios">' + resumenPrecio(p) + '</div></div></button>';
    }).join('');
    $('#lista').innerHTML = html + (res.length > mostrar ? '<div style="padding:16px 0"><button class="btn gris ancho" id="ver-mas">Ver ' + Math.min(LIMITE, res.length - mostrar) + ' más</button></div>' : '');
    const vm = $('#ver-mas'); if (vm) vm.onclick = () => { mostrar += LIMITE; pintarLista(); };
  }

  function pintarChips() {
    const conteo = {}; datos.productos.forEach(p => conteo[p.categoria_id] = (conteo[p.categoria_id] || 0) + 1);
    $('#chips').innerHTML = '<button class="chip' + (catSel ? '' : ' activo') + '" data-c="">Todas</button>' +
      datos.categorias.filter(c => conteo[c.id]).map(c => '<button class="chip' + (catSel === String(c.id) ? ' activo' : '') + '" data-c="' + c.id + '">' + icono(c.icono, 16) + T.esc(c.nombre) + '</button>').join('');
  }

  function abrirDetalle(id) {
    const p = datos.productos.find(x => x.id == id); if (!p) return;
    const fotos = (p.fotos || []).length
      ? '<div class="galeria">' + p.fotos.map(f => '<img alt="' + T.esc(p.nombre) + '" src="' + T.esc(T.urlFoto(f)) + '">').join('') + '</div>'
      : '<div class="sin-foto">' + icono(p.categoria.icono, 64, 1.1) + '<span>Sin foto</span></div>';
    const hayDoc = p.presentaciones.some(x => x.mayoreo_por === 'Docena');
    const filas = p.presentaciones.map(x => {
      const caja = T.precioCaja(x);
      return '<tr class="' + (x.agotado ? 'agot' : '') + '"><td>' + (T.esc(x.nombre) || (p.presentaciones.length === 1 ? 'Precio' : '')) +
        (x.agotado ? ' <span class="pill agotado">AGOTADO</span>' : '') +
        (caja ? '<span class="nota-caja">Caja de ' + x.piezas_caja + ': ' + T.q(caja) + '</span>' : '') +
        '</td><td>' + (T.esc(T.precioMenor(x)) || '<span class="pill sinprecio">SIN PRECIO</span>') + '</td><td class="mayor">' + T.esc(T.precioMayor(x)) + '</td></tr>';
    }).join('');
    $('#det-hoja').innerHTML = '<div class="asa"></div><div class="fila entre" style="margin-bottom:10px"><span class="sub">Detalle</span><button class="btn-icono sin-borde" id="det-cerrar" aria-label="Cerrar">' + icono('cerrar') + '</button></div>' +
      fotos + '<div id="det-nombre" style="font-size:20px;font-weight:700;margin-top:14px">' + T.esc(p.nombre) + '</div>' +
      '<div class="etiquetas">' + [p.marca && p.marca.nombre, p.categoria.nombre].filter(Boolean).map(t => '<span class="etq">' + T.esc(t) + '</span>').join('') + '</div>' +
      (p.nombre_venta ? '<div class="obs">También conocido como: <b>' + T.esc(p.nombre_venta) + '</b></div>' : '') +
      (p.observaciones ? '<div class="obs"><b>Observaciones:</b> ' + T.esc(p.observaciones) + '</div>' : '') +
      '<div class="seccion"><span>' + (p.presentaciones.length > 1 ? 'PRESENTACIONES' : 'PRECIO') + '</span></div>' +
      '<table class="tabla-pres"><thead><tr><th></th><th>Menor</th><th>Mayor' + (hayDoc ? ' (doc. = docena)' : '') + '</th></tr></thead><tbody>' + filas + '</tbody></table>';
    $('#detalle').classList.remove('oculto');
    $('#det-cerrar').onclick = cerrarDetalle;
    history.pushState({ detalle: 1 }, '');
  }
  function cerrarDetalle() { if (!$('#detalle').classList.contains('oculto')) { $('#detalle').classList.add('oculto'); } }
  window.addEventListener('popstate', cerrarDetalle);
  $('#detalle').addEventListener('click', e => { if (e.target.id === 'detalle') history.back(); });

  // ---------- Catalogo ----------
  function productosCat() { return datos.productos.filter(p => String(p.categoria_id) === $('#cat-categoria').value); }
  function pintarCatalogo() {
    const ps = productosCat();
    $('#cat-lista').innerHTML = ps.map(p => '<label class="item' + (p.agotado ? ' apagado' : '') + '" style="cursor:pointer"><input type="checkbox" data-id="' + p.id + '"' + (marcados.has(p.id) ? ' checked' : '') + ' style="width:20px;height:20px">' +
      '<div class="info"><div class="nombre" style="font-size:14px">' + T.esc(p.nombre) + (p.agotado ? ' <span class="pill agotado">AGOTADO</span>' : '') + '</div><div class="meta">' + T.esc([p.marca && p.marca.nombre, p.presentaciones.length > 1 ? p.presentaciones.length + ' presentaciones' : ''].filter(Boolean).join(' · ')) + '</div></div></label>').join('') || '<div class="vacio">Esta categoría no tiene productos.</div>';
    const n = ps.filter(p => marcados.has(p.id)).length;
    $('#cat-cuenta').textContent = '3. PRODUCTOS (' + n + ' de ' + ps.length + ')';
    $('#cat-pdf').innerHTML = icono('compartir', 20) + (n ? 'Descargar o compartir PDF (' + n + ')' : 'Marca al menos un producto');
    $('#cat-pdf').disabled = !n;
  }
  function elegirCategoria() {
    marcados = new Set(productosCat().filter(p => !p.agotado).map(p => p.id));
    pintarCatalogo();
  }
  $('#cat-categoria').onchange = elegirCategoria;
  $('#cat-lista').addEventListener('change', e => { const id = +e.target.dataset.id; e.target.checked ? marcados.add(id) : marcados.delete(id); pintarCatalogo(); });
  $('#cat-todos').onclick = () => { const ps = productosCat(); const todos = ps.every(p => marcados.has(p.id)); ps.forEach(p => todos ? marcados.delete(p.id) : marcados.add(p.id)); pintarCatalogo(); };
  $('#cat-modo').onclick = e => { const b = e.target.closest('button'); if (!b) return; modoCat = b.dataset.m; [...$('#cat-modo').children].forEach(x => x.classList.toggle('activo', x === b)); };
  $('#cat-pdf').onclick = async () => {
    const cat = datos.categorias.find(c => String(c.id) === $('#cat-categoria').value);
    const ps = productosCat().filter(p => marcados.has(p.id)).map(p => Object.assign({}, p, { presentaciones: p.presentaciones.filter(x => !x.agotado || p.agotado) }));
    const b = $('#cat-pdf'); b.disabled = true;
    try {
      const blob = await TikalPDF.catalogo({ titulo: cat.nombre, productos: ps, modo: modoCat, alProgreso: (i, n) => { b.textContent = 'Preparando ' + i + ' de ' + n + '…'; } });
      const r = await TikalPDF.compartirODescargar(blob, 'Catalogo ' + cat.nombre + ' - Distribuidora Tikal.pdf');
      if (r === 'descargado') toast('Catálogo descargado');
    } catch (e) { console.error(e); toast('No se pudo crear el PDF'); }
    pintarCatalogo();
  };

  // ---------- Navegacion ----------
  document.querySelector('.nav').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('.nav button').forEach(x => x.classList.toggle('activo', x === b));
    $('#vista-buscar').classList.toggle('oculto', b.dataset.vista !== 'buscar');
    $('#vista-catalogo').classList.toggle('oculto', b.dataset.vista !== 'catalogo');
    if (b.dataset.vista === 'catalogo' && !$('#cat-lista').innerHTML) elegirCategoria();
    window.scrollTo(0, 0);
  };

  // ---------- Eventos de busqueda ----------
  let t; $('#q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { mostrar = LIMITE; pintarLista(); }, 120); });
  $('#f-marca').onchange = () => { mostrar = LIMITE; pintarLista(); };
  $('#f-agotados').onchange = () => { mostrar = LIMITE; pintarLista(); };
  $('#chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; catSel = b.dataset.c; mostrar = LIMITE; pintarChips(); pintarLista(); };
  $('#lista').addEventListener('click', e => { const b = e.target.closest('.item'); if (b) abrirDetalle(b.dataset.id); });

  async function iniciar() {
    try {
      datos = await T.cargarCatalogo();
      // Los vendedores solo ven presentaciones con precio de venta; los productos sin ninguna se ocultan
      datos.productos = datos.productos.filter(p => {
        p.presentaciones = p.presentaciones.filter(x => !T.sinPrecio(x));
        p.agotado = p.presentaciones.length > 0 && p.presentaciones.every(x => x.agotado);
        p.sinPrecio = false;
        return p.presentaciones.length > 0;
      });
    } catch (e) {
      console.error(e);
      $('#lista').innerHTML = '<div class="vacio">No se pudieron cargar los precios. Revisa la conexión a internet e intenta de nuevo.</div>'; return;
    }
    if (T.demo) { $('#banda').textContent = 'Modo demostración: datos de la hoja de productos, sin conexión a la base de datos.'; $('#banda').classList.remove('oculto'); }
    else if (datos.sinConexion) { $('#banda').textContent = 'Sin conexión: mostrando los últimos precios guardados.'; $('#banda').classList.remove('oculto'); }
    const usados = new Set(datos.productos.map(p => p.marca_id));
    $('#f-marca').innerHTML = '<option value="">Marca: Todas</option>' + datos.marcas.filter(m => usados.has(m.id)).map(m => '<option value="' + m.id + '">' + T.esc(m.nombre) + '</option>').join('');
    const conteo = {}; datos.productos.forEach(p => conteo[p.categoria_id] = (conteo[p.categoria_id] || 0) + 1);
    $('#cat-categoria').innerHTML = datos.categorias.filter(c => conteo[c.id]).map(c => '<option value="' + c.id + '">' + T.esc(c.nombre) + ' (' + conteo[c.id] + ')</option>').join('');
    pintarChips(); pintarLista();
  }
  iniciar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
