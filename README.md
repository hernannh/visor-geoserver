# Visor GeoServer

Visor de capas WMS multi-servidor, hecho con Next.js y MapLibre GL. Se conecta a varios GeoServer
(o a cualquier servidor WMS) al mismo tiempo, y cada capa referencia su servidor por `sourceId`.

Está pensado para organismos y empresas, donde alguien despliega y administra y el resto consume:
la organización de las capas se arma una sola vez y la ven todos, y lo que cada profesional prende,
apaga o filtra queda en su navegador. Ese mismo reparto sirve para quien trabaja solo. Un
profesional independiente arma su propio visor sobre los servidores que ya usa, sin depender de un
área de sistemas. Y un estudiante levanta el proyecto en su máquina y tiene delante, funcionando,
WMS, GetCapabilities, GetFeatureInfo, CQL y el apilado de capas, con datos públicos reales en vez
de un ejemplo de juguete.

Viene con las fuentes públicas del IGN Argentina ya cargadas, así que se clona, se levanta y hay
mapa desde el primer minuto.

## Capturas

Panel de capas con las categorías temáticas anidadas. Cada categoría es un bloque del apilado: se
pliega, se prende y apaga entera, y se mueve completa.

![Panel de capas del visor, con las categorías Límites administrativos, Recursos Hídricos y Suelos y vegetación desplegadas sobre el mapa del noroeste argentino](assets/01-panel-de-capas.png)

Leyenda cartográfica de todas las capas visibles, sobre el mapa y agrupada por categoría, en el mismo
orden en que se dibujan.

![Panel flotante de leyenda con la simbología de las ocho capas visibles agrupada por categoría](assets/02-leyenda.png)

Catálogo por GetCapabilities, con buscador que cruza todas las fuentes a la vez.

![Catálogo de capas filtrando por la palabra hidro, con resultados de las fuentes IGN WMS e IGN Riesgo de desastres](assets/03-catalogo.png)

31 mapas base agrupados por propósito: callejeros, satelitales, topográficos, oscuros, de relieve y
los del IGN Argentina. Cada profesional elige la base sobre la que necesita trabajar.

![Listado de mapas base agrupados por propósito, con los grupos Callejero, Satélite y Topográfico a la vista](assets/04-mapas-base.png)

Administración: alta de fuentes, capas y mapas base, con prueba de conexión real contra cada
servidor.

![Pantalla de administración con las cinco fuentes del IGN cargadas y el resultado de probar la conexión](assets/05-administracion.png)

## Arrancar

Requisitos: Node.js 24 o superior.

```bash
git clone https://github.com/hernannh/visor-geoserver
cd visor-geoserver
npm install
npm run dev
```

Y listo: http://localhost:3000

En el primer arranque el visor crea `data/config.json` a partir de `data/config.default.json`, que
trae 31 mapas base, las 5 fuentes WMS públicas del IGN Argentina y 8 capas ya organizadas en
categorías temáticas.

`data/config.json` no está versionado a propósito: es de cada instalación, así editar desde `/admin`
no ensucia el repositorio ni choca con un `git pull`.

### Producción

```bash
npm run build
ADMIN_USER=admin ADMIN_PASSWORD=una-clave-larga node .next/standalone/server.js
```

El proyecto usa `output: "standalone"`, así que en producción se levanta el server generado por el
build y no `npm run start`.

**Importante:** en producción hay que definir `ADMIN_PASSWORD` o `/admin` y todas las APIs de
escritura responden 401. Es a propósito: sin clave configurada el panel queda cerrado en vez de
abierto. En desarrollo no hace falta, el panel está abierto para no estorbar.

| Variable | Para qué | Por defecto |
|---|---|---|
| `ADMIN_USER` | Usuario del Basic Auth de `/admin` | `admin` |
| `ADMIN_PASSWORD` | Clave del Basic Auth. Sin ella, `/admin` devuelve 401 en producción | sin valor |

### Docker

```bash
cp .env.example .env      # y poner una ADMIN_PASSWORD
docker compose up -d --build
```

El visor queda en http://localhost:3000 (o el `PORT` que se defina en el `.env`). El compose se niega
a arrancar si falta `ADMIN_PASSWORD`, para no dejar `/admin` abierto por olvido.

