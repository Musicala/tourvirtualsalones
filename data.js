/* MUSICALA · datos compartidos (plano, espacios, tipos). Lo usan index.html (app.js) y tour3d.html. */
'use strict';

/* ----------------------------------------------------------------
   1. CONFIG
---------------------------------------------------------------- */
const GRID = { w: 100, h: 258 };   // grilla virtual basada en el plano oficial (edificio vertical, alto y angosto). Debe coincidir con el aspect-ratio del .stage__viewport en styles.css

const CONFIG = {
  speed: 24,            // velocidad del visitante (unidades por segundo)
  avatarRadius: 1.6,    // radio del visitante en unidades (para límites/colisiones)
  tourStepMs: 5500,     // duración de cada parada en el modo presentación (ms)
  startSpaceId: 'entrada',     // dónde aparece al "Iniciar recorrido"
  receptionId: 'recepcion',    // espacio al que lleva el botón "Recepción"
};

/* Orden del recorrido automático (Modo presentación) */
const TOUR_SEQUENCE = [
  'entrada', 'recepcion', 'salon-1', 'salon-2', 'salon-3', 'salon-4', 'salon-5',
  'salon-6', 'cafeteria', 'escaleras-p1',
  'salon-10', 'salon-9', 'salon-8', 'salon-7',
];

