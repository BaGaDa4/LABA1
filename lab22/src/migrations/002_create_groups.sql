-- +migrate Up
CREATE TABLE IF NOT EXISTS class_groups (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(20) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO class_groups (name) VALUES ('ББМО-01-23'), ('ББМО-02-23'), ('ББМО-03-23');

-- +migrate Down
DROP TABLE IF EXISTS class_groups;