La imagen es multi-stage sobre `node:24-alpine`, aprovecha el `output: "standalone"` de Next para
copiar solo el server y sus dependencias reales, corre como el usuario `node` sin privilegios y trae
un healthcheck contra `/api/config`. Pesa alrededor de 200 MB.

`data/` va en un volumen (`visor-data`), que es donde vive `config.json` con lo que se cargue desde
`/admin`. La imagen trae `config.default.json`, así que un volumen nuevo se siembra solo en el primer
arranque. Para empezar de cero, borrar el volumen.

Sin `docker compose`, a mano:

```bash
docker build -t visor-geoserver .
docker run -d --name visor-geoserver -p 3000:3000 \
  -e ADMIN_PASSWORD=una-clave-larga \
  -v visor-data:/app/data \
  visor-geoserver
```

## Qué hace

### Panel de capas

Una sola lista, sin pestañas. Cada fila es una capa y trae todo lo suyo en el mismo lugar: el
slider de opacidad siempre a la vista, y al desplegarla la leyenda, la procedencia, el nombre
técnico, si es consultable, la descripción y el filtro CQL.

**Categorías temáticas.** Las capas se agrupan en categorías ("Recursos Hídricos", "Suelos") que se
anidan con `/` sin límite de profundidad: `Recursos Hídricos/Superficiales`. Una categoría no es un
rótulo, es un bloque del apilado, como en QGIS: sus capas se dibujan juntas y mover la categoría
mueve todas. Cada rama se pliega, tiene su propio ojo para prender o apagar todo lo que cuelga de
ella, y se puede plegar o desplegar el panel entero de un click.

**Reordenar arrastrando.** Se arrastra una fila para cambiarla de lugar, o soltarla en otra
categoría para mudarla. Arrastrando el encabezado se mueve la rama completa. También anda con el
teclado, con las flechas sobre el asa.

**Mapa base.** Fila fija al fondo del panel, porque es literalmente la capa de abajo. Vienen 31
mapas base agrupados por propósito: callejeros, satelitales, topográficos, oscuros, relieve y los
del IGN Argentina.

### Catálogo de capas

Un cajón que lista, por `GetCapabilities`, todas las capas que publica cada fuente, con buscador.
Sirve para sumar capas al vuelo sin tocar la configuración. Una capa traída del catálogo vive solo
en la sesión de quien la trajo; el botón "Guardar en el proyecto" la suma a la organización que ve
todo el mundo, en la categoría que se haya elegido.

### Leyenda

La simbología de una capa está dentro de su fila. Aparte hay un panel flotante sobre el mapa con la
leyenda cartográfica completa: todas las capas visibles juntas, agrupadas por categoría y en el
mismo orden en que se dibujan. Se pide bajo demanda, así que mientras está cerrado no genera
tráfico.

### Herramientas del mapa

Consulta de atributos al click (`GetFeatureInfo` sobre todas las capas visibles y consultables),
medición de distancias y áreas, dibujo de puntos, líneas y polígonos con color y etiqueta, buscador
de lugares (Nominatim), geolocalización, exportar la vista a PNG, pantalla completa y orientar al
norte.

### Filtros CQL

Cada capa acepta un `CQL_FILTER` propio, que se aplica al confirmarlo y viaja en las peticiones de
tiles y de consulta.

### Administración

En `/admin` se cargan y editan las fuentes, las capas y los mapas base. Todo se guarda en
`data/config.json`, con backup automático de la versión anterior en cada escritura y validación
contra JSON Schema antes de publicar: un config mal formado se rechaza en vez de tumbar el visor.

Las fuentes tienen un botón "Probar conexión" que lanza un `GetCapabilities` real y dice cuántas
capas contestó el servidor.

## Fuentes WMS

Cada fuente es un servidor. Se dan de alta en `/admin` con la URL del endpoint WMS (en GeoServer
termina en `/geoserver/wms`, o en `/geoserver/<workspace>/ows` para un servicio virtual de un solo
workspace).

Soporta autenticación por Basic, Bearer o API key. **Las credenciales nunca llegan al navegador:**
se guardan en el servidor, el config que se sirve al visor viene redactado, y el proxy las
reinyecta al hablar con cada servidor.

Las que vienen cargadas, todas públicas del IGN Argentina:

