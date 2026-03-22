const express = require('express');
const router = express.Router();
const db = require('../database');

// GET /api/productos — listar con filtros
router.get('/', async (req, res) => {
  try {
    const { q, categoria, subcategoria, stock_critico, page = 1, limit = 50 } = req.query;
    let baseSql = `FROM productos p WHERE p.activo = 1`;
    const params = [];

    if (q) {
      baseSql += ` AND (p.sku LIKE ? OR p.nombre LIKE ? OR p.marca_repuesto LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (categoria) {
      baseSql += ` AND p.categoria = ?`;
      params.push(categoria);
    }
    if (subcategoria) {
      baseSql += ` AND p.subcategoria = ?`;
      params.push(subcategoria);
    }
    if (stock_critico === 'sin_stock') {
      baseSql += ` AND p.stock = 0`;
    } else if (stock_critico === 'bajo') {
      baseSql += ` AND p.stock > 0 AND p.stock <= p.stock_minimo AND p.stock_minimo > 0`;
    } else if (stock_critico === 'ok') {
      baseSql += ` AND (p.stock > p.stock_minimo OR p.stock_minimo = 0) AND p.stock > 0`;
    }

    const rowCount = await db.get(`SELECT COUNT(*) as c ${baseSql}`, params);
    const total = rowCount.c;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    
    let sql = `SELECT p.*, (SELECT COUNT(*) FROM aplicaciones a WHERE a.sku = p.sku) as total_aplicaciones ${baseSql}`;
    sql += ` ORDER BY p.nombre ASC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), offset);

    const rows = await db.all(sql, params);
    res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/productos/:sku
router.get('/:sku', async (req, res) => {
  try {
    const p = await db.get(`SELECT * FROM productos WHERE sku = ? AND activo = 1`, [req.params.sku]);
    if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
    const aplicaciones = await db.all(`SELECT * FROM aplicaciones WHERE sku = ?`, [req.params.sku]);
    const movimientos = await db.all(`SELECT * FROM movimientos WHERE sku = ? ORDER BY fecha DESC LIMIT 20`, [req.params.sku]);
    res.json({ ...p, aplicaciones, movimientos });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/productos
router.post('/', async (req, res) => {
  const { sku, nombre, categoria, subcategoria, marca_repuesto, precio, stock, stock_minimo, descripcion } = req.body;
  if (!sku || !nombre) return res.status(400).json({ error: 'SKU y nombre son requeridos' });
  try {
    await db.run(`
      INSERT INTO productos (sku, nombre, categoria, subcategoria, marca_repuesto, precio, stock, stock_minimo, descripcion)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [sku, nombre, categoria || '', subcategoria || '', marca_repuesto || '', precio || 0, stock || 0, stock_minimo || 0, descripcion || '']);
    res.status(201).json({ message: 'Producto creado', sku });
  } catch (e) {
    if (e.message.includes('UNIQUE constraint failed: productos.sku')) {
      return res.status(409).json({ error: `El SKU "${sku}" ya existe` });
    }
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/productos/:sku
router.put('/:sku', async (req, res) => {
  const { nombre, categoria, subcategoria, marca_repuesto, precio, stock_minimo, descripcion } = req.body;
  try {
    const result = await db.run(`
      UPDATE productos SET
        nombre=?, categoria=?, subcategoria=?, marca_repuesto=?, precio=?, stock_minimo=?, descripcion=?
      WHERE sku=? AND activo=1
    `, [nombre, categoria, subcategoria, marca_repuesto, precio, stock_minimo, descripcion, req.params.sku]);
    if (result.changes === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json({ message: 'Producto actualizado' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/productos/:sku (soft delete)
router.delete('/:sku', async (req, res) => {
  try {
    const result = await db.run(`UPDATE productos SET activo=0 WHERE sku=?`, [req.params.sku]);
    if (result.changes === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json({ message: 'Producto eliminado' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
