// Panel de administrador
(function () {
  const T = window.Tikal, $ = s => document.querySelector(s), db = T.cliente;
  let D = null;               // {categorias, marcas, productos}
  let filtroStat = 'todos', vistaActual = 'productos', tabCat = 'cat', formatoLP = 'pdf';
  let edit = null;            // producto en edicion (copia)

  // ---------- utilidades ----------
  function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 3400); }
  function num(v) { if (v === null || v === undefined) return null; const s = String(v).replace(/[Qq,\s]/g, ''); if (s === '') return null; const n = Number(s); return isNaN(n) ? null : Math.round(n * 100) / 100; }
  function ent(v) { const n = num(v); return n === null ? null : Math.round(n); }
  function costoDe(pr) { const c = Array.isArray(pr.costos) ? pr.costos[0] : pr.costos; return c || null; }
  function err(e) { console.error(e); toast('Error: ' + (e && e.message ? e.message : 'no se pudo guardar')); }
  function modal(html, alAbrir) {
    $('#modal-hoja').innerHTML = '<div class="asa"></div>' + html; $('#modal').classList.remove('oculto');
    if (alAbrir) alAbrir($('#modal-hoja'));
  }
  function cerrarModal() { $('#modal').classList.add('oculto'); $('#modal-hoja').innerHTML = ''; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrarModal(); });
  function confirmar(texto, boton, peligro) {
    return new Promise(res => {
      modal('<div style="font-size:17px;font-weight:700">' + texto + '</div><div class="grid2" style="margin-top:18px"><button class="btn gris" id="m-no">Cancelar</button><button class="btn ' + (peligro ? 'peligro' : '') + '" id="m-si">' + boton + '</button></div>', h => {
        h.querySelector('#m-no').onclick = () => { cerrarModal(); res(false); };
        h.querySelector('#m-si').onclick = () => { cerrarModal(); res(true); };
      });
    });
  }
  function pedirTexto(titulo, valor) {
    return new Promise(res => {
      modal('<div style="font-size:17px;font-weight:700">' + titulo + '</div><label class="campo">Nombre<input id="m-txt" value="' + T.esc(valor || '') + '"></label><div class="grid2" style="margin-top:18px"><button class="btn gris" id="m-no">Cancelar</button><button class="btn" id="m-si">Guardar</button></div>', h => {
        const i = h.querySelector('#m-txt'); i.focus();
        h.querySelector('#m-no').onclick = () => { cerrarModal(); res(null); };
        h.querySelector('#m-si').onclick = () => { const v = i.value.trim(); cerrarModal(); res(v || null); };
        i.onkeydown = e => { if (e.key === 'Enter') h.querySelector('#m-si').click(); };
      });
    });
  }

  // ---------- acceso a datos ----------
  const R = {
    async cargar() {
      if (T.demo) {
        const base = await T.cargarCatalogo();
        base.productos.forEach(p => p.activo = true);
        return base;
      }
      const [c, m, p] = await Promise.all([
        db.from('categorias').select('*'), db.from('marcas').select('*'),
        db.from('productos').select('*, presentaciones(*, costos(*))').limit(5000)
      ]);
      const e = c.error || m.error || p.error; if (e) throw e;
      return T.armar(c.data, m.data, p.data);
    },
    async guardarProducto(p, eliminadas) {
      if (T.demo) { if (!p.id) p.id = Date.now(); p.presentaciones.forEach(x => { if (!x.id) x.id = Math.random(); }); return p; }
      const fila = { nombre: p.nombre, categoria_id: p.categoria_id, marca_id: p.marca_id, nombre_venta: p.nombre_venta || null, observaciones: p.observaciones || null, fotos: p.fotos || [], activo: true };
      let id = p.id;
      if (id) { const r = await db.from('productos').update(fila).eq('id', id); if (r.error) throw r.error; }
      else { const r = await db.from('productos').insert(fila).select('id').single(); if (r.error) throw r.error; id = r.data.id; }
      if (eliminadas.length) { const r = await db.from('presentaciones').delete().in('id', eliminadas); if (r.error) throw r.error; }
      for (let i = 0; i < p.presentaciones.length; i++) {
        const x = p.presentaciones[i];
        const f = { producto_id: id, nombre: x.nombre || null, orden: i, precio_menor: x.precio_menor, precio_menor_texto: x.precio_menor_texto || null, precio_mayor: x.precio_mayor, mayoreo_por: x.mayoreo_por || 'Unidad', vende_caja: !!x.vende_caja, piezas_caja: x.piezas_caja, agotado: !!x.agotado };
        let pid = x.id;
        if (pid) { const r = await db.from('presentaciones').update(f).eq('id', pid); if (r.error) throw r.error; }
        else { const r = await db.from('presentaciones').insert(f).select('id').single(); if (r.error) throw r.error; pid = r.data.id; }
        if (x._costoCambio) { const r = await db.from('costos').upsert({ presentacion_id: pid, costo_unidad: x._costo }, { onConflict: 'presentacion_id' }); if (r.error) throw r.error; }
      }
      return { id };
    },
    async eliminarProducto(id) { if (T.demo) return; const r = await db.from('productos').delete().eq('id', id); if (r.error) throw r.error; },
    async agotadoProducto(id, valor) { if (T.demo) return; const r = await db.from('presentaciones').update({ agotado: valor }).eq('producto_id', id); if (r.error) throw r.error; },
    async guardar(tabla, fila) {
      if (T.demo) { if (!fila.id) fila.id = Date.now(); return fila; }
      const r = fila.id ? await db.from(tabla).update(fila).eq('id', fila.id).select().single() : await db.from(tabla).insert(fila).select().single();
      if (r.error) throw r.error; return r.data;
    },
    async borrar(tabla, id) { if (T.demo) return; const r = await db.from(tabla).delete().eq('id', id); if (r.error) throw r.error; },
    async subirFoto(archivo, pid) {
      const blob = await reducirImagen(archivo);
      if (T.demo) return URL.createObjectURL(blob);
      const ruta = (pid || 'nuevo') + '/' + Date.now() + '.jpg';
      const r = await db.storage.from('fotos').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false });
      if (r.error) throw r.error; return ruta;
    },
    async borrarFoto(ruta) { if (T.demo || /^blob:|^https?:/.test(ruta)) return; await db.storage.from('fotos').remove([ruta]); },
    async actualizarPrecios(cambios) {
      if (T.demo) return;
      for (const c of cambios) {
        const f = {}; if ('precio_menor' in c) f.precio_menor = c.precio_menor; if ('precio_mayor' in c) f.precio_mayor = c.precio_mayor;
        if (Object.keys(f).length) { const r = await db.from('presentaciones').update(f).eq('id', c.id); if (r.error) throw r.error; }
        if ('costo' in c) { const r = await db.from('costos').upsert({ presentacion_id: c.id, costo_unidad: c.costo }, { onConflict: 'presentacion_id' }); if (r.error) throw r.error; }
      }
    }
  };

  function reducirImagen(archivo) {
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const max = 1200, e = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => b ? ok(b) : mal(new Error('imagen')), 'image/jpeg', 0.85);
        URL.revokeObjectURL(img.src);
      };
      img.onerror = () => mal(new Error('No se pudo leer la foto'));
      img.src = URL.createObjectURL(archivo);
    });
  }

  // ---------- ingreso ----------
  // Se entra con el numero de telefono: 5555 1234 / +502 5555-1234 -> 55551234@tikal.app
  function usuarioDesde(v) {
    v = (v || '').trim().toLowerCase();
    if (/[a-z@]/.test(v)) return v;              // tambien acepta usuario o correo
    let d = v.replace(/\D/g, '');
    if (d.length === 11 && d.startsWith('502')) d = d.slice(3);
    return d;
  }
  async function nombreAdmin(respaldo) {
    if (T.demo) return 'Administrador';
    try {
      const u = (await db.auth.getUser()).data.user;
      const r = await db.from('admins').select('nombre').eq('user_id', u.id).single();
      if (r.data && r.data.nombre) return r.data.nombre;
    } catch (e) { }
    return respaldo;
  }
  $('#f-login').onsubmit = async e => {
    e.preventDefault(); $('#l-error').textContent = '';
    const u = usuarioDesde($('#l-usuario').value), clave = $('#l-clave').value;
    $('#l-entrar').disabled = true; $('#l-entrar').textContent = 'Entrando…';
    try {
      if (!T.demo) {
        if (!u) throw new Error('Escribe tu número de teléfono');
        const correo = u.includes('@') ? u : u + '@' + (T.config.dominioUsuarios || 'tikal.app');
        const r = await db.auth.signInWithPassword({ email: correo, password: clave });
        if (r.error) throw new Error('Usuario o contraseña incorrectos');
        const a = await db.rpc('es_admin'); if (a.error || !a.data) { await db.auth.signOut(); throw new Error('Este usuario no es administrador'); }
      }
      await entrar(await nombreAdmin(u));
    } catch (x) { $('#l-error').textContent = x.message || 'No se pudo entrar'; }
    $('#l-entrar').disabled = false; $('#l-entrar').textContent = 'Entrar';
  };
  $('#b-salir').onclick = async () => { if (!T.demo) await db.auth.signOut(); location.reload(); };

  async function entrar(nombre) {
    $('#quien').textContent = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    $('#v-login').classList.add('oculto'); $('#nav').classList.remove('oculto');
    $('#p-lista').innerHTML = '<div class="cargando">Cargando productos…</div>';
    mostrar('productos');
    try { D = await R.cargar(); } catch (e) { err(e); return; }
    llenarSelects(); pintarProductos();
  }

  // ---------- navegacion ----------
  function mostrar(v) {
    vistaActual = v;
    ['productos', 'editar', 'categorias', 'lista', 'qr'].forEach(x => $('#v-' + x).classList.toggle('oculto', x !== v));
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('activo', b.dataset.v === v));
    $('#nav').classList.toggle('oculto', v === 'editar');
    if (v === 'categorias') pintarCategorias();
    if (v === 'qr') pintarQR();
    window.scrollTo(0, 0);
  }
  $('#nav').onclick = e => { const b = e.target.closest('button'); if (b) mostrar(b.dataset.v); };

  // ---------- productos ----------
  function llenarSelects() {
    $('#p-cat').innerHTML = '<option value="">Categoría: Todas</option>' + D.categorias.map(c => '<option value="' + c.id + '">' + T.esc(c.nombre) + '</option>').join('');
    $('#lp-cat').innerHTML = '<option value="">Todas las categorías</option>' + D.categorias.map(c => '<option value="' + c.id + '">' + T.esc(c.nombre) + '</option>').join('');
  }
  function recalcular(p) { p.agotado = p.presentaciones.length > 0 && p.presentaciones.every(x => x.agotado); p.sinPrecio = p.presentaciones.every(T.sinPrecio); p._busca = T.normalizar([p.nombre, p.nombre_venta, p.marca && p.marca.nombre, p.categoria.nombre].concat(p.presentaciones.map(x => x.nombre)).join(' ')); }
  function pintarStats() {
    const ps = D.productos;
    const n = { todos: ps.length, agotados: ps.filter(p => p.presentaciones.some(x => x.agotado)).length, sinprecio: ps.filter(p => p.presentaciones.some(T.sinPrecio)).length, sinfoto: ps.filter(p => !(p.fotos || []).length).length };
    const et = { todos: 'Productos', agotados: 'Agotados', sinprecio: 'Sin precio', sinfoto: 'Sin foto' };
    $('#stats').innerHTML = Object.keys(et).map(k => '<button class="stat' + (filtroStat === k ? ' activo' : '') + (k === 'agotados' && n[k] ? ' rojo' : '') + '" data-s="' + k + '"><b>' + n[k] + '</b><span>' + et[k] + '</span></button>').join('');
  }
  $('#stats').onclick = e => { const b = e.target.closest('.stat'); if (!b) return; filtroStat = b.dataset.s; pintarProductos(); };
  function pintarProductos() {
    pintarStats();
    const q = T.normalizar($('#p-q').value).split(' ').filter(Boolean), cat = $('#p-cat').value;
    const res = D.productos.filter(p => (!cat || String(p.categoria_id) === cat) && q.every(w => p._busca.includes(w)) &&
      (filtroStat === 'todos' || (filtroStat === 'agotados' && p.presentaciones.some(x => x.agotado)) || (filtroStat === 'sinprecio' && p.presentaciones.some(T.sinPrecio)) || (filtroStat === 'sinfoto' && !(p.fotos || []).length)));
    $('#p-conteo').textContent = res.length + ' productos';
    $('#p-lista').innerHTML = res.slice(0, 200).map(p => {
      const pr = p.presentaciones, c0 = pr[0] ? costoDe(pr[0]) : null;
      const nAg = pr.filter(x => x.agotado).length;
      const linea = pr.length === 1 ? [c0 && c0.costo_unidad != null ? 'Compra ' + T.q(c0.costo_unidad) : '', T.precioMenor(pr[0]) && 'Menor ' + T.precioMenor(pr[0]), T.precioMayor(pr[0]) && 'Mayor ' + T.precioMayor(pr[0])].filter(Boolean).join(' · ') : pr.length + ' presentaciones';
      return '<div class="item' + (p.agotado ? ' apagado' : '') + '"><button class="fila" style="flex:1;min-width:0;gap:12px;background:none;border:0;padding:0;text-align:left;cursor:pointer" data-editar="' + p.id + '">' +
        ((p.fotos || []).length ? '<div class="miniatura" style="width:52px;height:52px"><img loading="lazy" alt="" src="' + T.esc(T.urlFoto(p.fotos[0])) + '"></div>' : '<div class="miniatura" style="width:52px;height:52px">' + icono(p.categoria.icono, 26, 1.4) + '</div>') +
        '<div class="info"><div class="nombre" style="font-size:14px">' + T.esc(p.nombre) + '</div><div class="meta">' + T.esc([p.marca && p.marca.nombre, p.categoria.nombre].filter(Boolean).join(' · ')) +
        (nAg && !p.agotado ? ' · <b style="color:var(--rojo)">' + nAg + ' agotada' + (nAg > 1 ? 's' : '') + '</b>' : '') + (p.agotado ? ' · <b style="color:var(--rojo)">Agotado</b>' : '') + '</div>' +
        '<div class="meta" style="color:#3D4350">' + (p.sinPrecio ? '<span class="pill sinprecio">SIN PRECIO</span> ' : '') + T.esc(linea) + '</div></div></button>' +
        '<button class="switch" role="switch" aria-label="Disponible" aria-checked="' + (!p.agotado) + '" data-sw="' + p.id + '"><span></span></button></div>';
    }).join('') + (res.length > 200 ? '<p class="aviso" style="text-align:center;padding:14px">Mostrando 200 de ' + res.length + '. Usa el buscador para encontrar los demás.</p>' : '') || '<div class="vacio">Sin resultados.</div>';
  }
  let tq; $('#p-q').oninput = () => { clearTimeout(tq); tq = setTimeout(pintarProductos, 150); };
  $('#p-cat').onchange = pintarProductos;
  $('#p-lista').onclick = async e => {
    const sw = e.target.closest('[data-sw]');
    if (sw) {
      const p = D.productos.find(x => x.id == sw.dataset.sw), nuevo = !p.agotado;
      try { await R.agotadoProducto(p.id, nuevo); p.presentaciones.forEach(x => x.agotado = nuevo); recalcular(p); pintarProductos(); toast(p.nombre + (nuevo ? ': agotado' : ': disponible')); } catch (x) { err(x); }
      return;
    }
    const ed = e.target.closest('[data-editar]'); if (ed) abrirEditar(D.productos.find(x => x.id == ed.dataset.editar));
  };
  $('#b-nuevo').onclick = () => abrirEditar(null);

  // ---------- editar ----------
  function abrirEditar(p) {
    edit = p ? JSON.parse(JSON.stringify({ id: p.id, nombre: p.nombre, categoria_id: p.categoria_id, marca_id: p.marca_id, nombre_venta: p.nombre_venta, observaciones: p.observaciones, fotos: p.fotos || [], presentaciones: p.presentaciones }))
      : { id: null, nombre: '', categoria_id: $('#p-cat').value ? +$('#p-cat').value : (D.categorias[0] && D.categorias[0].id), marca_id: null, nombre_venta: '', observaciones: '', fotos: [], presentaciones: [{ nombre: '', precio_menor: null, precio_mayor: null, mayoreo_por: 'Unidad', agotado: false }] };
    edit._eliminadas = []; edit._fotosQuitadas = [];
    edit.presentaciones.forEach(x => { const c = costoDe(x); x._costo = c ? c.costo_unidad : null; x._compra = c; });
    $('#e-titulo').textContent = p ? 'Editar producto' : 'Nuevo producto';
    pintarEditar(); mostrar('editar');
  }
  function opciones(lista, sel, vacio, nueva) {
    return (vacio ? '<option value="">' + vacio + '</option>' : '') + lista.map(x => '<option value="' + x.id + '"' + (x.id == sel ? ' selected' : '') + '>' + T.esc(x.nombre) + '</option>').join('') + '<option value="__nueva">' + nueva + '</option>';
  }
  function pintarEditar() {
    const e = edit;
    const fotos = e.fotos.map((f, i) => '<div class="foto"><img alt="" src="' + T.esc(T.urlFoto(f)) + '"><button aria-label="Quitar foto" data-qfoto="' + i + '">' + icono('cerrar', 16, 2) + '</button></div>').join('');
    const pres = e.presentaciones.map((x, i) => {
      const c = x._compra;
      return '<div class="pres-card' + (x.agotado ? ' agot' : '') + '" data-i="' + i + '">' +
        '<div class="fila"><input data-k="nombre" value="' + T.esc(x.nombre || '') + '" placeholder="' + (e.presentaciones.length > 1 ? 'Ej. #4, Rojo, 20 L' : 'Presentación (opcional)') + '" aria-label="Nombre de la presentación" style="flex:1;min-width:0;height:40px;padding:0 10px;border:1px solid var(--linea);border-radius:8px;font-weight:600">' +
        '<button class="btn-icono sin-borde" data-quitar="' + i + '" aria-label="Quitar presentación">' + icono('basura', 18) + '</button></div>' +
        '<div class="grid3"><label class="mini">Compra (pieza)<input class="compra" data-k="_costo" inputmode="decimal" value="' + (x._costo ?? '') + '"></label>' +
        '<label class="mini">Por menor<input data-k="precio_menor" inputmode="decimal" value="' + (x.precio_menor ?? '') + '" placeholder="' + T.esc(x.precio_menor_texto || '') + '"></label>' +
        '<label class="mini">Por mayor<input data-k="precio_mayor" inputmode="decimal" value="' + (x.precio_mayor ?? '') + '"></label></div>' +
        '<div class="grid3"><label class="mini">Mayoreo por<select data-k="mayoreo_por"><option' + (x.mayoreo_por !== 'Docena' ? ' selected' : '') + '>Unidad</option><option' + (x.mayoreo_por === 'Docena' ? ' selected' : '') + '>Docena</option></select></label>' +
        '<label class="mini">Menor especial<input data-k="precio_menor_texto" value="' + T.esc(x.precio_menor_texto || '') + '" placeholder="ej. 3 x Q10"></label>' +
        '<label class="mini">Piezas por caja<input data-k="piezas_caja" inputmode="numeric" value="' + (x.piezas_caja ?? '') + '"></label></div>' +
        '<div class="fila entre" style="margin-top:10px"><label class="check"><input type="checkbox" data-k="vende_caja"' + (x.vende_caja ? ' checked' : '') + '> Mostrar precio por caja</label>' +
        '<label class="check" style="color:' + (x.agotado ? 'var(--rojo)' : '#3D4350') + ';font-weight:600">Agotado <button type="button" class="switch" role="switch" aria-label="Agotado" aria-checked="' + !!x.agotado + '" data-ag="' + i + '"><span></span></button></label></div>' +
        (c && (c.proveedor || c.factura) ? '<div class="compra-info">Última compra: ' + T.esc([c.proveedor, c.fecha_factura, c.unidad_compra && (c.unidad_compra + (c.piezas_por_unidad > 1 ? ' (' + c.piezas_por_unidad + ' pzs)' : '')), c.costo_factura != null && T.q(c.costo_factura)].filter(Boolean).join(' · ')) + (c.costo_anterior != null ? '<br>Compra anterior: ' + T.q(c.costo_anterior) + (c.fecha_anterior ? ' (' + c.fecha_anterior + ')' : '') : '') + (c.nombre_factura ? '<br>Factura: ' + T.esc(c.nombre_factura) : '') + '</div>' : '') +
        '</div>';
    }).join('');
    $('#e-cuerpo').innerHTML =
      '<div class="seccion">FOTOS (OPCIONAL)</div><div class="fotos">' + fotos + '<label class="foto-add">' + icono('camara', 24) + 'Tomar foto<input type="file" accept="image/*" capture="environment" class="e-foto" hidden></label>' +
      '<label class="foto-add">' + icono('imagen', 24) + 'Galería<input type="file" accept="image/*" class="e-foto" hidden multiple></label></div>' +
      '<label class="campo">Nombre<input id="e-nombre" value="' + T.esc(e.nombre) + '" required></label>' +
      '<div class="grid2"><label class="campo">Categoría<select id="e-cat">' + opciones(D.categorias, e.categoria_id, '', '+ Nueva categoría') + '</select></label>' +
      '<label class="campo">Marca<select id="e-marca">' + opciones(D.marcas, e.marca_id, 'Sin marca', '+ Nueva marca') + '</select></label></div>' +
      '<label class="campo">También conocido como<input id="e-venta" value="' + T.esc(e.nombre_venta || '') + '" placeholder="Nombre que usan en la tienda"></label>' +
      '<label class="campo">Observaciones<textarea id="e-obs" placeholder="Material, medidas, cómo se vende…">' + T.esc(e.observaciones || '') + '</textarea></label>' +
      '<div class="seccion" style="margin-top:22px">PRESENTACIONES Y PRECIOS</div>' +
      '<div class="tarjeta fila" style="padding:10px 12px;font-size:12px;color:#3D4350">' + icono('ojoNo', 16) + 'El precio de compra solo lo ven los administradores.</div>' +
      pres + '<button class="btn sec ancho" id="e-addpres" style="margin-top:12px;border-style:dashed">' + icono('mas', 18) + 'Agregar presentación</button>' +
      '<p class="aviso" style="margin-top:8px">Un producto sencillo, como una cubeta, lleva una sola presentación sin nombre. "Menor especial" sirve para precios como "3 x Q10".</p>' +
      (e.id ? '<button class="btn peligro ancho" id="e-borrar" style="margin-top:24px">Eliminar producto</button>' : '');
  }
  // leer formulario a "edit"
  function leerEditar() {
    const e = edit;
    e.nombre = $('#e-nombre').value.trim(); e.nombre_venta = $('#e-venta').value.trim(); e.observaciones = $('#e-obs').value.trim();
    const cv = $('#e-cat').value, mv = $('#e-marca').value;
    if (cv && cv !== '__nueva') e.categoria_id = +cv;
    e.marca_id = mv && mv !== '__nueva' ? +mv : null;
    document.querySelectorAll('.pres-card').forEach(card => {
      const x = e.presentaciones[+card.dataset.i];
      card.querySelectorAll('[data-k]').forEach(inp => {
        const k = inp.dataset.k;
        if (k === 'vende_caja') x.vende_caja = inp.checked;
        else if (k === '_costo') { const v = num(inp.value); if (v !== x._costo) { x._costo = v; x._costoCambio = true; } }
        else if (k === 'precio_menor' || k === 'precio_mayor') x[k] = num(inp.value);
        else if (k === 'piezas_caja') x[k] = ent(inp.value);
        else x[k] = inp.value.trim();
      });
    });
  }
  $('#e-cuerpo').addEventListener('change', async ev => {
    const t = ev.target;
    if (t.classList.contains('e-foto')) {
      const archivos = [...t.files]; if (!archivos.length) return;
      toast('Subiendo foto…');
      for (const f of archivos) { try { edit.fotos.push(await R.subirFoto(f, edit.id)); } catch (x) { err(x); } }
      leerEditar(); pintarEditar(); return;
    }
    if ((t.id === 'e-cat' || t.id === 'e-marca') && t.value === '__nueva') {
      const tabla = t.id === 'e-cat' ? 'categorias' : 'marcas';
      const nombre = await pedirTexto(tabla === 'categorias' ? 'Nueva categoría' : 'Nueva marca');
      leerEditar();
      if (nombre) {
        try {
          const fila = await R.guardar(tabla, tabla === 'categorias' ? { nombre, icono: 'varios', orden: 99 } : { nombre });
          D[tabla].push(fila); D[tabla].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
          if (tabla === 'categorias') edit.categoria_id = fila.id; else edit.marca_id = fila.id;
          llenarSelects(); toast((tabla === 'categorias' ? 'Categoría' : 'Marca') + ' creada');
        } catch (x) { err(x); }
      }
      pintarEditar();
    }
  });
  $('#e-cuerpo').addEventListener('click', async ev => {
    const q = ev.target.closest('[data-qfoto]');
    if (q) { leerEditar(); edit._fotosQuitadas.push(edit.fotos.splice(+q.dataset.qfoto, 1)[0]); pintarEditar(); return; }
    const ag = ev.target.closest('[data-ag]');
    if (ag) { ev.preventDefault(); leerEditar(); const x = edit.presentaciones[+ag.dataset.ag]; x.agotado = !x.agotado; pintarEditar(); return; }
    const qp = ev.target.closest('[data-quitar]');
    if (qp) {
      leerEditar(); const i = +qp.dataset.quitar;
      if (edit.presentaciones.length === 1) { toast('El producto necesita al menos una presentación'); return; }
      const x = edit.presentaciones.splice(i, 1)[0]; if (x.id) edit._eliminadas.push(x.id); pintarEditar(); return;
    }
    if (ev.target.closest('#e-addpres')) { leerEditar(); edit.presentaciones.push({ nombre: '', precio_menor: null, precio_mayor: null, mayoreo_por: 'Unidad', agotado: false }); pintarEditar(); const cs = document.querySelectorAll('.pres-card'); cs[cs.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (ev.target.closest('#e-borrar')) {
      if (!await confirmar('¿Eliminar "' + T.esc(edit.nombre) + '"? Esta acción no se puede deshacer.', 'Eliminar', true)) return;
      try { await R.eliminarProducto(edit.id); for (const f of edit.fotos) await R.borrarFoto(f); D.productos = D.productos.filter(p => p.id !== edit.id); toast('Producto eliminado'); mostrar('productos'); pintarProductos(); } catch (x) { err(x); }
    }
  });
  $('#e-volver').onclick = () => { mostrar('productos'); };
  $('#e-guardar').onclick = async () => {
    leerEditar();
    if (!edit.nombre) { toast('Escribe el nombre del producto'); return; }
    if (!edit.categoria_id) { toast('Elige una categoría'); return; }
    const b = $('#e-guardar'); b.disabled = true; b.textContent = 'Guardando…';
    try {
      const r = await R.guardarProducto(edit, edit._eliminadas);
      for (const f of edit._fotosQuitadas) await R.borrarFoto(f);
      if (T.demo) toast('Modo demo: el cambio no se guarda en la base de datos');
      D = await R.cargar(); llenarSelects();
      if (!T.demo) toast('Producto guardado');
      mostrar('productos'); pintarProductos();
    } catch (x) { err(x); }
    b.disabled = false; b.textContent = 'Guardar';
  };

  // ---------- categorias y marcas ----------
  $('#c-tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tabCat = b.dataset.t; [...$('#c-tabs').children].forEach(x => x.classList.toggle('activo', x === b)); pintarCategorias(); };
  function pintarCategorias() {
    if (!D) return;
    $('#c-nueva').innerHTML = icono('mas', 18) + 'Nueva';
    const cuenta = {}; D.productos.forEach(p => { const k = tabCat === 'cat' ? p.categoria_id : p.marca_id; cuenta[k] = (cuenta[k] || 0) + 1; });
    const lista = tabCat === 'cat' ? D.categorias : D.marcas;
    $('#c-lista').innerHTML = lista.map(x => '<div class="fila-lista">' + (tabCat === 'cat' ? '<div class="ico-cat">' + icono(x.icono, 22, 1.5) + '</div>' : '') +
      '<span style="flex:1;font-weight:500">' + T.esc(x.nombre) + '</span><span class="sub">' + (cuenta[x.id] || 0) + '</span>' +
      '<button class="btn-icono sin-borde" data-ed="' + x.id + '" aria-label="Editar">' + icono('editar', 18) + '</button>' +
      '<button class="btn-icono sin-borde" data-del="' + x.id + '" aria-label="Eliminar"' + (cuenta[x.id] ? ' disabled style="opacity:.3"' : '') + '>' + icono('basura', 18) + '</button></div>').join('');
  }
  function editarCategoria(c) {
    let ic = c ? c.icono : 'varios';
    modal('<div style="font-size:17px;font-weight:700">' + (c ? 'Editar categoría' : 'Nueva categoría') + '</div><label class="campo">Nombre<input id="m-nom" value="' + T.esc(c ? c.nombre : '') + '"></label>' +
      '<div class="campo">Ícono (sale en productos sin foto)</div><div class="rejilla-iconos" id="m-ic">' + ICONOS_CATEGORIA.map(n => '<button type="button" data-ic="' + n + '"' + (n === ic ? ' class="activo"' : '') + ' aria-label="' + n + '">' + icono(n, 24, 1.5) + '</button>').join('') + '</div>' +
      '<div class="grid2" style="margin-top:18px"><button class="btn gris" id="m-no">Cancelar</button><button class="btn" id="m-si">Guardar</button></div>', h => {
        h.querySelector('#m-ic').onclick = e => { const b = e.target.closest('button'); if (!b) return; ic = b.dataset.ic; h.querySelectorAll('#m-ic button').forEach(x => x.classList.toggle('activo', x === b)); };
        h.querySelector('#m-no').onclick = cerrarModal;
        h.querySelector('#m-si').onclick = async () => {
          const nombre = h.querySelector('#m-nom').value.trim(); if (!nombre) return;
          try {
            const fila = await R.guardar('categorias', c ? { id: c.id, nombre, icono: ic } : { nombre, icono: ic, orden: 99 });
            if (c) Object.assign(c, { nombre, icono: ic }); else D.categorias.push(fila);
            D.categorias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            cerrarModal(); llenarSelects(); pintarCategorias(); toast('Categoría guardada');
          } catch (x) { err(x); }
        };
      });
  }
  $('#c-nueva').onclick = async () => {
    if (tabCat === 'cat') return editarCategoria(null);
    const nombre = await pedirTexto('Nueva marca'); if (!nombre) return;
    try { D.marcas.push(await R.guardar('marcas', { nombre })); D.marcas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')); pintarCategorias(); toast('Marca creada'); } catch (x) { err(x); }
  };
  $('#c-lista').onclick = async e => {
    const ed = e.target.closest('[data-ed]'), del = e.target.closest('[data-del]');
    const lista = tabCat === 'cat' ? D.categorias : D.marcas, tabla = tabCat === 'cat' ? 'categorias' : 'marcas';
    if (ed) {
      const x = lista.find(y => y.id == ed.dataset.ed);
      if (tabCat === 'cat') return editarCategoria(x);
      const nombre = await pedirTexto('Editar marca', x.nombre); if (!nombre) return;
      try { await R.guardar('marcas', { id: x.id, nombre }); x.nombre = nombre; pintarCategorias(); toast('Marca guardada'); } catch (y) { err(y); }
    }
    if (del && !del.disabled) {
      const x = lista.find(y => y.id == del.dataset.del);
      if (!await confirmar('¿Eliminar "' + T.esc(x.nombre) + '"?', 'Eliminar', true)) return;
      try { await R.borrar(tabla, x.id); D[tabla] = lista.filter(y => y !== x); llenarSelects(); pintarCategorias(); toast('Eliminado'); } catch (y) { err(y); }
    }
  };

  // ---------- lista de precios ----------
  $('#lp-compra').onchange = () => { $('#lp-aviso').hidden = !$('#lp-compra').checked; };
  $('#lp-formato').onclick = e => { const b = e.target.closest('button'); if (!b) return; formatoLP = b.dataset.f; [...$('#lp-formato').children].forEach(x => x.classList.toggle('activo', x === b)); };
  function filasLista() {
    const cat = $('#lp-cat').value, ag = $('#lp-agotados').checked;
    const ps = D.productos.filter(p => !cat || String(p.categoria_id) === cat);
    const filas = [];
    D.categorias.filter(c => !cat || String(c.id) === cat).forEach(c => {
      ps.filter(p => p.categoria_id === c.id).forEach(p => p.presentaciones.forEach(x => {
        if (!ag && x.agotado) return;
        filas.push({ cat: c.nombre, p, x, costo: (costoDe(x) || {}).costo_unidad ?? null });
      }));
    });
    return filas;
  }
  $('#lp-descargar').onclick = async () => {
    const men = $('#lp-menor').checked, may = $('#lp-mayor').checked, com = $('#lp-compra').checked;
    const filas = filasLista(); if (!filas.length) { toast('No hay productos con esos filtros'); return; }
    const cat = $('#lp-cat').value ? D.categorias.find(c => String(c.id) === $('#lp-cat').value).nombre : 'Todas';
    const nombreBase = 'Lista de precios ' + cat + (com ? ' (con compra)' : '');
    if (formatoLP === 'xlsx') {
      const cab = ['ID', 'Categoría', 'Producto', 'Presentación', 'Marca'];
      if (com) cab.push('Precio de compra'); if (men) cab.push('Precio por menor'); if (may) cab.push('Precio por mayor', 'Mayoreo por');
      cab.push('Agotado');
      const aoa = [cab].concat(filas.map(f => { const r = [f.x.id, f.cat, f.p.nombre, f.x.nombre || '', f.p.marca ? f.p.marca.nombre : '']; if (com) r.push(f.costo); if (men) r.push(f.x.precio_menor_texto || f.x.precio_menor); if (may) r.push(f.x.precio_mayor, f.x.mayoreo_por); r.push(f.x.agotado ? 'Sí' : ''); return r; }));
      const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = cab.map((c, i) => ({ wch: [8, 16, 40, 22, 14][i] || 14 }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Precios');
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      TikalPDF.descargar(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nombreBase + '.xlsx');
      return;
    }
    const cols = ['Producto', 'Presentación', 'Marca']; if (com) cols.push('Compra'); if (men) cols.push('Por menor'); if (may) cols.push('Por mayor');
    let ult = null; const body = [];
    filas.forEach(f => {
      if (f.cat !== ult) { const g = [f.cat].concat(Array(cols.length - 1).fill('')); g._grupo = true; body.push(g); ult = f.cat; }
      const r = [f.p.nombre + (f.x.agotado ? ' (agotado)' : ''), f.x.nombre || '', f.p.marca ? f.p.marca.nombre : ''];
      if (com) r.push(f.costo != null ? T.q(f.costo) : ''); if (men) r.push(T.precioMenor(f.x)); if (may) r.push(T.precioMayor(f.x)); body.push(r);
    });
    const blob = TikalPDF.listaPrecios({ titulo: 'Lista de precios', subtitulo: cat + (com ? ' · USO INTERNO' : ''), columnas: cols, filas: body });
    TikalPDF.descargar(blob, nombreBase + '.pdf');
  };
  $('#lp-archivo').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const wb = XLSX.read(await f.arrayBuffer());
      const filas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null });
      const porId = new Map(); D.productos.forEach(p => p.presentaciones.forEach(x => porId.set(String(x.id), { p, x })));
      const cambios = [];
      filas.forEach(r => {
        const it = porId.get(String(r['ID'])); if (!it) return;
        const c = { id: it.x.id, _p: it.p, _x: it.x, _txt: [] };
        if ('Precio por menor' in r && typeof r['Precio por menor'] !== 'string') { const v = num(r['Precio por menor']); if (v !== (it.x.precio_menor ?? null)) { c.precio_menor = v; c._txt.push('Menor ' + (T.q(it.x.precio_menor) || '—') + ' → ' + (T.q(v) || '—')); } }
        if ('Precio por mayor' in r) { const v = num(r['Precio por mayor']); if (v !== (it.x.precio_mayor ?? null)) { c.precio_mayor = v; c._txt.push('Mayor ' + (T.q(it.x.precio_mayor) || '—') + ' → ' + (T.q(v) || '—')); } }
        if ('Precio de compra' in r) { const v = num(r['Precio de compra']), ant = (costoDe(it.x) || {}).costo_unidad ?? null; if (v !== ant) { c.costo = v; c._txt.push('Compra ' + (T.q(ant) || '—') + ' → ' + (T.q(v) || '—')); } }
        if (c._txt.length) cambios.push(c);
      });
      if (!cambios.length) { $('#lp-cambios').innerHTML = '<p class="aviso" style="margin-top:12px">No hay precios distintos en el archivo.</p>'; return; }
      $('#lp-cambios').innerHTML = '<div class="seccion">' + cambios.length + ' CAMBIOS</div>' + cambios.slice(0, 300).map(c => '<div class="cambio"><b>' + T.esc(c._p.nombre) + (c._x.nombre ? ' · ' + T.esc(c._x.nombre) : '') + '</b><br>' + T.esc(c._txt.join('  ·  ')) + '</div>').join('') +
        '<div class="grid2" style="margin-top:14px"><button class="btn gris" id="lp-cancelar">Cancelar</button><button class="btn" id="lp-aplicar">Guardar cambios</button></div>';
      $('#lp-cancelar').onclick = () => { $('#lp-cambios').innerHTML = ''; };
      $('#lp-aplicar').onclick = async () => {
        $('#lp-aplicar').disabled = true; $('#lp-aplicar').textContent = 'Guardando…';
        try { await R.actualizarPrecios(cambios); D = await R.cargar(); $('#lp-cambios').innerHTML = ''; toast(T.demo ? 'Modo demo: los cambios no se guardan' : cambios.length + ' precios actualizados'); pintarProductos(); }
        catch (x) { err(x); $('#lp-aplicar').disabled = false; $('#lp-aplicar').textContent = 'Guardar cambios'; }
      };
    } catch (x) { err(x); }
  };

  // ---------- QR ----------
  function urlConsulta() { return location.href.replace(/admin\.html.*$/, '').replace(/[?#].*$/, ''); }
  function pintarQR() {
    const url = urlConsulta();
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    $('#qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    $('#qr-url').textContent = url;
  }
  $('#qr-descargar').onclick = async () => {
    const url = urlConsulta(), qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const n = qr.getModuleCount(), cel = 16, m = 4, lado = (n + m * 2) * cel;
    const logo = await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'img/logo.png'; });
    const lw = Math.round(lado * 0.8), lh = logo ? Math.round(lw * logo.height / logo.width) : 0;
    const arriba = logo ? lh + 40 : 0, alto = arriba + lado + 150;
    const c = document.createElement('canvas'); c.width = lado; c.height = alto; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, lado, alto);
    if (logo) g.drawImage(logo, (lado - lw) / 2, 30, lw, lh);
    g.fillStyle = '#1A1D24';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + m) * cel, arriba + (r + m) * cel, cel, cel);
    g.fillStyle = '#1A1D24'; g.font = 'bold 44px Inter, Arial, sans-serif'; g.textAlign = 'center';
    g.fillText(T.config.negocio || 'Distribuidora Tikal', lado / 2, arriba + lado + 50);
    g.fillStyle = '#5A6270'; g.font = '32px Inter, Arial, sans-serif'; g.fillText('Escanea para consultar precios', lado / 2, arriba + lado + 105);
    c.toBlob(b => TikalPDF.descargar(b, 'QR consulta de precios.png'));
  };
  $('#qr-copiar').onclick = async () => { try { await navigator.clipboard.writeText(urlConsulta()); toast('Enlace copiado'); } catch (e) { toast(urlConsulta()); } };

  // ---------- iconos y arranque ----------
  $('#ico-ver').innerHTML = icono('ojo'); $('#b-salir').innerHTML = icono('salir'); $('#ico-buscar').innerHTML = icono('buscar', 20);
  $('#b-nuevo').innerHTML = icono('mas', 20) + 'Nuevo producto'; $('#e-volver').innerHTML = icono('volver');
  $('#lp-descargar').innerHTML = icono('descargar', 20) + 'Descargar lista'; $('#ico-subir').innerHTML = icono('subir', 22);
  $('#qr-descargar').innerHTML = icono('descargar', 20) + 'Descargar QR';
  const nb = document.querySelectorAll('#nav button');
  nb[0].innerHTML = icono('productos') + 'Productos'; nb[1].innerHTML = icono('lista') + 'Categorías'; nb[2].innerHTML = icono('documento') + 'Lista de precios'; nb[3].innerHTML = icono('qr') + 'QR';

  (async () => {
    if (T.demo) {
      $('#banda').textContent = 'Modo demostración: entra con cualquier usuario. Los cambios no se guardan.'; $('#banda').classList.remove('oculto');
      return;
    }
    const s = await db.auth.getSession();
    if (s.data && s.data.session) {
      const a = await db.rpc('es_admin');
      if (a.data) { await entrar(await nombreAdmin((s.data.session.user.email || '').split('@')[0])); return; }
      await db.auth.signOut();
    }
  })();
})();
