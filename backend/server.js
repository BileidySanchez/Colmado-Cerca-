
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Archivo donde se almacenarán los pedidos recibidos.
const archivoPedidos = path.join(__dirname, 'pedidos.json');

// Crear el archivo si todavía no existe.
if (!fs.existsSync(archivoPedidos)) {
  fs.writeFileSync(archivoPedidos, JSON.stringify([], null, 2));
}

// Recibir pedidos enviados por la aplicación.
app.post('/pedidos', (req, res) => {
  const nuevoPedido = req.body;

  if (!nuevoPedido.id || !nuevoPedido.productos || !nuevoPedido.total) {
    return res.status(400).json({
      mensaje: 'Los datos del pedido están incompletos.'
    });
  }

  const pedidos = JSON.parse(fs.readFileSync(archivoPedidos, 'utf8'));

  // Evitar guardar dos veces el mismo pedido.
  const existe = pedidos.some(pedido => pedido.id === nuevoPedido.id);

  if (!existe) {
    pedidos.push({
      ...nuevoPedido,
      estado: 'sincronizado',
      fechaSincronizacion: new Date().toISOString()
    });

    fs.writeFileSync(archivoPedidos, JSON.stringify(pedidos, null, 2));
  }

  res.status(200).json({
    mensaje: 'Pedido sincronizado correctamente.',
    id: nuevoPedido.id
  });
});

// Consultar los pedidos recibidos.
app.get('/pedidos', (req, res) => {
  const pedidos = JSON.parse(fs.readFileSync(archivoPedidos, 'utf8'));
  res.json(pedidos);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor de Colmado Cerca activo en http://localhost:${PORT}`);
});
