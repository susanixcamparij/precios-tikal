// Iconos de linea (monolinea). viewBox 24x24, trazo de 1.5
(function () {
  const P = {
    // categorias
    silla: 'M7 3h10v8H7zM5 11h14M7 11v10M17 11v10M7 16h10',
    mesa: 'M3 8l2-3h14l2 3zM5 8v12M19 8v12',
    banco: 'M5 5h14v3H5zM7 8v13M17 8v13M7 15h10',
    caja: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    canasto: 'M3 9h18l-2 11H5zM7 9l3-5M17 9l-3-5M9 13v4M12 13v4M15 13v4',
    cubeta: 'M4 8h16l-2 12H6zM4 8c1-2.5 15-2.5 16 0M8 8c0-4 8-4 8 0',
    bote: 'M5 6h14M6 6v14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6M9 3h6v3M9.5 10v7M14.5 10v7',
    basurero: 'M5 7h14l-1 14H6zM3 7h18M9 7V4h6v3M10 11v6M14 11v6',
    gavetero: 'M5 3h14v18H5zM5 9h14M5 15h14M11 6h2M11 12h2M11 18h2',
    ropero: 'M4 3h16v18H4zM12 3v18M10 11v2M14 11v2',
    estante: 'M5 3v18M19 3v18M5 8h14M5 13h14M5 18h14',
    maceta: 'M4 10h16v3H4zM5.5 13l1.5 8h10l1.5-8M12 10V6M12 6c0-2 2-3 4-3 0 2-2 3-4 3zM12 7c0-2-2-3-4-3 0 2 2 3 4 3z',
    vaso: 'M6 4h12l-2 16H8zM7 9h10',
    copa: 'M7 3h10c0 5-2 8-5 8s-5-3-5-8zM12 11v8M8 21h8',
    plato: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z',
    pichel: 'M5 4h10l-1 16H6zM15 8h3v6h-3.5M5 4L3 6',
    recipiente: 'M3 6h18v3H3zM4 9h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 13h4',
    olla: 'M2 10h20M4 10v7a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-7M9 6.5h6',
    palangana: 'M2 10h20M4 10c1 6 4 9 8 9s7-3 8-9',
    tina: 'M3 9h18l-1.5 10h-15zM6 9c0-3 2-5 6-5s6 2 6 5',
    alcancia: 'M5 13a7 6 0 1 0 14 0a7 6 0 1 0-14 0zM10 7.5h4M19 12h2M8 18l-1 3M16 18l1 3M9 12h.01',
    juguete: 'M3 13h18v5H3zM6 13l2-5h8l2 5M7 21a2 2 0 1 0 0-4a2 2 0 1 0 0 4zM17 21a2 2 0 1 0 0-4a2 2 0 1 0 0 4z',
    bebe: 'M9 2h6M10 2v3M14 2v3M9 5h6l1 2H8zM8 7v13a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V7M8 12h3M8 16h3',
    escoba: 'M14 3l-3 10M6 13h9l2 8H4zM8 17v4M12 17v4',
    hielera: 'M3 9h18v11H3zM3 9l2-4h14l2 4M9 5V3h6v2M8 14h8',
    organizador: 'M4 4h16v16H4zM4 12h16M12 4v16',
    licuadora: 'M8 3h8l-1 11H9zM7 14h10l1 7H6zM12 17v1',
    imagen: 'M4 5h16v14H4zM4 15l5-5 4 4 2-2 5 5M15 9.5a1 1 0 1 0 0-.01',
    ventilador: 'M12 2.5a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM12 8.2v1.6M12 8.2c0-2.2 1.2-3.6 3-3.4M13.4 10.3c1.9 1 2.5 2.8 1.6 4.2M10.6 10.3c-1.9 1.1-3.8.6-4.4-.9M12 16.5V21M8 21h8',
    varios: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    // interfaz
    buscar: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-4-4',
    usuario: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
    descargar: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14',
    subir: 'M12 20V9M7.5 13.5L12 9l4.5 4.5M5 4h14',
    compartir: 'M18 2.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM6 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM18 16.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4',
    volver: 'M15 6l-6 6 6 6',
    adelante: 'M9 6l6 6-6 6',
    abajo: 'M6 9l6 6 6-6',
    mas: 'M12 5v14M5 12h14',
    cerrar: 'M6 6l12 12M18 6L6 18',
    editar: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    camara: 'M4 8h3l2-3h6l2 3h3v11H4zM12 9.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z',
    foto: 'M3 5h18v14H3zM9 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM21 16l-5-5-9 8',
    salir: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
    lista: 'M4 6h16M4 12h16M4 18h10',
    documento: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
    catalogo: 'M6 3h9l4 4v14H6zM14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5',
    productos: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    etiqueta: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
    basura: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    ojo: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
    ojoNo: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM3 3l18 18',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2h-2',
    check: 'M5 12l5 5L20 7',
    candado: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
    filtro: 'M4 5h16l-6 8v6l-4-2v-4z',
    excel: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12l6 6M15 12l-6 6',
    info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 11v5M12 8h.01'
  };
  window.ICONOS_CATEGORIA = ['silla','mesa','banco','caja','canasto','cubeta','bote','basurero','gavetero','ropero','estante','maceta','vaso','copa','plato','pichel','recipiente','olla','palangana','tina','alcancia','juguete','bebe','escoba','hielera','organizador','licuadora','ventilador','varios'];
  window.icono = function (nombre, tam, grosor) {
    const d = P[nombre] || P.varios;
    return '<svg width="' + (tam || 22) + '" height="' + (tam || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (grosor || 1.6) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  };
  window.iconoPath = function (nombre) { return P[nombre] || P.varios; };
})();
