const express = require('express');
const { getNextQuoteNumber } = require('../utils/quote-number');
const { listQuoteImages, copyQuoteImages, removeImageFiles } = require('../services/images');
const { getDocument } = require('../services/pdf/exporter');

function normalizeShipping(input) {
  if (!input) return null;

  const value = (entry) => {
    const text = entry === undefined || entry === null ? '' : String(entry).trim();
    return text || null;
  };

  const shipping = {
    address: value(input.address),
    address_ext: value(input.address_ext),
    address_int: value(input.address_int),
    postal_code: value(input.postal_code),
    city: value(input.city),
    state: value(input.state),
    notes: value(input.notes),
  };

  return Object.values(shipping).some(Boolean) ? shipping : null;
}

function resolveClient(db, clientId) {
  if (clientId === undefined || clientId === null || clientId === '') {
    return null;
  }

  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(Number(clientId));
  return client || null;
}

function saveQuoteShipping(db, quoteId, input) {
  const shipping = normalizeShipping(input);
  db.prepare('DELETE FROM quote_shipping WHERE quote_id = ?').run(quoteId);

  if (!shipping) return;

  db.prepare(`
    INSERT INTO quote_shipping (
      quote_id, address, address_ext, address_int, postal_code, city, state, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    quoteId,
    shipping.address,
    shipping.address_ext,
    shipping.address_int,
    shipping.postal_code,
    shipping.city,
    shipping.state,
    shipping.notes
  );
}

// Export a function that accepts a database instance
module.exports = (db) => {
  const router = express.Router();

// Get all quotes
router.get('/', (req, res) => {
  try {
    const quotes = db.prepare('SELECT * FROM quotes ORDER BY created_at DESC').all();
    res.json(quotes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get a single quote with all related data
router.get('/:id', (req, res) => {
  try {
    const quote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(req.params.id);
    
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    
    // Get filaments used in this quote
    const filaments = db.prepare('SELECT * FROM quote_filaments WHERE quote_id = ?').all(req.params.id);
    
    // Get hardware used in this quote
    const hardware = db.prepare('SELECT * FROM quote_hardware WHERE quote_id = ?').all(req.params.id);
    
    // Get print setup for this quote
    const printSetup = db.prepare('SELECT * FROM quote_print_setup WHERE quote_id = ?').get(req.params.id);
    
    // Get labour for this quote
    const labour = db.prepare('SELECT * FROM quote_labour WHERE quote_id = ?').get(req.params.id);
    
    const images = listQuoteImages(db, req.params.id);
    const sales = db.prepare(`
      SELECT * FROM sales
      WHERE quote_id = ?
      ORDER BY sale_date DESC, id DESC
    `).all(req.params.id);

    const documentRow = db.prepare(`
      SELECT payload_json, source_quote_ids, template_version
      FROM quote_documents
      WHERE quote_id = ?
    `).get(req.params.id);

    let document = null;
    let sourceQuoteIds = [];
    if (documentRow) {
      try {
        document = JSON.parse(documentRow.payload_json);
      } catch (parseError) {
        document = null;
      }
      try {
        sourceQuoteIds = JSON.parse(documentRow.source_quote_ids || '[]');
      } catch (parseError) {
        sourceQuoteIds = [];
      }
    }

    const sourceQuotes = sourceQuoteIds.length > 0
      ? db.prepare(`
          SELECT id, quote_number, title, customer_name
          FROM quotes
          WHERE id IN (${sourceQuoteIds.map(() => '?').join(',')})
        `).all(...sourceQuoteIds)
      : [];

    const shipping = db.prepare('SELECT * FROM quote_shipping WHERE quote_id = ?').get(req.params.id) || null;
    let calculated = null;

    try {
      calculated = getDocument(db, req.params.id);
    } catch (documentError) {
      console.error('No se pudo calcular el documento de la cotización', documentError);
    }

    const quoteData = {
      ...quote,
      filaments,
      hardware,
      print_setup: printSetup,
      labour,
      images,
      sales,
      document: calculated?.document || document,
      totals: calculated?.totals || null,
      shipping,
      client: quote.client_id
        ? db.prepare('SELECT * FROM clients WHERE id = ?').get(quote.client_id) || null
        : null,
      source_quotes: sourceQuotes,
      template_version: documentRow?.template_version || null
    };
    
    res.json(quoteData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a new quote
router.post('/', (req, res) => {
  try {
    const {
      title,
      customer_name,
      date,
      description,
      notes,
      markup_percent,
      discount_percent,
      total_cost,
      quantity,
      filaments,
      hardware,
      print_setup,
      labour,
      shipping,
      client_id
    } = req.body;

    const client = resolveClient(db, client_id);
    if (client_id !== undefined && client_id !== null && client_id !== '' && !client) {
      return res.status(400).json({ error: 'Client not found' });
    }

    const customerName = client ? client.name : (customer_name || 'Público general');
    
    // Start a transaction
    const createdQuoteId = db.transaction(() => {
      const quoteNumber = getNextQuoteNumber(db);

      // Insert quote
      const quoteStmt = db.prepare(`
        INSERT INTO quotes (
          quote_number, title, customer_name, date, description, notes,
          markup_percent, discount_percent, total_cost, quantity, client_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const quoteInfo = quoteStmt.run(
        quoteNumber,
        title || `${quoteNumber} - ${customerName}`,
        customerName,
        date,
        description || null,
        notes || null,
        markup_percent,
        discount_percent || 0,
        total_cost,
        quantity || 1,
        client?.id || null
      );
      
      const quoteId = quoteInfo.lastInsertRowid;
      
      // Insert filaments
      if (filaments && filaments.length > 0) {
        const filamentStmt = db.prepare(`
          INSERT INTO quote_filaments (
            quote_id, filament_id, filament_name, filament_price_per_gram,
            grams_used, total_cost, material, color_name, color_hex, purge_grams
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        
        filaments.forEach(filament => {
          filamentStmt.run(
            quoteId,
            filament.filament_id,
            filament.filament_name,
            filament.filament_price_per_gram,
            filament.grams_used,
            filament.total_cost,
            filament.material || null,
            filament.color_name || null,
            filament.color_hex || null,
            Number(filament.purge_grams) || 0
          );
        });
      }
      
      // Insert hardware
      if (hardware && hardware.length > 0) {
        const hardwareStmt = db.prepare(`
          INSERT INTO quote_hardware (
            quote_id, hardware_id, hardware_name, quantity,
            unit_price, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        hardware.forEach(item => {
          hardwareStmt.run(
            quoteId,
            item.hardware_id,
            item.hardware_name,
            item.quantity,
            item.unit_price,
            item.total_cost
          );
        });
      }
      
      // Insert print setup
      if (print_setup) {
        const printSetupStmt = db.prepare(`
          INSERT INTO quote_print_setup (
            quote_id, printer_id, printer_name, print_time,
            power_cost, depreciation_cost
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        printSetupStmt.run(
          quoteId,
          print_setup.printer_id,
          print_setup.printer_name,
          print_setup.print_time,
          print_setup.power_cost,
          print_setup.depreciation_cost
        );
      }
      
      // Insert labour
      if (labour) {
        const labourStmt = db.prepare(`
          INSERT INTO quote_labour (
            quote_id, design_minutes, preparation_minutes,
            post_processing_minutes, other_minutes,
            labour_rate_per_hour, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        
        labourStmt.run(
          quoteId,
          labour.design_minutes,
          labour.preparation_minutes,
          labour.post_processing_minutes,
          labour.other_minutes,
          labour.labour_rate_per_hour,
          labour.total_cost
        );
      }

      saveQuoteShipping(db, quoteId, shipping);
      
      // Return the new quote ID
      return quoteId;
    })();

    res.status(201).json({ id: createdQuoteId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Duplicate an existing quote
router.post('/:id/duplicate', (req, res) => {
  try {
    const sourceQuote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(req.params.id);

    if (!sourceQuote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    const duplicatedQuote = db.transaction(() => {
      // Create the new quote with the next available quote number
      const quoteInfo = db.prepare(`
        INSERT INTO quotes (
          quote_number, title, customer_name, date, description, notes,
          markup_percent, discount_percent, total_cost, quantity, client_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        getNextQuoteNumber(db),
        sourceQuote.title,
        sourceQuote.customer_name,
        sourceQuote.date,
        sourceQuote.description,
        sourceQuote.notes,
        sourceQuote.markup_percent,
        sourceQuote.discount_percent,
        sourceQuote.total_cost,
        sourceQuote.quantity || 1,
        sourceQuote.client_id || null
      );

      const newQuoteId = quoteInfo.lastInsertRowid;

      // Copy all related quote data
      db.prepare(`
        INSERT INTO quote_filaments (
          quote_id, filament_id, filament_name, filament_price_per_gram,
          grams_used, total_cost, material, color_name, color_hex, purge_grams
        )
        SELECT ?, filament_id, filament_name, filament_price_per_gram,
               grams_used, total_cost, material, color_name, color_hex, purge_grams
        FROM quote_filaments
        WHERE quote_id = ?
      `).run(newQuoteId, sourceQuote.id);

      db.prepare(`
        INSERT INTO quote_hardware (
          quote_id, hardware_id, hardware_name, quantity, unit_price, total_cost
        )
        SELECT ?, hardware_id, hardware_name, quantity, unit_price, total_cost
        FROM quote_hardware
        WHERE quote_id = ?
      `).run(newQuoteId, sourceQuote.id);

      db.prepare(`
        INSERT INTO quote_print_setup (
          quote_id, printer_id, printer_name, print_time,
          power_cost, depreciation_cost
        )
        SELECT ?, printer_id, printer_name, print_time,
               power_cost, depreciation_cost
        FROM quote_print_setup
        WHERE quote_id = ?
      `).run(newQuoteId, sourceQuote.id);

      db.prepare(`
        INSERT INTO quote_labour (
          quote_id, design_minutes, preparation_minutes,
          post_processing_minutes, other_minutes,
          labour_rate_per_hour, total_cost
        )
        SELECT ?, design_minutes, preparation_minutes,
               post_processing_minutes, other_minutes,
               labour_rate_per_hour, total_cost
        FROM quote_labour
        WHERE quote_id = ?
      `).run(newQuoteId, sourceQuote.id);

      db.prepare(`
        INSERT INTO quote_shipping (
          quote_id, address, address_ext, address_int, postal_code, city, state, notes
        )
        SELECT ?, address, address_ext, address_int, postal_code, city, state, notes
        FROM quote_shipping
        WHERE quote_id = ?
      `).run(newQuoteId, sourceQuote.id);

      copyQuoteImages(db, sourceQuote.id, newQuoteId);

      const createdQuote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(newQuoteId);

      return {
        ...createdQuote,
        filaments: db.prepare('SELECT * FROM quote_filaments WHERE quote_id = ?').all(newQuoteId),
        hardware: db.prepare('SELECT * FROM quote_hardware WHERE quote_id = ?').all(newQuoteId),
        print_setup: db.prepare('SELECT * FROM quote_print_setup WHERE quote_id = ?').get(newQuoteId) || null,
        labour: db.prepare('SELECT * FROM quote_labour WHERE quote_id = ?').get(newQuoteId) || null,
        shipping: db.prepare('SELECT * FROM quote_shipping WHERE quote_id = ?').get(newQuoteId) || null,
        images: listQuoteImages(db, newQuoteId)
      };
    })();

    res.status(201).json(duplicatedQuote);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update an existing quote
router.put('/:id', (req, res) => {
  try {
    const {
      title,
      customer_name,
      date,
      description,
      notes,
      markup_percent,
      discount_percent,
      total_cost,
      filaments,
      hardware,
      print_setup,
      labour,
      quantity,
      shipping,
      client_id
    } = req.body;

    const client = resolveClient(db, client_id);
    if (client_id !== undefined && client_id !== null && client_id !== '' && !client) {
      return res.status(400).json({ error: 'Client not found' });
    }

    const customerName = client ? client.name : (customer_name || 'Público general');
    
    // Check if quote exists
    const existingQuote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(req.params.id);
    if (!existingQuote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    
    // Start a transaction
    db.transaction(() => {
      // Update quote
      const quoteStmt = db.prepare(`
        UPDATE quotes SET 
          quote_number = ?, 
          title = ?, 
          customer_name = ?, 
          date = ?, 
          description = ?,
          notes = ?, 
          markup_percent = ?,
          discount_percent = ?,
          total_cost = ?,
          quantity = ?,
          client_id = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      
      quoteStmt.run(
        existingQuote.quote_number,
        title || existingQuote.title,
        customerName,
        date || existingQuote.date,
        description || null,
        notes,
        markup_percent,
        discount_percent || 0,
        total_cost,
        quantity || 1,
        client?.id || null,
        req.params.id
      );
      
      // Delete existing filaments
      db.prepare('DELETE FROM quote_filaments WHERE quote_id = ?').run(req.params.id);
      
      // Insert new filaments
      if (filaments && filaments.length > 0) {
        const filamentStmt = db.prepare(`
          INSERT INTO quote_filaments (
            quote_id, filament_id, filament_name, filament_price_per_gram,
            grams_used, total_cost, material, color_name, color_hex, purge_grams
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        
        filaments.forEach(filament => {
          filamentStmt.run(
            req.params.id,
            filament.filament_id,
            filament.filament_name,
            filament.filament_price_per_gram,
            filament.grams_used,
            filament.total_cost,
            filament.material || null,
            filament.color_name || null,
            filament.color_hex || null,
            Number(filament.purge_grams) || 0
          );
        });
      }
      
      // Delete existing hardware
      db.prepare('DELETE FROM quote_hardware WHERE quote_id = ?').run(req.params.id);
      
      // Insert new hardware
      if (hardware && hardware.length > 0) {
        const hardwareStmt = db.prepare(`
          INSERT INTO quote_hardware (
            quote_id, hardware_id, hardware_name, quantity,
            unit_price, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        hardware.forEach(item => {
          hardwareStmt.run(
            req.params.id,
            item.hardware_id,
            item.hardware_name,
            item.quantity,
            item.unit_price,
            item.total_cost
          );
        });
      }
      
      // Delete existing print setup
      db.prepare('DELETE FROM quote_print_setup WHERE quote_id = ?').run(req.params.id);
      
      // Insert new print setup
      if (print_setup) {
        const printSetupStmt = db.prepare(`
          INSERT INTO quote_print_setup (
            quote_id, printer_id, printer_name, print_time,
            power_cost, depreciation_cost
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);
        
        printSetupStmt.run(
          req.params.id,
          print_setup.printer_id,
          print_setup.printer_name,
          print_setup.print_time,
          print_setup.power_cost,
          print_setup.depreciation_cost
        );
      }
      
      // Delete existing labour
      db.prepare('DELETE FROM quote_labour WHERE quote_id = ?').run(req.params.id);
      
      // Insert new labour
      if (labour) {
        const labourStmt = db.prepare(`
          INSERT INTO quote_labour (
            quote_id, design_minutes, preparation_minutes,
            post_processing_minutes, other_minutes,
            labour_rate_per_hour, total_cost
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `);
        
        labourStmt.run(
          req.params.id,
          labour.design_minutes,
          labour.preparation_minutes,
          labour.post_processing_minutes,
          labour.other_minutes,
          labour.labour_rate_per_hour,
          labour.total_cost
        );
      }

      saveQuoteShipping(db, req.params.id, shipping);
    })();

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a quote
router.delete('/:id', (req, res) => {
  try {
    // Check if quote exists
    const existingQuote = db.prepare('SELECT * FROM quotes WHERE id = ?').get(req.params.id);
    if (!existingQuote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    
    // Capture the files first; they are removed after the database commit.
    const imagePaths = db.prepare('SELECT stored_path FROM quote_images WHERE quote_id = ?')
      .all(req.params.id)
      .map((image) => image.stored_path);

    // Start a transaction
    db.transaction(() => {
      // Delete related data
      db.prepare('DELETE FROM quote_filaments WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_hardware WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_print_setup WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_labour WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_shipping WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM sales WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_images WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_documents WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_pdf_exports WHERE quote_id = ?').run(req.params.id);
      db.prepare('DELETE FROM quote_image_exports WHERE quote_id = ?').run(req.params.id);
      
      // Delete quote
      db.prepare('DELETE FROM quotes WHERE id = ?').run(req.params.id);
    })();

    removeImageFiles(imagePaths);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create a quick quote
router.post('/quick', (req, res) => {
  try {
    const {
      title,
      customer_name,
      date,
      notes,
      markup_percent,
      discount_percent,
      total_cost
    } = req.body;
    
    // The quote number is always assigned by the server.
    if (!customer_name || !total_cost) {
      return res.status(400).json({ error: 'Customer name and total cost are required' });
    }
    
    const quoteNumber = getNextQuoteNumber(db);

    // Insert quote
    const quoteStmt = db.prepare(`
      INSERT INTO quotes (
        quote_number, title, customer_name, date, notes, 
        markup_percent, discount_percent, total_cost
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const quoteInfo = quoteStmt.run(
      quoteNumber,
      title || `${quoteNumber} - ${customer_name}`,
      customer_name,
      date,
      notes || null,
      markup_percent || 0,
      discount_percent || 0,
      total_cost
    );
    
    const quoteId = quoteInfo.lastInsertRowid;
    
    // Return the new quote ID
    res.status(201).json({ id: quoteId });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});




  return router;
};
