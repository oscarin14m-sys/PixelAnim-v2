import { BlendMode, BrushCategory, BrushDef, ToolDef } from '../types/studio';

export const BRUSH_CATEGORIES: BrushCategory[] = [
  'Entintado',
  'Pintura',
  'Texturas',
  'Pixel Art',
  'Borradores',
];

export const BRUSHES: BrushDef[] = [
  // Entintado
  { id: 'gpen', name: 'G-Pen Manga', cat: 'Entintado', soft: true, description: 'Tinta firme y nítida para cómic y lineart' },
  { id: 'mangaink', name: 'Plumilla Tinta', cat: 'Entintado', soft: true, description: 'Línea fina de entintado tradicional' },
  { id: 'dryink', name: 'Tinta Seca', cat: 'Entintado', soft: false, description: 'Trazo con textura rota en los bordes' },
  { id: 'finebrush', name: 'Pincel Fino', cat: 'Entintado', soft: true, description: 'Detalles delicados y sombreado suave' },
  { id: 'calligraphy', name: 'Caligrafía', cat: 'Entintado', soft: false, description: 'Pluma inclinada a 45 grados' },
  { id: 'flatcalig', name: 'Caligráfico Plano', cat: 'Entintado', soft: false, description: 'Trazo ancho biselado para lettering' },
  { id: 'round', name: 'Redondo Duro', cat: 'Entintado', soft: false, description: 'Punta circular sólida sin suavizado' },
  { id: 'brushpen', name: 'Pluma Presión', cat: 'Entintado', soft: false, description: 'Grosor dinámico sensible a velocidad y presión' },
  { id: 'sketchpencil', name: 'Lápiz Boceto', cat: 'Entintado', soft: false, description: 'Grafito con grano natural para abocetar' },
  { id: 'fur', name: 'Pelaje / Cabello', cat: 'Entintado', soft: false, description: 'Mechones paralelos dinámicos para pelo y hierba', isNew: true },
  { id: 'nibquill', name: 'Pluma Antigua', cat: 'Entintado', soft: false, description: 'Plumilla partida con finos capilares de tinta', isNew: true },
  { id: 'splitpen', name: 'Pluma Doble', cat: 'Entintado', soft: false, description: 'Dos líneas paralelas nítidas para arquitectura y cómic', isNew: true },
  { id: 'brushstroke', name: 'Pincel Oriental', cat: 'Entintado', soft: false, description: 'Trazo caligráfico con punta afilada y textura de cerdas', isNew: true },
  { id: 'speedline', name: 'Línea Velocidad', cat: 'Entintado', soft: false, description: 'Trazo manga afilado con líneas cinéticas paralelas', isNew: true },
  { id: 'silkink', name: 'Tinta Seda', cat: 'Entintado', soft: true, description: 'Trazo ultra fluido y continuo con borde sedoso', isNew: true },
  { id: 'techpen', name: 'Tiralíneas Pro', cat: 'Entintado', soft: true, description: 'Punta calibrada de precisión constante para planos y manga', isNew: true },
  { id: 'bristleink', name: 'Cerdas Tinta', cat: 'Entintado', soft: false, description: 'Pincel chino de cerdas separadas con variación orgánica', isNew: true },
  { id: 'halftonepen', name: 'Pluma Halftone', cat: 'Entintado', soft: false, description: 'Núcleo de tinta negra rodeado de trama de puntos cómic', isNew: true },

  // Pintura
  { id: 'airbrush', name: 'Aerógrafo', cat: 'Pintura', soft: true, description: 'Difuminado suave para luces y gradientes' },
  { id: 'softpastel', name: 'Pastel Suave', cat: 'Pintura', soft: true, description: 'Cobertura sedosa con grano aterciopelado' },
  { id: 'pastelblend', name: 'Difuminador Pastel', cat: 'Pintura', soft: true, description: 'Mezcla transiciones sutiles de color' },
  { id: 'watercolor', name: 'Acuarela', cat: 'Pintura', soft: true, description: 'Pigmento translúcido con borde húmedo orgánico' },
  { id: 'wetwatercolor', name: 'Acuarela Húmeda', cat: 'Pintura', soft: true, description: 'Lavado fluido acumulativo con sangrado real' },
  { id: 'gouache', name: 'Gouache Cremoso', cat: 'Pintura', soft: false, description: 'Pintura opaca cremosa con textura de pincel', isNew: true },
  { id: 'oilimpasto', name: 'Óleo Empastado', cat: 'Pintura', soft: false, description: 'Cerdas ricas texturizadas con volumen real' },
  { id: 'impasto', name: 'Espátula Óleo', cat: 'Pintura', soft: false, description: 'Cortes planos y empaste artístico expresivo', isNew: true },
  { id: 'chalkpastel', name: 'Tiza Pastel', cat: 'Pintura', soft: false, description: 'Pastel seco de cobertura suave y porosa', isNew: true },
  { id: 'flatbrush', name: 'Pincel Plano', cat: 'Pintura', soft: false, description: 'Bloques de color y pincelada angular' },
  { id: 'marker', name: 'Marcador Transl.', cat: 'Pintura', soft: false, description: 'Rotulador de diseño por capas' },
  { id: 'glow', name: 'Brillo Neón', cat: 'Pintura', soft: true, description: 'Núcleo blanco luminoso con halo de color' },
  { id: 'nebula', name: 'Brillo Nebulosa', cat: 'Pintura', soft: true, description: 'Resplandor cósmico con polvo estelar suave', isNew: true },
  { id: 'chromatic', name: 'Cromático', cat: 'Pintura', soft: true, description: 'Desplaza el matiz a lo largo del trazo' },
  { id: 'inkwash', name: 'Aguada Sumi-e', cat: 'Pintura', soft: true, description: 'Tinta diluida orgánica con bordes húmedos' },
  { id: 'watercolorbloom', name: 'Flor Acuarela', cat: 'Pintura', soft: false, description: 'Aro expansivo de pigmento con borde húmedo', isNew: true },
  { id: 'ribbon', name: 'Cinta Seda', cat: 'Pintura', soft: false, description: 'Cinta fluida que gira según el ángulo del trazo', isNew: true },
  { id: 'velvet', name: 'Terciopelo', cat: 'Pintura', soft: false, description: 'Núcleo denso sedoso con aura suave aterciopelada', isNew: true },
  { id: 'prism', name: 'Prisma Iridescente', cat: 'Pintura', soft: false, description: 'Banda luminosa multicolor estilo holograma', isNew: true },
  { id: 'smokewisp', name: 'Humo / Velo', cat: 'Pintura', soft: false, description: 'Volutas translúcidas orgánicas para humo y niebla', isNew: true },
  { id: 'aurora', name: 'Aurora Boreal', cat: 'Pintura', soft: true, description: 'Cortina luminosa cian-esmeralda-violeta que fluye en pantalla', isNew: true },
  { id: 'goldleaf', name: 'Pan de Oro', cat: 'Pintura', soft: false, description: 'Laminillas metálicas doradas con reflejos especulares', isNew: true },
  { id: 'glassglow', name: 'Cristal Luminoso', cat: 'Pintura', soft: true, description: 'Trazo vítreo translúcido con reflejo especular y halo', isNew: true },
  { id: 'neonfire', name: 'Fuego Neón', cat: 'Pintura', soft: true, description: 'Llama viva con núcleo incandescente y estela de calor', isNew: true },
  { id: 'oilcollage', name: 'Óleo Brocha Viva', cat: 'Pintura', soft: false, description: 'Brocha ancha con estrías de óleo espeso y borde vivo estilo collage', isNew: true },

  // Texturas
  { id: 'cloud', name: 'Nube / Neblina', cat: 'Texturas', soft: true, description: 'Volumen atmosférico con múltiples motas suaves' },
  { id: 'chalk', name: 'Tiza Granulada', cat: 'Texturas', soft: false, description: 'Grano poroso de tiza sobre papel rugoso' },
  { id: 'crayon', name: 'Crayón Seco', cat: 'Texturas', soft: false, description: 'Cera texturizada con huecos naturales de papel' },
  { id: 'charcoal', name: 'Carboncillo', cat: 'Texturas', soft: false, description: 'Sombreado fibroso y áspero de carbón' },
  { id: 'spray', name: 'Spray Denso', cat: 'Texturas', soft: false, description: 'Aerógrafo de partículas con caída radial' },
  { id: 'sparkles', name: 'Destellos', cat: 'Texturas', soft: false, description: 'Cruces luminosas en cada paso' },
  { id: 'stardust', name: 'Estrellado / Polvo', cat: 'Texturas', soft: false, description: 'Partículas y microestrellas mágicas' },
  { id: 'glitter', name: 'Purpurina', cat: 'Texturas', soft: false, description: 'Chispas multicolor brillantes' },
  { id: 'leaf', name: 'Sello de Hoja', cat: 'Texturas', soft: false, description: 'Hojas orgánicas con nervadura y rotación' },
  { id: 'foliage', name: 'Follaje Orgánico', cat: 'Texturas', soft: false, description: 'Ramas y hojas en racimo para árboles y arbustos', isNew: true },
  { id: 'moss', name: 'Musgo / Roca', cat: 'Texturas', soft: false, description: 'Manchas porosas ideales para piedra y musgo', isNew: true },
  { id: 'rain', name: 'Lluvia / Ráfaga', cat: 'Texturas', soft: false, description: 'Trazos diagonales de viento y lluvia', isNew: true },
  { id: 'stipple', name: 'Puntillismo', cat: 'Texturas', soft: false, description: 'Sombreado por densidad de puntos finos', isNew: true },
  { id: 'glitch', name: 'Glitch RGB', cat: 'Texturas', soft: false, description: 'Fragmentos cromáticos desplazados estilo VHS', isNew: true },
  { id: 'hatch', name: 'Achurado', cat: 'Texturas', soft: false, description: 'Trama vertical de sombreado clásico' },
  { id: 'diaghatch', name: 'Trama Diagonal', cat: 'Texturas', soft: false, description: 'Líneas diagonales estilo grabado' },
  { id: 'crosshatch', name: 'Trama Cruzada', cat: 'Texturas', soft: false, description: 'Entramado cruzado estilo cómic e ilustración' },
  { id: 'sunbeam', name: 'Haz de Luz', cat: 'Texturas', soft: false, description: 'Rayos solares volumétricos luminosos y cálidos', isNew: true },
  { id: 'sparks', name: 'Chispas / Brasas', cat: 'Texturas', soft: false, description: 'Chispas incandescentes volando en dirección al trazo', isNew: true },
  { id: 'snowflakes', name: 'Copos de Nieve', cat: 'Texturas', soft: false, description: 'Cristales de nieve y escarcha helada con halo suave', isNew: true },
  { id: 'bubbles', name: 'Burbujas', cat: 'Texturas', soft: false, description: 'Esferas translúcidas con brillo especular realista', isNew: true },
  { id: 'lightning', name: 'Rayo Eléctrico', cat: 'Texturas', soft: false, description: 'Arco voltaico ramificado con núcleo incandescente', isNew: true },
  { id: 'confetti', name: 'Confeti / Pétalos', cat: 'Texturas', soft: false, description: 'Láminas multicolores girando suavemente en el aire', isNew: true },
  { id: 'constellation', name: 'Constelación', cat: 'Texturas', soft: false, description: 'Nodos estelares unidos por finas líneas luminosas', isNew: true },
  { id: 'inksplatter', name: 'Salpicadura Tinta', cat: 'Texturas', soft: false, description: 'Gotas expresivas y motas de tinta proyectadas alrededor del trazo', isNew: true },

  // Pixel Art
  { id: 'pixel', name: 'Pixel 1:1', cat: 'Pixel Art', soft: false, description: 'Píxel exacto sin antialiasing' },
  { id: 'pixelperfect', name: 'Pixel Perfect', cat: 'Pixel Art', soft: false, description: 'Elimina píxeles dobles en esquina automáticamente' },
  { id: 'pixeloutline', name: 'Pixel Cruzado', cat: 'Pixel Art', soft: false, description: 'Sello de cruz pixelada nítida para bordes y chispas' },
  { id: 'square', name: 'Cuadrado', cat: 'Pixel Art', soft: false, description: 'Brocha cuadrada sólida alineada a rejilla' },
  { id: 'beadchain', name: 'Cadena / Cuentas', cat: 'Pixel Art', soft: false, description: 'Esferas rítmicas conectadas para joyas y bordes', isNew: true },
  { id: 'dither50', name: 'Trama 50%', cat: 'Pixel Art', soft: false, description: 'Damero 1x1 clásico de pixel art' },
  { id: 'bayer2x2', name: 'Pixel Sombra 2x2', cat: 'Pixel Art', soft: false, description: 'Dithering ordenado de 2x2 según opacidad' },
  { id: 'bayer4x4', name: 'Dither Bayer 4x4', cat: 'Pixel Art', soft: false, description: 'Matriz Bayer 4x4 progresiva profesional' },
  { id: 'bayer8x8', name: 'Dither Bayer 8x8', cat: 'Pixel Art', soft: false, description: 'Trama ordenada 8x8 de degradado ultra suave', isNew: true },
  { id: 'halftone', name: 'Trama Halftone', cat: 'Pixel Art', soft: false, description: 'Patrón de puntos espaciados de cómic' },
  { id: 'chain', name: 'Punteado', cat: 'Pixel Art', soft: false, description: 'Trazo discontinuo rítmico' },
  { id: 'pixeliso', name: 'Bloque Isométrico', cat: 'Pixel Art', soft: false, description: 'Bloque pixelado 2x1 nítido para escenarios isométricos', isNew: true },
  { id: 'pixeltile', name: 'Ladrillo Pixel', cat: 'Pixel Art', soft: false, description: 'Sello de baldosa pixelada 3x2 con luz y sombra', isNew: true },
  { id: 'pixelglow', name: 'Pixel Neón', cat: 'Pixel Art', soft: false, description: 'Píxel exacto con halo luminoso estilo arcade', isNew: true },
  { id: 'pixeldiamond', name: 'Rombo Pixel', cat: 'Pixel Art', soft: false, description: 'Sello geométrico en diamante nítido sin antialiasing', isNew: true },
  { id: 'pixelchain', name: 'Cadena Pixel 1:1', cat: 'Pixel Art', soft: false, description: 'Eslabones pixelados alineados a rejilla para bordes y adornos', isNew: true },
  { id: 'pixelarrow', name: 'Flecha Pixel', cat: 'Pixel Art', soft: false, description: 'Sello direccional de flecha pixelada alineada al ángulo del trazo', isNew: true },

  // Borradores
  { id: 'softeraser', name: 'Goma Suave', cat: 'Borradores', soft: true, description: 'Borrado difuminado progresivo' },
  { id: 'harderaser', name: 'Goma Dura', cat: 'Borradores', soft: true, description: 'Borrado limpio circular' },
  { id: 'pixeleraser', name: 'Goma Pixel 1:1', cat: 'Borradores', soft: false, description: 'Borrado exacto por píxeles' },
];

