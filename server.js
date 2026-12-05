const express = require('express');
const path = require('path');
const morgan = require('morgan');
const fs = require('fs');
const { openDatabase, hasTable, countUserTables } = require('./utils/database');
const MigrationManager = require('./utils/migration-manager');
require('dotenv').config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 6123;

// Security headers. The app runs on the local network without auth.
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Only image uploads need the large body limit; everything else stays small.
const defaultJsonParser = express.json({ limit: '1mb' });
const imageJsonParser = express.json({ limit: '20mb' });
const IMAGE_UPLOAD_PATH = /^\/api\/quotes\/[^/]+\/images\/?$/;

app.use((req, res, next) => {
  const parser = req.method === 'POST' && IMAGE_UPLOAD_PATH.test(req.path)
    ? imageJsonParser
    : defaultJsonParser;
  parser(req, res, next);
});

app.use(morgan('dev'));

// Define paths for Docker compatibility
const CONFIG_DIR = process.env.CONFIG_DIR || path.join(__dirname, 'config');
const QUOTES_DIR = path.join(CONFIG_DIR, 'quotes');
const dbPath = path.join(CONFIG_DIR, '3dq.sqlite');

// Ensure config and quotes directories exist
if (!fs.existsSync(CONFIG_DIR)) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  console.log(`Created config directory: ${CONFIG_DIR}`);
}

if (!fs.existsSync(QUOTES_DIR)) {
  fs.mkdirSync(QUOTES_DIR, { recursive: true });
  console.log(`Created quotes directory: ${QUOTES_DIR}`);
}

// Inspect the database without ever deleting user data.
function runInitScript() {
  try {
    require('./utils/init-db');
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  }
}

function initializeDatabase() {
  if (!fs.existsSync(dbPath)) {
    console.log('Database file not found, will initialize a new one');
    runInitScript();
    return;
  }

  let probe;
  try {
    probe = openDatabase(dbPath, { readonly: true });
  } catch (error) {
    console.error(`Cannot open database at ${dbPath}: ${error.message}`);
    console.error('The file was left untouched. Restore a backup or move it aside before starting.');
    process.exit(1);
  }

  try {
    if (hasTable(probe, 'settings')) {
      console.log('Database exists and has tables');
      return;
    }

    if (countUserTables(probe) > 0) {
      console.error(`Database at ${dbPath} has tables but no "settings" table.`);
      console.error('Refusing to modify it. Restore a backup or fix the schema manually.');
      process.exit(1);
    }

    console.log('Database exists but is empty, will initialize');
  } catch (error) {
    console.error(`Cannot read database at ${dbPath}: ${error.message}`);
    console.error('The file was left untouched. Restore a backup or move it aside before starting.');
    process.exit(1);
  } finally {
    probe.close();
  }

  runInitScript();
}

initializeDatabase();

// Open the application connection with the pragmas the app relies on.
const db = openDatabase(dbPath);

// Back up the database before applying schema migrations.
const BACKUP_DIR = path.join(CONFIG_DIR, 'backups');
const MAX_BACKUPS = 5;

function backupDatabase() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  db.pragma('wal_checkpoint(TRUNCATE)');

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const target = path.join(BACKUP_DIR, `3dq-${stamp}.sqlite`);
  fs.copyFileSync(dbPath, target);

  const backups = fs.readdirSync(BACKUP_DIR)
    .filter((name) => /^3dq-\d{14}\.sqlite$/.test(name))
    .sort();
  while (backups.length > MAX_BACKUPS) {
    fs.unlinkSync(path.join(BACKUP_DIR, backups.shift()));
  }

  return target;
}

// Run database migrations
const migrationManager = new MigrationManager(db);
(async () => {
  try {
    console.log('Checking for database migrations...');
    const pending = migrationManager.getPendingMigrations();
    if (pending.length > 0) {
      console.log(`Database backup created: ${backupDatabase()}`);
    }
    const migrationsApplied = await migrationManager.runMigrations();
    if (migrationsApplied > 0) {
      console.log(`Applied ${migrationsApplied} database migrations`);
    }
  } catch (error) {
    console.error('Error applying migrations:', error);
    process.exit(1); // Exit if migrations fail
  }
})();

// Import routes
const createFilamentRoutes = require('./routes/filaments');
const createPrinterRoutes = require('./routes/printers');
const createHardwareRoutes = require('./routes/hardware');
const createQuoteRoutes = require('./routes/quotes');
const createQuickQuoteRoutes = require('./routes/quick_quote');
const createSettingsRoutes = require('./routes/settings');
const createSpoolmanRoutes = require('./routes/spoolman');
const createCountsRoutes = require('./routes/counts');
const createPdfRoutes = require('./routes/pdf');
const createSalesRoutes = require('./routes/sales');
const createMergeRoutes = require('./routes/merge');
const createImageRoutes = require('./routes/images');
const createAnalyticsRoutes = require('./routes/analytics');
const createClientRoutes = require('./routes/clients');

// Initialize routes with the database instance
const filamentRoutes = createFilamentRoutes(db);
const printerRoutes = createPrinterRoutes(db);
const hardwareRoutes = createHardwareRoutes(db);
const quoteRoutes = createQuoteRoutes(db);
const quickQuoteRoutes = createQuickQuoteRoutes(db);
const settingsRoutes = createSettingsRoutes(db);
const spoolmanRoutes = createSpoolmanRoutes(db);
const countsRoutes = createCountsRoutes(db);
const pdfRoutes = createPdfRoutes(db);
const salesRoutes = createSalesRoutes(db);
const mergeRoutes = createMergeRoutes(db);
const imageRoutes = createImageRoutes(db);
const analyticsRoutes = createAnalyticsRoutes(db);
const clientRoutes = createClientRoutes(db);

// Use routes
app.use('/api/filaments', filamentRoutes);
app.use('/api/printers', printerRoutes);
app.use('/api/hardware', hardwareRoutes);
app.use('/api/quotes', quoteRoutes);
app.use('/api/quick-quote', quickQuoteRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/spoolman', spoolmanRoutes);
// Add counts routes before other API routes to prevent conflicts
app.use('/api/counts', countsRoutes);
app.use('/api', pdfRoutes);
app.use('/api', salesRoutes);
app.use('/api', mergeRoutes);
app.use('/api', imageRoutes);
app.use('/api', analyticsRoutes);
app.use('/api/clients', clientRoutes);

// Unknown API routes must return JSON, not the SPA fallback.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Serve static assets in production
app.use(express.static(path.join(__dirname, 'client/build')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
});

// Any other unmatched request (for example a POST to an unknown path) returns JSON.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Central error handler: keeps API responses JSON and hides internal details.
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || error.statusCode || 500;
  if (status >= 500) {
    console.error(error);
  }
  res.status(status).json({ error: status >= 500 ? 'Server error' : error.message });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);

  server.close(() => {
    try {
      db.close();
      console.log('Database closed');
    } catch (error) {
      console.error('Error closing database:', error);
    }
    process.exit(0);
  });

  if (typeof server.closeIdleConnections === 'function') {
    server.closeIdleConnections();
  }

  setTimeout(() => {
    console.error('Forced shutdown after 10s');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = app;
