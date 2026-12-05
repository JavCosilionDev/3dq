const express = require('express');

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function sendError(res, error) {
  console.error(error);
  return res.status(500).json({ error: 'Server error' });
}

function listClients(db, where = '', params = []) {
  return db.prepare(`
    SELECT
      clients.*,
      COUNT(DISTINCT quotes.id) AS quotes_count,
      COUNT(sales.id) AS sales_count,
      COALESCE(SUM(sales.amount), 0) AS total_purchases
    FROM clients
    LEFT JOIN quotes ON quotes.client_id = clients.id
    LEFT JOIN sales ON sales.quote_id = quotes.id
    ${where}
    GROUP BY clients.id
    ORDER BY clients.name COLLATE NOCASE
  `).all(...params).map((client) => ({
    ...client,
    total_purchases: roundMoney(client.total_purchases),
  }));
}

module.exports = (db) => {
  const router = express.Router();

  router.get('/', (req, res) => {
    try {
      const status = req.query.status;
      const clients = status
        ? listClients(db, 'WHERE clients.status = ?', [status])
        : listClients(db);
      res.json({ clients });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get('/active', (req, res) => {
    try {
      res.json({ clients: listClients(db, "WHERE clients.status = 'Active'") });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get('/:id', (req, res) => {
    try {
      const client = listClients(db, 'WHERE clients.id = ?', [req.params.id])[0];
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const quotes = db.prepare(`
        SELECT
          quotes.id,
          quotes.quote_number,
          quotes.title,
          quotes.date,
          quotes.total_cost,
          quotes.status,
          COALESCE(SUM(sales.amount), 0) AS sold_amount
        FROM quotes
        LEFT JOIN sales ON sales.quote_id = quotes.id
        WHERE quotes.client_id = ?
        GROUP BY quotes.id
        ORDER BY quotes.date DESC, quotes.id DESC
      `).all(req.params.id);

      res.json({ ...client, quotes });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.post('/', (req, res) => {
    try {
      const name = String(req.body.name || '').trim();
      if (!name) {
        return res.status(400).json({ error: 'Client name is required' });
      }

      const info = db.prepare(`
        INSERT INTO clients (name, phone, email, notes, status)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        name,
        req.body.phone ? String(req.body.phone).trim() : null,
        req.body.email ? String(req.body.email).trim() : null,
        req.body.notes ? String(req.body.notes).trim() : null,
        req.body.status === 'Archived' ? 'Archived' : 'Active'
      );

      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ client });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.put('/:id', (req, res) => {
    try {
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const name = String(req.body.name || '').trim();
      if (!name) {
        return res.status(400).json({ error: 'Client name is required' });
      }

      db.prepare(`
        UPDATE clients SET
          name = ?,
          phone = ?,
          email = ?,
          notes = ?,
          status = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        name,
        req.body.phone ? String(req.body.phone).trim() : null,
        req.body.email ? String(req.body.email).trim() : null,
        req.body.notes ? String(req.body.notes).trim() : null,
        req.body.status === 'Archived' ? 'Archived' : 'Active',
        req.params.id
      );

      const updated = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
      res.json({ client: updated });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.patch('/:id/toggle-status', (req, res) => {
    try {
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const status = client.status === 'Active' ? 'Archived' : 'Active';
      db.prepare('UPDATE clients SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(status, req.params.id);

      res.json({ client: db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id) });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.delete('/:id', (req, res) => {
    try {
      const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
      if (!client) {
        return res.status(404).json({ error: 'Client not found' });
      }

      const quotes = db.prepare('SELECT COUNT(*) AS count FROM quotes WHERE client_id = ?').get(req.params.id);
      if (quotes.count > 0) {
        return res.status(400).json({
          error: 'Cannot delete a client with quotes. Archive it instead.',
        });
      }

      db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (error) {
      sendError(res, error);
    }
  });

  return router;
};