| Fuente | Endpoint | Capas |
|---|---|---|
| IGN WMS | `wms.ign.gob.ar/geoserver/wms` | 192 |
| IGN Ortomosaicos (vuelos fotogramétricos) | `imagenes.ign.gob.ar/geoserver/ortomosaicos_fotogrametria/ows` | 97 |
| IGN Ortomosaicos VANT (drones) | `imagenes.ign.gob.ar/geoserver/ortomosaicos_vant/ows` | 181 |
| IGN Cobertura del suelo | `imagenes.ign.gob.ar/geoserver/coberturas_del_suelo/ows` | 1 |
| IGN Riesgo de desastres (IG-GIRD) | `wms.ign.gob.ar/geoserver/ign_riesgo/ows` | 66 |

Se pueden borrar todas desde `/admin` y cargar las propias.

## Cómo está armado

```
src/app
  page.jsx              carga el config y monta el visor
  admin/                panel de administración (fuentes, capas, mapas base)
  api/                  config, capabilities, tile, legend, proxy, y el CRUD
  components/           mapa, panel de capas, catálogo, leyenda, detalle, herramientas
  lib/                  config, categorías, mapas base, estilo del mapa, WMS, validación
  lib/schema/           JSON Schema del config y un ejemplo válido
src/proxy.js            Basic Auth de /admin y de las APIs de escritura
data/config.default.json  config con el que arranca una instalación nueva
Dockerfile              build multi-stage sobre node:24-alpine
docker-compose.yml      el stack completo, con el volumen de data
```

Los tiles no se piden directo al servidor remoto sino a `/api/tile`, que traduce cada tile XYZ a un
`GetMap` con bbox en EPSG:3857. Así funciona con cualquier WMS, sin depender de que tenga GeoWebCache
ni CORS abierto. `GetCapabilities` y `GetFeatureInfo` van por `/api/proxy`, del mismo origen, que
además es el que agrega las credenciales.

El reparto entre lo compartido y lo personal es la idea central: la organización (qué categorías hay,
qué capa va en cuál y en qué orden) vive en `config.json` y la arma quien administra; el estado de
trabajo (qué está prendido, con qué opacidad, con qué filtro) vive en el `localStorage` de cada
persona. Si quien administra reorganiza las categorías, el cambio se ve, y a nadie se le pierde lo
que tenía prendido.

## Configuración

El formato de `config.json` está descrito en `src/app/lib/schema/config.schema.json`, con un ejemplo
completo y válido en `src/app/lib/schema/config.example.json`. Se puede editar a mano: el visor
detecta el cambio por fecha de modificación y lo toma sin reiniciar.

## Ideas para más adelante

Nada de esto está implementado. Son las direcciones que pide el proyecto por donde está parado hoy.

**Compartir la vista por URL.** Un visor institucional vive de poder mandar "mirá esto": qué capas,
con qué opacidad, con qué filtro y en qué encuadre. Hoy no hay forma de transmitir un estado, y todo
lo que haría falta ya vive en la sesión.

**Comparar capas con una cortina.** Las fuentes de ortomosaicos del IGN publican sus capas por año.
Poder deslizar una divisoria entre dos es la diferencia entre ver imágenes y compararlas.

**Dimensión temporal.** Varias capas del IGN, sobre todo las de riesgo, publican dimensión TIME en su
`GetCapabilities`, y hoy el visor la ignora. Un selector de fecha abriría ese conjunto entero.

**Impresión y salida cartográfica.** Exportar baja el canvas como PNG, sin título, leyenda, escala ni
norte, y un informe necesita eso. La composición de la leyenda ya está resuelta en el panel flotante.

**Autenticación por OIDC.** Hoy `/admin` se protege con una única contraseña y no hay noción de
usuario. Delegar la identidad en un proveedor externo es el paso natural para el escenario de
organismo. Sería autenticación del panel, no configuración por persona: la organización de las capas
es compartida y va a seguir siéndolo.

## Stack

Next.js 16 (App Router), React 19, MapLibre GL 4, Turf para las mediciones, Ajv para validar el
config y fast-xml-parser para leer los `GetCapabilities`.

## Licencia

MIT. Ver [LICENSE](LICENSE).

Los mapas base y las fuentes WMS que vienen cargadas tienen sus propias condiciones de uso y
atribución, que son de quien las publica y no de este proyecto.
