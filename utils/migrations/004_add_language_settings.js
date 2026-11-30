exports.up = function(db) {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insert.run('ui_language', 'en');
  insert.run('pdf_language', 'es');
};

exports.down = function() {
  console.log('La migración 004 no se revierte automáticamente');
};
