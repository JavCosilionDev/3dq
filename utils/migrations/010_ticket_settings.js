exports.up = function(db) {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');

  insert.run('ticket_thanks', 'Gracias por tu compra ♥');
  insert.run('ticket_warranty', 'Este producto cuenta con 2 semanas de garantía a partir de la fecha de entrega.');
  insert.run('ticket_care_note', 'Para conservarlo en buen estado evita la exposición prolongada al sol.');
  insert.run('ticket_closing', 'Esperamos que te guste :)');
  insert.run('ticket_social_instagram', '@imprematica');
  insert.run('ticket_social_facebook', '');
  insert.run('ticket_social_x', '');
  insert.run('ticket_social_tiktok', '');
  insert.run('ticket_social_whatsapp', '');
  insert.run('ticket_social_youtube', '');
  insert.run('ticket_social_website', 'imprematica.com');
};

exports.down = function() {
  console.log('La migración 010 no se revierte automáticamente');
};