export const TOOLS: ToolDef[] = [
  { id: 'brush', name: 'Pincel', cat: 'Dibujo', shortcut: 'B', description: 'Pintar con el pincel activo' },
  { id: 'eraser', name: 'Borrador', cat: 'Dibujo', shortcut: 'E', description: 'Borrar contenido de la capa' },
  { id: 'bucket', name: 'Bote Pintura', cat: 'Dibujo', shortcut: 'G', description: 'Rellenar área contigua' },
  { id: 'gradient', name: 'Gradiente', cat: 'Dibujo', shortcut: 'D', description: 'Degradado lineal primario → secundario' },
  { id: 'smudge', name: 'Difuminar', cat: 'Dibujo', shortcut: 'U', description: 'Mezclar y arrastrar pigmento' },
  { id: 'light', name: 'Luz', cat: 'Dibujo', shortcut: 'O', description: 'Simular luz solar, rayos, reflejo y sombras' },
  { id: 'eyedropper', name: 'Cuentagotas', cat: 'Utilidades', shortcut: 'I', description: 'Capturar color del lienzo' },
  { id: 'select', name: 'Selección Rect.', cat: 'Selección', shortcut: 'M', description: 'Selección rectangular' },
  { id: 'lasso', name: 'Lazo Libre', cat: 'Selección', shortcut: 'L', description: 'Selección a mano alzada' },
  { id: 'wand', name: 'Varita Mágica', cat: 'Selección', shortcut: 'W', description: 'Seleccionar región por similitud de color' },
  { id: 'move', name: 'Mover Capa', cat: 'Selección', shortcut: 'K', description: 'Desplazar contenido de la capa activa' },
  { id: 'transform', name: 'Transformar', cat: 'Selección', shortcut: 'Ctrl+T', description: 'Escalar, rotar y voltear capa o selección' },
  { id: 'line', name: 'Línea', cat: 'Formas', description: 'Dibujar línea recta con el pincel' },
  { id: 'rect', name: 'Rectángulo', cat: 'Formas', description: 'Dibujar rectángulo editable (grosor, relleno y radio)' },
  { id: 'circle', name: 'Elipse / Círculo', cat: 'Formas', description: 'Dibujar círculo o elipse editable' },
  { id: 'arrow', name: 'Flecha', cat: 'Formas', description: 'Dibujar flecha editable con punta y grosor ajustables' },
  { id: 'bubble', name: 'Globo Diálogo', cat: 'Formas', description: 'Bocadillo de diálogo, pensamiento o grito editable' },
  { id: 'stamp', name: 'Sellos / Sprites', cat: 'Formas', description: 'Estampar recursos reutilizables o tus propios sprites' },
  { id: 'text', name: 'Texto', cat: 'Formas', shortcut: 'T', description: 'Añadir texto en la capa activa' },
  { id: 'hand', name: 'Mover Vista', cat: 'Utilidades', shortcut: 'H', description: 'Mover lienzo (también con Clic Derecho)' },
];

