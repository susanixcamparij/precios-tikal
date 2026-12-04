// Generacion de PDF: catalogo con fotos/iconos y lista de precios
(function () {
  const VERDE = [0, 75, 172], GRIS = [90, 98, 112], TINTA = [26, 29, 36];
  const cacheIcono = {};

  function iconoPNG(nombre) {
    if (cacheIcono[nombre]) return Promise.resolve(cacheIcono[nombre]);
    return new Promise(res => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 24 24" fill="none" stroke="#6E7685" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="' + iconoPath(nombre) + '"/></svg>';
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = 240; c.height = 240;
        c.getContext('2d').drawImage(img, 0, 0);
        cacheIcono[nombre] = c.toDataURL('image/png'); res(cacheIcono[nombre]);
      };
      img.onerror = () => res(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  async function fotoJPG(url) {
    try {
      const r = await fetch(url, { mode: 'cors' });
      if (!r.ok) return null;
      const b = await r.blob();
      const bmp = await createImageBitmap(b);
      const lado = 500, esc = Math.min(1, lado / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * esc); c.height = Math.round(bmp.height * esc);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return { data: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height };
    } catch (e) { return null; }
  }

  function lineaPrecio(p, modo) {
    const T = window.Tikal;
    const men = T.precioMenor(p), may = T.precioMayor(p);
    if (modo === 'menor') return men || may || 'Sin precio';
    if (modo === 'mayor') return may || men || 'Sin precio';
    if (!men && !may) return 'Sin precio';
    return [men && ('Menor ' + men), may && ('Mayor ' + may)].filter(Boolean).join('   ');
  }

  let LOGO = null;
  async function cargarLogo() {
    if (LOGO) return;
    try {
      const b = await (await fetch('img/logo.png')).blob();
      LOGO = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
    } catch (e) { LOGO = null; }
  }
  function encabezado(doc, titulo, subtitulo) {
    const C = window.Tikal.config;
    const X = LOGO ? 150 : 80;
    if (LOGO) doc.addImage(LOGO, 'PNG', 36, 26, 104, 42);
    else { doc.setFillColor(...VERDE); doc.roundedRect(36, 30, 34, 34, 6, 6, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('DT', 53, 52, { align: 'center' }); }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...TINTA); doc.setFontSize(15); doc.text(C.negocio || 'Distribuidora Tikal', X, 45);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GRIS);
    doc.text([C.ubicacion, C.telefono ? 'Tel. ' + C.telefono : ''].filter(Boolean).join('  ·  '), X, 58);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(...VERDE); doc.text(titulo, 576, 45, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...GRIS); doc.text(subtitulo, 576, 58, { align: 'right' });
    doc.setDrawColor(...VERDE); doc.setLineWidth(1.5); doc.line(36, 72, 576, 72);
  }
  function pie(doc) {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GRIS);
      doc.setDrawColor(227, 230, 235); doc.setLineWidth(0.5); doc.line(36, 760, 576, 760);
      doc.text('Precios sujetos a cambio sin previo aviso.', 36, 772);
      doc.text('Página ' + i + ' de ' + n, 576, 772, { align: 'right' });
    }
  }
  function fechaHoy() { return new Date().toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' }); }

  // productos: [{nombre, marca, categoria, fotos, presentaciones:[...]}]  (solo las presentaciones elegidas)
  async function catalogo({ titulo, productos, modo, alProgreso }) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    await cargarLogo();
    const etiquetaModo = { menor: 'Precios por menor', mayor: 'Precios por mayor', ambos: 'Precios por menor y por mayor' }[modo];
    encabezado(doc, titulo, etiquetaModo + ' · ' + fechaHoy());
    const COL = 3, GAP = 12, W = (540 - GAP * (COL - 1)) / COL, IMG = 110, H = 214;
    let x0 = 36, y = 86, col = 0;
    for (let i = 0; i < productos.length; i++) {
      const p = productos[i];
      if (alProgreso) alProgreso(i + 1, productos.length);
      if (y + H > 752) { doc.addPage(); y = 40; }
      const x = x0 + col * (W + GAP);
      doc.setDrawColor(227, 230, 235); doc.setLineWidth(0.8); doc.roundedRect(x, y, W, H, 8, 8, 'S');
      doc.setFillColor(242, 245, 243); doc.roundedRect(x + 0.5, y + 0.5, W - 1, IMG, 8, 8, 'F'); doc.rect(x + 0.5, y + IMG - 8, W - 1, 8, 'F');
      let puesto = false;
      if (p.fotos && p.fotos.length) {
        const f = await fotoJPG(window.Tikal.urlFoto(p.fotos[0]));
        if (f) {
          const esc = Math.min((W - 12) / f.w, (IMG - 12) / f.h), w = f.w * esc, h = f.h * esc;
          doc.addImage(f.data, 'JPEG', x + (W - w) / 2, y + (IMG - h) / 2, w, h);
          puesto = true;
        }
      }
      if (!puesto) {
        const ic = await iconoPNG(p.categoria.icono);
        if (ic) doc.addImage(ic, 'PNG', x + W / 2 - 30, y + IMG / 2 - 30, 60, 60);
      }
      let ty = y + IMG + 16;
      doc.setTextColor(...TINTA); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
      const nom = doc.splitTextToSize(p.nombre, W - 16).slice(0, 2);
      doc.text(nom, x + 8, ty); ty += nom.length * 11;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GRIS);
      doc.text(doc.splitTextToSize([p.marca && p.marca.nombre, p.categoria.nombre].filter(Boolean).join(' · '), W - 16)[0], x + 8, ty); ty += 12;
      let pres = p.presentaciones;
      const unicos = new Set(pres.map(pr => lineaPrecio(pr, modo)));
      if (pres.length > 1 && unicos.size === 1) {
        // todas las presentaciones con el mismo precio: un precio y la lista de opciones
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...VERDE);
        doc.text([...unicos][0], x + 8, ty + 2); ty += 14;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...TINTA);
        const ops = doc.splitTextToSize('Opciones: ' + pres.map(pr => pr.nombre).filter(Boolean).join(', '), W - 16);
        const caben = Math.max(1, Math.floor((y + H - 6 - ty) / 9));
        doc.text(ops.slice(0, caben), x + 8, ty);
        pres = [];
      }
      const max = Math.max(1, Math.floor((y + H - 8 - ty) / 11));
      pres.slice(0, pres.length > max ? max - 1 : max).forEach(pr => {
        const precio = lineaPrecio(pr, modo);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...TINTA);
        if (pr.nombre) doc.text(doc.splitTextToSize(pr.nombre, W * 0.48)[0], x + 8, ty);
        doc.setFont('helvetica', 'bold'); doc.setTextColor(...VERDE);
        doc.text(precio, x + W - 8, ty, { align: 'right', maxWidth: pr.nombre ? W * 0.5 : W - 16 });
        ty += 11;
      });
      if (pres.length > max && pres.length) { doc.setFont('helvetica', 'normal'); doc.setTextColor(...GRIS); doc.text('y ' + (pres.length - max + 1) + ' presentaciones más', x + 8, ty); }
      col++; if (col === COL) { col = 0; y += H + GAP; }
    }
    pie(doc);
    return doc.output('blob');
  }

  // filas: [[...]], columnas: ['Producto', ...]
  function listaPrecios({ titulo, subtitulo, columnas, filas }) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    encabezado(doc, titulo, subtitulo + ' · ' + fechaHoy());
    doc.autoTable({
      head: [columnas], body: filas, startY: 84, margin: { left: 36, right: 36, bottom: 46 },
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 4, textColor: TINTA, lineColor: [227, 230, 235], lineWidth: 0.4 },
      headStyles: { fillColor: [232, 241, 237], textColor: VERDE, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(columnas.map((c, i) => [i, i >= 3 ? { halign: 'right' } : {}])),
      didParseCell: d => { if (d.section === 'body' && d.row.raw && d.row.raw._grupo) { d.cell.styles.fillColor = [242, 245, 243]; d.cell.styles.fontStyle = 'bold'; } }
    });
    pie(doc);
    return doc.output('blob');
  }

  async function compartirODescargar(blob, nombre) {
    const archivo = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try { await navigator.share({ files: [archivo], title: nombre }); return 'compartido'; } catch (e) { if (e.name === 'AbortError') return 'cancelado'; }
    }
    descargar(blob, nombre); return 'descargado';
  }
  function descargar(blob, nombre) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  cargarLogo();
  window.TikalPDF = { catalogo, listaPrecios, compartirODescargar, descargar };
})();
