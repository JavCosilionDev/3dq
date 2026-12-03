const express = require('express');
const { calculateDepreciationPerHour } = require('../utils/printer-cost');

function hasValue(value) {
  return value !== undefined && value !== null && value !== '';
}

// Export a function that accepts a database instance
module.exports = (db) => {
  const router = express.Router();

// Get all printers
router.get('/', (req, res) => {
  try {
    const printers = db.prepare('SELECT * FROM printers ORDER BY name').all();
    res.json(printers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get active printers only
router.get('/active', (req, res) => {
  try {
    const printers = db.prepare("SELECT * FROM printers WHERE status = 'Active' ORDER BY name").all();
    res.json(printers);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get a single printer
router.get('/:id', (req, res) => {
  try {
    const printer = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    if (!printer) {
      return res.status(404).json({ error: 'Printer not found' });
    }
    
    res.json(printer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a printer
router.post('/', (req, res) => {
  try {
    const {
      name,
      material_diameter,
      price,
      depreciation_time,
      service_cost,
      power_usage,
      status
    } = req.body;

    // Validate required fields. The hourly rate is derived on the server.
    if (!name || !hasValue(material_diameter) || !hasValue(price) || !hasValue(depreciation_time)
        || !hasValue(service_cost) || !hasValue(power_usage)) {
      return res.status(400).json({ error: 'Please provide all required fields' });
    }
    if (!(Number(depreciation_time) > 0)) {
      return res.status(400).json({ error: 'Depreciation time must be greater than 0' });
    }

    const depreciationPerHour = calculateDepreciationPerHour(price, service_cost, depreciation_time);

    const stmt = db.prepare(`
      INSERT INTO printers (
        name, material_diameter, price, depreciation_time, 
        service_cost, power_usage, depreciation_per_hour, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      name,
      material_diameter,
      price,
      depreciation_time,
      service_cost,
      power_usage,
      depreciationPerHour,
      status || 'Active'
    );

    const printer = db.prepare('SELECT * FROM printers WHERE id = ?').get(info.lastInsertRowid);
    
    res.status(201).json(printer);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a printer
router.put('/:id', (req, res) => {
  try {
    const {
      name,
      material_diameter,
      price,
      depreciation_time,
      service_cost,
      power_usage,
      status
    } = req.body;

    // Validate required fields. The hourly rate is derived on the server.
    if (!name || !hasValue(material_diameter) || !hasValue(price) || !hasValue(depreciation_time)
        || !hasValue(service_cost) || !hasValue(power_usage)) {
      return res.status(400).json({ error: 'Please provide all required fields' });
    }
    if (!(Number(depreciation_time) > 0)) {
      return res.status(400).json({ error: 'Depreciation time must be greater than 0' });
    }

    // Check if printer exists
    const printer = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    if (!printer) {
      return res.status(404).json({ error: 'Printer not found' });
    }

    const depreciationPerHour = calculateDepreciationPerHour(price, service_cost, depreciation_time);

    const stmt = db.prepare(`
      UPDATE printers SET
        name = ?,
        material_diameter = ?,
        price = ?,
        depreciation_time = ?,
        service_cost = ?,
        power_usage = ?,
        depreciation_per_hour = ?,
        status = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    stmt.run(
      name,
      material_diameter,
      price,
      depreciation_time,
      service_cost,
      power_usage,
      depreciationPerHour,
      status || 'Active',
      req.params.id
    );

    const updatedPrinter = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    res.json(updatedPrinter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a printer
router.delete('/:id', (req, res) => {
  try {
    // Check if printer exists
    const printer = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    if (!printer) {
      return res.status(404).json({ error: 'Printer not found' });
    }

    // Check if printer is used in any quotes
    const usedInQuotes = db.prepare('SELECT COUNT(*) as count FROM quote_print_setup WHERE printer_id = ?').get(req.params.id);
    
    if (usedInQuotes.count > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete printer as it is used in quotes. Consider archiving it instead.' 
      });
    }

    db.prepare('DELETE FROM printers WHERE id = ?').run(req.params.id);
    
    res.json({ message: 'Printer deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Archive/unarchive a printer
router.patch('/:id/toggle-status', (req, res) => {
  try {
    // Check if printer exists
    const printer = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    if (!printer) {
      return res.status(404).json({ error: 'Printer not found' });
    }

    const newStatus = printer.status === 'Active' ? 'Archived' : 'Active';
    
    db.prepare('UPDATE printers SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(newStatus, req.params.id);
    
    const updatedPrinter = db.prepare('SELECT * FROM printers WHERE id = ?').get(req.params.id);
    
    res.json(updatedPrinter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

  return router;
};