export const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiplicar' },
  { value: 'screen', label: 'Trama (Screen)' },
  { value: 'overlay', label: 'Superponer' },
  { value: 'soft-light', label: 'Luz Suave' },
  { value: 'hard-light', label: 'Luz Fuerte' },
  { value: 'color-dodge', label: 'Sobreexponer' },
  { value: 'color-burn', label: 'Subexponer' },
  { value: 'darken', label: 'Oscurecer' },
  { value: 'lighten', label: 'Aclarar' },
  { value: 'difference', label: 'Diferencia' },
  { value: 'exclusion', label: 'Exclusión' },
  { value: 'hue', label: 'Tono' },
  { value: 'saturation', label: 'Saturación' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Luminosidad' },
];

export const DEFAULT_PALETTE: string[] = [
  '#000000', '#1e293b', '#475569', '#94a3b8', '#ffffff', '#ef4444',
  '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981',
  '#14b8a6', '#06b6d4', '#4a90d9', '#3b82f6', '#6366f1', '#8b5cf6',
  '#a855f7', '#d946ef', '#ec4899', '#f43f5e', '#78350f', '#fde047',
];

export const BG_PRESETS = [
  { id: 'transparent', label: 'Transparente', type: 'transparent' as const, color: '#ffffff', color2: '#ffffff', angle: 135 },
  { id: 'white', label: 'Blanco', type: 'solid' as const, color: '#ffffff', color2: '#ffffff', angle: 135 },
  { id: 'black', label: 'Negro', type: 'solid' as const, color: '#000000', color2: '#000000', angle: 135 },
  { id: 'gray', label: 'Gris 50%', type: 'solid' as const, color: '#808080', color2: '#808080', angle: 135 },
  { id: 'paper', label: 'Papel Cálido', type: 'solid' as const, color: '#f5efe0', color2: '#f5efe0', angle: 135 },
  { id: 'sky', label: 'Cielo', type: 'gradient' as const, color: '#4a90d9', color2: '#bae6fd', angle: 90 },
  { id: 'sunset', label: 'Atardecer', type: 'gradient' as const, color: '#f97316', color2: '#ec4899', angle: 135 },
  { id: 'night', label: 'Noche', type: 'gradient' as const, color: '#0f172a', color2: '#312e81', angle: 135 },
];

export const BG_QUICK_COLORS = [
  '#ffffff', '#000000', '#808080', '#f5efe0', '#ef4444', '#f97316',
  '#f59e0b', '#22c55e', '#06b6d4', '#4a90d9', '#a855f7', '#ec4899',
];

export const PIXEL_ART_PALETTE_PRESETS: { id: string; name: string; colors: string[] }[] = [
  {
    id: 'pico8',
    name: 'PICO-8 Retro',
    colors: [
      '#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8',
      '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa',
    ],
  },
  {
    id: 'gameboy',
    name: 'GameBoy Clásica',
    colors: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'cyber',
    name: 'Neón Pixel',
    colors: ['#0b0c10', '#1f2833', '#45a29e', '#66fcf1', '#ff2a6d', '#d1f7ff', '#f9f871', '#9d4edd'],
  },
];