/* ----------------------------------------------------------------
   2. SPACES — Información de todos los espacios
   ----------------------------------------------------------------
   Campos:
     id          identificador único
     name        nombre visible
     floor       1 ó 2
     use         uso principal
     area        área aproximada (texto) o null si está por confirmar
     capacity    capacidad pedagógica sugerida o null
     description descripción corta y amigable
     equipment   array de dotación básica sugerida (o [])
     type        tipo (define color e ícono; ver TYPE_STYLES)
     visitable   true → se puede "Entrar" a la vista interior
     blocked     true → área no transitable (cubiertas)
     color       (opcional) sobrescribe el color del tipo
     x, y, w, h  posición y tamaño en la grilla virtual

   NOTA: las áreas marcadas como null y las capacidades "sugeridas"
   deben ajustarse cuando se carguen los planos definitivos.
---------------------------------------------------------------- */
const SPACES = [
  /* ---------- PRIMER PISO ---------- */
  /* Columna derecha (salones académicos), de abajo hacia arriba */
  { id:'salon-1', name:'Salón 1: Danza y Teatro', floor:1, type:'danza-teatro', visitable:true,
    use:'Danza, teatro y expresión corporal', area:'23,09 m²', capacity:'8 a 10 estudiantes',
    description:'Espacio académico para danza, teatro, expresión corporal y montaje escénico. Piso libre para moverse con amplitud.',
    equipment:['Espacio libre para movimiento','Espejo','Parlante / recursos sonoros','Elementos escénicos básicos'],
    x:53, y:172, w:47, h:41 },

  { id:'salon-2', name:'Salón 2: Artes plásticas', floor:1, type:'artes-plasticas', visitable:true,
    use:'Dibujo, pintura y artes plásticas', area:'22,94 m²', capacity:'8 a 12 estudiantes',
    description:'Taller de artes plásticas para dibujo, pintura y exploración de materiales. Pensado para trabajar en mesa.',
    equipment:['Mesas de trabajo','Caballetes','Materiales de pintura','Punto de agua cercano'],
    x:53, y:117, w:47, h:54 },

  { id:'salon-3', name:'Salón 3: Muestras y conferencias', floor:1, type:'musica', visitable:true,
    use:'Música, muestras y conferencias', area:'23,63 m²', capacity:'Hasta 25 personas (muestras)',
    description:'Salón versátil: clases de música y, gracias a su tamaño, sede de muestras, conciertos íntimos y conferencias.',
    equipment:['Sillas apilables','Sistema de sonido','Atriles','Proyección / pantalla'],
    x:53, y:70, w:47, h:46 },

  { id:'salon-4', name:'Salón 4: Música', floor:1, type:'musica', visitable:true,
    use:'Clases de música', area:'15,09 m²', capacity:'4 a 8 estudiantes',
    description:'Salón de música para clases individuales y de grupo pequeño.',
    equipment:['Instrumentos','Atriles','Parlante','Sillas'],
    x:53, y:37, w:47, h:32 },

  { id:'salon-5', name:'Salón 5: Música', floor:1, type:'musica', visitable:true,
    use:'Clases de música', area:'12,74 m²', capacity:'4 a 8 estudiantes',
    description:'Salón de música para clases individuales y de grupo pequeño.',
    equipment:['Instrumentos','Atriles','Parlante','Sillas'],
    x:62, y:1, w:38, h:33 },

  /* Columna izquierda (servicios y apoyo), de arriba hacia abajo */
  { id:'bano-1-p1', name:'Baño', floor:1, type:'bano', visitable:false,
    use:'Servicios sanitarios', area:'2,61 m²', capacity:null,
    description:'Servicio sanitario del primer piso.', equipment:[],
    x:6, y:1, w:23, h:14 },

  { id:'deposito-1-p1', name:'Depósito', floor:1, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'0,91 m²', capacity:null,
    description:'Pequeño depósito de apoyo.', equipment:[],
    x:0, y:1, w:6, h:14 },

  { id:'zona-aseo', name:'Zona de aseo', floor:1, type:'aseo', visitable:false,
    use:'Almacenamiento de aseo', area:'3,78 m²', capacity:null,
    description:'Espacio para implementos y productos de limpieza.', equipment:[],
    x:29, y:1, w:15, h:27 },

  { id:'bano-2-p1', name:'Baño', floor:1, type:'bano', visitable:false,
    use:'Servicios sanitarios', area:'5,25 m²', capacity:null,
    description:'Servicio sanitario del primer piso.', equipment:[],
    x:45, y:1, w:17, h:27 },

  { id:'oficina', name:'Oficina administrativa', floor:1, type:'oficina', visitable:false,
    use:'Gestión administrativa', area:'9,38 m²', capacity:null,
    description:'Espacio de trabajo del equipo administrativo de Musicala.',
    equipment:['Escritorio','Archivador','Equipo de cómputo'],
    x:0, y:16, w:29, h:29 },

  { id:'closet-1-p1', name:'Clóset', floor:1, type:'aseo', visitable:false,
    use:'Almacenamiento', area:'1,07 m²', capacity:null,
    description:'Pequeño clóset de apoyo.', equipment:[],
    x:56, y:30, w:8, h:7 },

  { id:'almacen-p1', name:'Almacén', floor:1, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'4,76 m²', capacity:null,
    description:'Almacén de apoyo del primer piso.', equipment:[],
    x:0, y:46, w:22, h:21 },

  { id:'closet-2-p1', name:'Clóset', floor:1, type:'aseo', visitable:false,
    use:'Almacenamiento', area:'1,05 m²', capacity:null,
    description:'Pequeño clóset de apoyo.', equipment:[],
    x:22, y:46, w:7, h:21 },

  { id:'cafeteria', name:'Cafetería / zona de apoyo', floor:1, type:'cafeteria', visitable:false,
    use:'Zona de apoyo y alimentación', area:'11,44 m²', capacity:null,
    description:'Zona de encuentro y descanso para estudiantes, familias y docentes.',
    equipment:['Barra / mesa','Sillas','Punto de agua'],
    x:0, y:68, w:29, h:39 },

  { id:'pasillo-central', name:'Pasillo central', floor:1, type:'pasillo', visitable:false,
    use:'Circulación', area:'28,48 m²', capacity:null,
    description:'Pasillo que distribuye la circulación del primer piso.',
    equipment:[], x:29, y:29, w:23, h:120 },

  { id:'salon-6', name:'Salón 6: Artes plásticas', floor:1, type:'artes-plasticas', visitable:true,
    use:'Dibujo, pintura y artes plásticas', area:'11,81 m²', capacity:'8 a 12 estudiantes',
    description:'Segundo taller de artes plásticas, ideal para grupos en paralelo o trabajos que necesitan secado.',
    equipment:['Mesas de trabajo','Caballetes','Materiales de pintura','Punto de agua cercano'],
    x:0, y:108, w:29, h:39 },

  { id:'escaleras-p1', name:'Escaleras', floor:1, type:'escaleras', visitable:false,
    use:'Conexión hacia el segundo piso', area:null, capacity:null,
    description:'Escaleras que conectan el primer y el segundo piso.',
    equipment:[], x:0, y:148, w:18, h:17 },

  { id:'bodega-limpieza', name:'Bodega de insumos de limpieza', floor:1, type:'bodega', visitable:false,
    use:'Almacenamiento de limpieza', area:'1,77 m²', capacity:null,
    description:'Bodega de insumos de limpieza.', equipment:[],
    x:0, y:165, w:18, h:11 },

  { id:'pasillo-recepcion', name:'Pasillo', floor:1, type:'pasillo', visitable:false,
    use:'Circulación', area:'7,88 m²', capacity:null,
    description:'Pasillo que conecta las escaleras con la recepción.',
    equipment:[], x:29, y:150, w:23, h:26 },

  { id:'recepcion', name:'Recepción', floor:1, type:'recepcion', visitable:false,
    use:'Atención e información', area:'23,59 m²', capacity:null,
    description:'Primer punto de contacto: aquí damos la bienvenida y orientamos a quien llega.',
    equipment:['Escritorio','Sillas de espera','Señalización'],
    x:0, y:177, w:51, h:36 },

  /* Franja de acceso (parte baja del edificio principal) */
  { id:'bodega-exterior', name:'Bodega exterior', floor:1, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'2,43 m²', capacity:null,
    description:'Bodega de apoyo ubicada hacia el acceso de la sede.', equipment:[],
    x:0, y:214, w:29, h:10 },

  { id:'entrada', name:'Entrada', floor:1, type:'entrada', visitable:false,
    use:'Acceso principal', area:'1,61 m²', capacity:null,
    description:'Acceso principal a Musicala. ¡Bienvenida y bienvenido!',
    equipment:[], x:29, y:214, w:21, h:10 },

  { id:'jardin-interior', name:'Jardín', floor:1, type:'jardin', visitable:false,
    use:'Zona verde / estar', area:'3,64 m²', capacity:null,
    description:'Franja verde junto al acceso, un respiro natural dentro de la sede.',
    equipment:[], x:53, y:214, w:47, h:10 },

  /* Zona exterior */
  { id:'garaje', name:'Garaje / parqueadero de motos', floor:1, type:'garaje', visitable:false,
    use:'Parqueadero de motos', area:'18,09 m²', capacity:null,
    description:'Zona de parqueo de motos en el acceso de la sede.', equipment:[],
    x:0, y:225, w:51, h:33 },

  { id:'jardin-principal', name:'Jardín principal', floor:1, type:'jardin', visitable:false,
    use:'Zona verde / estar', area:'16,46 m²', capacity:null,
    description:'Jardín que recibe a los visitantes y aporta un ambiente cálido y natural.',
    equipment:[], x:52, y:225, w:48, h:33 },

  /* ---------- SEGUNDO PISO ---------- */
  { id:'salon-10', name:'Salón 10: Música', floor:2, type:'musica', visitable:true,
    use:'Clases de música', area:'22 m²', capacity:'4 a 8 estudiantes',
    description:'Salón de música del segundo piso para clases individuales y de grupo pequeño.',
    equipment:['Instrumentos','Atriles','Parlante','Sillas'],
    x:0, y:104, w:51, h:40 },

  { id:'salon-9', name:'Salón 9: Danza y Teatro', floor:2, type:'danza-teatro', visitable:true,
    use:'Danza, teatro y expresión corporal', area:'22,44 m²', capacity:'8 a 10 estudiantes',
    description:'Salón amplio de danza y teatro en el segundo piso, con piso libre para el movimiento.',
    equipment:['Espacio libre para movimiento','Espejo','Parlante / recursos sonoros','Elementos escénicos básicos'],
    x:53, y:120, w:47, h:45 },

  { id:'escaleras-p2', name:'Escaleras', floor:2, type:'escaleras', visitable:false,
    use:'Conexión hacia el primer piso', area:null, capacity:null,
    description:'Escaleras que conectan el segundo y el primer piso.',
    equipment:[], x:0, y:144, w:18, h:22 },

  { id:'hall-p2', name:'Hall / distribución', floor:2, type:'pasillo', visitable:false,
    use:'Circulación', area:'8,24 m²', capacity:null,
    description:'Espacio de distribución junto a las escaleras del segundo piso.',
    equipment:[], x:18, y:144, w:20, h:21 },

  { id:'bodega-p2', name:'Bodega', floor:2, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'2,7 m²', capacity:null,
    description:'Bodega del segundo piso.', equipment:[],
    x:38, y:144, w:13, h:14 },

  { id:'bano-1-p2', name:'Baño', floor:2, type:'bano', visitable:false,
    use:'Servicios sanitarios', area:'2,99 m²', capacity:null,
    description:'Servicio sanitario del segundo piso.', equipment:[],
    x:0, y:165, w:18, h:11 },

  { id:'pasillo-p2', name:'Pasillo', floor:2, type:'pasillo', visitable:false,
    use:'Circulación', area:'5,03 m²', capacity:null,
    description:'Pasillo de circulación del segundo piso.',
    equipment:[], x:18, y:165, w:47, h:11 },

  { id:'bano-2-p2', name:'Baño', floor:2, type:'bano', visitable:false,
    use:'Servicios sanitarios', area:'2,32 m²', capacity:null,
    description:'Servicio sanitario del segundo piso.', equipment:[],
    x:66, y:165, w:15, h:11 },

  { id:'bano-3-p2', name:'Baño', floor:2, type:'bano', visitable:false,
    use:'Servicios sanitarios', area:'2,66 m²', capacity:null,
    description:'Servicio sanitario del segundo piso.', equipment:[],
    x:82, y:165, w:16, h:11 },

  { id:'salon-7', name:'Salón 7: Exploración artística', floor:2, type:'exploracion', visitable:true,
    use:'Exploración artística y formación integral', area:'15,31 m²', capacity:'6 a 12 estudiantes',
    description:'Espacio flexible para exploración artística y formación integral: aquí se mezclan lenguajes y se experimenta.',
    equipment:['Espacio flexible','Materiales mixtos','Recursos audiovisuales'],
    x:0, y:178, w:37, h:43 },

  { id:'closet-p2', name:'Clóset', floor:2, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'2,7 m²', capacity:null,
    description:'Clóset de apoyo entre los salones 7 y 8.', equipment:[],
    x:38, y:178, w:13, h:43 },

  { id:'salon-8', name:'Salón 8: Música', floor:2, type:'musica', visitable:true,
    use:'Clases de música', area:'21,86 m²', capacity:'4 a 8 estudiantes',
    description:'Salón de música del segundo piso para clases individuales y de grupo pequeño.',
    equipment:['Instrumentos','Atriles','Parlante','Sillas'],
    x:52, y:168, w:48, h:54 },

  { id:'balcon', name:'Balcón', floor:2, type:'balcon', visitable:false,
    use:'Zona exterior / mirador', area:'2,59 m²', capacity:null,
    description:'Balcón con vista exterior, un punto de respiro y luz natural.',
    equipment:[], x:0, y:222, w:32, h:7 },

  { id:'deposito-p2', name:'Depósito', floor:2, type:'bodega', visitable:false,
    use:'Almacenamiento', area:'1,55 m²', capacity:null,
    description:'Pequeño depósito junto al balcón.', equipment:[],
    x:33, y:222, w:18, h:7 },

  { id:'cubierta-1', name:'Tejado 1', floor:2, type:'cubierta', visitable:false, blocked:true,
    use:'Área no transitable', area:'53,56 m²', capacity:null,
    description:'Tejado / área no transitable. No destinada a actividades académicas.',
    equipment:[], x:0, y:0, w:51, h:103 },

  { id:'cubierta-2', name:'Tejado 2', floor:2, type:'cubierta', visitable:false, blocked:true,
    use:'Área no transitable', area:'59,84 m²', capacity:null,
    description:'Tejado / área no transitable. No destinada a actividades académicas.',
    equipment:[], x:50, y:0, w:50, h:119 },
];

