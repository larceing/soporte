// Registro de cambios y sesiones con permisos revisados. Solo añade: la versión anterior de Odin
// sigue funcionando con esta base.
module.exports = [
  `CREATE TABLE IF NOT EXISTS ha_auditoria (
     id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
     cuando DATETIME NOT NULL,
     usuario VARCHAR(100) NOT NULL,
     via VARCHAR(60) NOT NULL,
     accion VARCHAR(120) NOT NULL,
     objeto VARCHAR(40) NOT NULL DEFAULT '',
     estado SMALLINT UNSIGNED NOT NULL,
     peticion VARCHAR(64) NOT NULL,
     INDEX idx_ha_auditoria_cuando (cuando)
   ) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `ALTER TABLE ha_sesion ADD COLUMN IF NOT EXISTS refresco TEXT NULL`,
  `ALTER TABLE ha_sesion ADD COLUMN IF NOT EXISTS revisada_en DATETIME NULL`
];
