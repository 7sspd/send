# WiFi Send

Pequeña web para **compartir archivos, fotos, videos y documentos entre dispositivos
de la misma red WiFi**, sin necesidad de Internet ni servicios en la nube.

Levantas un servidor local en una computadora o celular, y cualquier otro
dispositivo conectado al mismo WiFi (laptop, móvil, tablet) abre la URL en su
navegador y ya puede subir/descargar.

## Cómo funciona

1. Una máquina (la que tenga Node.js) corre `npm start`.
2. El servidor muestra en consola la URL local (ej. `http://192.168.1.42:3000`)
   y un QR para escanear desde el móvil.
3. Cualquier dispositivo en la misma red WiFi abre esa URL en el navegador.
4. Arrastra archivos o pulsa "Elegir archivos" para subirlos.
5. El resto de dispositivos ven la lista en tiempo real (Socket.io) y pueden
   descargar o eliminar.

Los archivos se guardan en la carpeta `uploads/` del servidor.

## Requisitos

- Node.js 16 o superior.
- Todos los dispositivos en la **misma red WiFi/LAN**.

## Instalación y uso

```bash
npm install
npm start
```

La consola mostrará algo como:

```
  WiFi Send corriendo
  - Local:    http://localhost:3000
  - Red WiFi: http://192.168.1.42:3000
```

Abre la URL "Red WiFi" desde el otro dispositivo (o escanea el QR que se
imprime en la consola) y listo.

### Cambiar el puerto

```bash
PORT=8080 npm start
```

## Endpoints

| Método | Ruta                  | Descripción                           |
| ------ | --------------------- | ------------------------------------- |
| GET    | `/api/files`          | Lista de archivos                     |
| POST   | `/api/upload`         | Sube archivos (multipart, campo `files`) |
| GET    | `/api/download/:id`   | Descarga un archivo                   |
| DELETE | `/api/files/:id`      | Elimina un archivo                    |
| GET    | `/api/qr`             | URL local + QR en data URL            |

## Notas

- Tope de 5 GB por archivo (configurable en `server.js`).
- Si el firewall bloquea el puerto, abrelo para que otros dispositivos
  puedan conectarse al servidor.
- Es solo HTTP. Si necesitas HTTPS (por ejemplo para usar Web APIs como cámara)
  añade un proxy con `caddy` o `mkcert` delante.

## Estructura

```
send/
├── server.js          # Servidor Express + Socket.io
├── package.json
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
└── uploads/           # Se crea al arrancar
```