/* ----------------------------------------------------------------
   3. TYPE_STYLES — etiqueta + ícono por tipo
   (el color sale de la variable CSS --type-<tipo>; ver styles.css)
---------------------------------------------------------------- */
const ICON = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

const TYPE_STYLES = {
  'musica':          { label:'Música',           icon: ICON('<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>') },
  'danza-teatro':    { label:'Danza y teatro',   icon: ICON('<circle cx="12" cy="5" r="2.3"/><path d="M12 7.3v6m0 0l-4 5m4-5l4 5m-7-8l3 1 4-2"/>') },
  'artes-plasticas': { label:'Artes plásticas',  icon: ICON('<path d="M12 3a9 9 0 100 18c1.3 0 1.8-.9 1.8-1.8 0-1.4 1-1.9 2.4-1.9H19a3 3 0 003-3c0-5-5-8.3-10-8.3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="9.5" cy="7.5" r="1"/><circle cx="14" cy="7" r="1"/>') },
  'exploracion':     { label:'Exploración',      icon: ICON('<circle cx="12" cy="12" r="9"/><path d="M16 8l-2.6 5.4L8 16l2.6-5.4L16 8z"/>') },
  'recepcion':       { label:'Recepción',        icon: ICON('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/>') },
  'cafeteria':       { label:'Cafetería',        icon: ICON('<path d="M5 8h11v5a4 4 0 01-4 4H9a4 4 0 01-4-4V8z"/><path d="M16 9h2.5a2 2 0 010 4H16"/><path d="M8 4v1.5M11 4v1.5"/>') },
  'oficina':         { label:'Oficina',          icon: ICON('<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>') },
  'bano':            { label:'Baño',             icon: ICON('<path d="M12 3s6 6.5 6 10.5A6 6 0 016 13.5C6 9.5 12 3 12 3z"/>') },
  'aseo':            { label:'Aseo',             icon: ICON('<path d="M12 3s6 6.5 6 10.5A6 6 0 016 13.5C6 9.5 12 3 12 3z"/>') },
  'jardin':          { label:'Jardín',           icon: ICON('<path d="M12 21v-7"/><path d="M12 14c4 0 7-3 7-7-4 0-7 3-7 7z"/><path d="M12 16c-3.5 0-6-2.5-6-6 3.5 0 6 2.5 6 6z"/>') },
  'garaje':          { label:'Garaje',           icon: ICON('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M9 17V8h3.2a2.4 2.4 0 010 4.8H9"/>') },
  'pasillo':         { label:'Pasillo',          icon: ICON('<path d="M7 5v14M17 5v14"/>') },
  'escaleras':       { label:'Escaleras',        icon: ICON('<path d="M4 20h4v-4h4v-4h4v-4h4"/>') },
  'bodega':          { label:'Bodega',           icon: ICON('<path d="M4 8l8-4 8 4v8l-8 4-8-4V8z"/><path d="M4 8l8 4 8-4M12 12v8"/>') },
  'balcon':          { label:'Balcón',           icon: ICON('<path d="M3 20h18M6 20v-6M10 20v-6M14 20v-6M18 20v-6M4 14h16"/><circle cx="12" cy="7" r="3"/>') },
  'cubierta':        { label:'No transitable',   icon: ICON('<path d="M3 12l9-7 9 7"/><path d="M5 21V11h14v10"/><path d="M4 5l15 15"/>') },
  'entrada':         { label:'Entrada',          icon: ICON('<path d="M6 21V4a1 1 0 011-1h7a1 1 0 011 1v17"/><path d="M5 21h14M12 12h.01"/>') },
};
const DEFAULT_STYLE = { label:'Espacio', icon: ICON('<circle cx="12" cy="12" r="8"/>') };

