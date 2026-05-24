/**
 * WiFi Send - Servidor de archivos para LAN
 *
 * Levanta un servidor HTTP local. Todos los dispositivos conectados a la misma
 * red WiFi pueden abrir http://<IP-local>:3000 desde el navegador para subir
 * y descargar archivos en tiempo real. No requiere Internet.
 */

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const multer = require('multer');
const { Server } = require('socket.io');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Asegurar carpeta uploads
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// --- Configuracion Multer (uploads) -----------------------------------------
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    // Conservar el nombre original pero anteponer timestamp para evitar choques
    const safeName = file.originalname.replace(/[^\w.\- ]+/g, '_');
    cb(null, `${Date.now()}__${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 * 1024 }, // 5 GB por archivo
});

// --- App / IO ---------------------------------------------------------------
const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e8 });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/files', express.static(UPLOAD_DIR));

// Helper: lista de archivos en uploads
function listFiles() {
  return fs
    .readdirSync(UPLOAD_DIR)
    .map((name) => {
      const full = path.join(UPLOAD_DIR, name);
      const stat = fs.statSync(full);
      // Nombre visible: quitar el prefijo "timestamp__"
      const display = name.includes('__') ? name.split('__').slice(1).join('__') : name;
      return {
        id: name,
        name: display,
        size: stat.size,
        uploadedAt: stat.mtimeMs,
      };
    })
    .sort((a, b) => b.uploadedAt - a.uploadedAt);
}

// --- Endpoints --------------------------------------------------------------
app.get('/api/files', (_req, res) => {
  res.json(listFiles());
});

app.post('/api/upload', upload.array('files', 50), (req, res) => {
  const uploader = req.body.uploader || 'Anonimo';
  const uploaded = (req.files || []).map((f) => ({
    id: f.filename,
    name: f.originalname,
    size: f.size,
  }));

  // Notificar a todos los clientes conectados
  io.emit('files:changed', { reason: 'uploaded', uploader, files: uploaded });
  res.json({ ok: true, files: uploaded });
});

app.get('/api/download/:id', (req, res) => {
  const id = req.params.id;
  const full = path.join(UPLOAD_DIR, id);
  if (!fs.existsSync(full) || !full.startsWith(UPLOAD_DIR)) {
    return res.status(404).json({ error: 'No encontrado' });
  }
  const display = id.includes('__') ? id.split('__').slice(1).join('__') : id;
  res.download(full, display);
});

app.delete('/api/files/:id', (req, res) => {
  const id = req.params.id;
  const full = path.join(UPLOAD_DIR, id);
  if (!fs.existsSync(full) || !full.startsWith(UPLOAD_DIR)) {
    return res.status(404).json({ error: 'No encontrado' });
  }
  fs.unlinkSync(full);
  io.emit('files:changed', { reason: 'deleted', id });
  res.json({ ok: true });
});

// QR del servidor (para escanear desde el celular)
app.get('/api/qr', async (_req, res) => {
  const url = `http://${getLocalIp()}:${PORT}`;
  try {
    const dataUrl = await QRCode.toDataURL(url, { width: 220, margin: 1 });
    res.json({ url, qr: dataUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Socket.io --------------------------------------------------------------
io.on('connection', (socket) => {
  socket.emit('files:list', listFiles());
});

// --- Arranque ---------------------------------------------------------------
function getLocalIp() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

server.listen(PORT, '0.0.0.0', async () => {
  const ip = getLocalIp();
  const url = `http://${ip}:${PORT}`;
  console.log('\n  WiFi Send corriendo');
  console.log(`  - Local:    http://localhost:${PORT}`);
  console.log(`  - Red WiFi: ${url}`);
  console.log('\n  Abre la URL "Red WiFi" desde cualquier dispositivo conectado a la misma red.\n');

  // QR ASCII en consola para escaneo rapido
  try {
    const ascii = await QRCode.toString(url, { type: 'terminal', small: true });
    console.log(ascii);
  } catch (_) {
    /* ignore */
  }
});
