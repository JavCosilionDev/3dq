function extractColorName(name, type) {
  const material = String(type || '').trim();
  let rest = String(name || '').trim();

  if (material) {
    const index = rest.toLowerCase().indexOf(material.toLowerCase());
    if (index >= 0) {
      rest = `${rest.slice(0, index)} ${rest.slice(index + material.length)}`.trim();
    }
  }

  const tokens = rest.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';
  return tokens.length === 1 ? tokens[0] : tokens.slice(1).join(' ');
}

exports.up = function(db) {
  const before = new Set(
    db.prepare('PRAGMA table_info(filaments)').all().map((column) => column.name)
  );
  const renameTone = before.has('color') && !before.has('tone');

  if (renameTone) {
    db.exec('ALTER TABLE filaments RENAME COLUMN color TO tone');
  }

  const afterRename = new Set(
    db.prepare('PRAGMA table_info(filaments)').all().map((column) => column.name)
  );

  if (!afterRename.has('tone')) {
    db.exec("ALTER TABLE filaments ADD COLUMN tone TEXT NOT NULL DEFAULT '#ffffff'");
  }
  if (!afterRename.has('color')) {
    db.exec("ALTER TABLE filaments ADD COLUMN color TEXT NOT NULL DEFAULT ''");
  }

  if (!renameTone) return;

  const rows = db.prepare('SELECT id, name, type FROM filaments').all();
  const update = db.prepare('UPDATE filaments SET color = ? WHERE id = ?');

  for (const row of rows) {
    update.run(extractColorName(row.name, row.type), row.id);
  }
};

exports.down = function() {
  console.log('La migración 005 no se revierte automáticamente');
};