const styleOf = (type) => TYPE_STYLES[type] || DEFAULT_STYLE;
const colorOf = (space) => space.color || `var(--type-${space.type})`;

/* ----------------------------------------------------------------
   FOTOS ORIGINALES por espacio (assets/fotos/). Tomadas del anexo
   "Planos Musicala 2026 2.0". La primera es la portada de la ficha.
---------------------------------------------------------------- */
const PHOTOS = {
  'salon-1': ['salon-1'], 'salon-2': ['salon-2'], 'salon-3': ['salon-3'], 'salon-4': ['salon-4'],
  'salon-5': ['salon-5'], 'salon-6': ['salon-6'], 'salon-7': ['salon-7'], 'salon-8': ['salon-8'],
  'salon-10': ['salon-10'],
  'recepcion': ['recepcion'], 'entrada': ['fachada'], 'garaje': ['fachada'], 'jardin-principal': ['fachada'],
  'pasillo-recepcion': ['pasillo-recepcion'], 'pasillo-central': ['pasillo-central'],
  'escaleras-p1': ['escaleras-1', 'escaleras-2', 'escaleras-3'], 'escaleras-p2': ['escaleras-2', 'escaleras-3'],
  'cafeteria': ['cafeteria'], 'oficina': ['oficina'],
  'bano-1-p1': ['bano-1'], 'bano-2-p1': ['bano-2'], 'zona-aseo': ['zona-aseo'],
};
// Las versiones con IA se guardan aparte para poder consultar la toma original.
const RESTORED_PHOTOS = new Map([
  ['assets/fotos/oficina-ia.webp', 'assets/fotos/oficina.jpg'],
  ['assets/fotos/recepcion-hd.webp', 'assets/fotos/recepcion.jpg'],
  ['assets/fotos/escaleras-3-hd.webp', 'assets/fotos/escaleras-3.jpg'],
]);
const restoredBySource = new Map([...RESTORED_PHOTOS].map(([hd, original]) => [original, hd]));
const photosOf = (id) => (PHOTOS[id] || []).map((name) => {
  const src = `assets/fotos/${name}.jpg`;
  return restoredBySource.get(src) || src;
});
// Miniaturas de 160 × 120 para los planos y listados de espacios.
function thumbnailOf(id) {
  const src = photosOf(id)[0];
  return src?.replace('assets/fotos/', 'assets/fotos/mini/').replace(/\.jpg$/, '.webp');
}
function photoLabel(src) {
  if (src?.endsWith('-ia.webp')) return 'Recreada con IA';
  return RESTORED_PHOTOS.has(src) ? 'Mejorada con IA' : 'Foto real';
}

/* ----------------------------------------------------------------
   DATOS DE LA SEDE (anexo de infraestructura 2026)
---------------------------------------------------------------- */
const SEDE = {
  address: 'Carrera 45A No. 103B-34, Bogotá D.C.',
  phone: '3193529475',
  whatsapp: '573196680098',
  email: 'imusicala@gmail.com',
  stats: [['10', 'salones'], ['2', 'pisos'], ['66–86', 'estudiantes a la vez'], ['4', 'áreas artísticas']],
};

/* ----------------------------------------------------------------
   SEGURIDAD — según el plano de evacuación (coordenadas en la grilla)
   route: polilíneas de la ruta de evacuación por piso
   items: extintores, botiquines, salida y punto de encuentro
---------------------------------------------------------------- */
const SAFETY = {
  1: {
    route: [
      [[40.5, 32], [40.5, 165], [40.5, 205], [39.5, 219], [39.5, 250], [39.5, 268]],
      [[9, 156], [28, 156], [40.5, 160]],
    ],
    items: [
      { kind: 'extintor',  x: 48,   y: 50,  label: 'Extintor' },
      { kind: 'extintor',  x: 46,   y: 182, label: 'Extintor' },
      { kind: 'botiquin',  x: 14,   y: 34,  label: 'Botiquín' },
      { kind: 'botiquin',  x: 20,   y: 200, label: 'Botiquín' },
      { kind: 'salida',    x: 39.5, y: 219, label: 'Salida principal' },
      { kind: 'encuentro', x: 39.5, y: 268, label: 'Punto de encuentro' },
    ],
  },
  2: {
    route: [
      [[25, 135], [28, 160], [9, 155]],
      [[76, 140], [76, 160], [28, 160]],
      [[18, 200], [28, 172], [28, 160]],
      [[70, 200], [56, 172], [28, 160]],
    ],
    items: [
      { kind: 'extintor', x: 22, y: 168, label: 'Extintor' },
      { kind: 'botiquin', x: 40, y: 170, label: 'Botiquín' },
      { kind: 'salida',   x: 9,  y: 155, label: 'Bajar por escaleras' },
    ],
  },
};

// Espacios disponibles en el recorrido fotográfico.
const PHOTO_ROUTE = [
  'entrada', 'recepcion', 'salon-1', 'pasillo-recepcion', 'pasillo-central',
  'salon-2', 'salon-6', 'cafeteria', 'salon-3', 'salon-4', 'salon-5', 'oficina',
  'escaleras-p1', 'escaleras-p2', 'salon-10', 'salon-7', 'salon-8',
];
const VISIT_SCENES = new Set(PHOTO_ROUTE);
