-- Vasdol EduSphere — create the MySQL database and the application user.
-- Run as a MySQL administrator (for example: mysql -u root -p < 01_create_database.sql).
-- Replace CHANGE_ME_STRONG_PASSWORD with your own strong password, then put the
-- same values in backend/.env (MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD).
-- No password is stored in this file.

CREATE DATABASE IF NOT EXISTS `vasdol_school_management`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'vasdol_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';
ALTER USER 'vasdol_app'@'localhost' IDENTIFIED BY 'CHANGE_ME_STRONG_PASSWORD';

GRANT ALL PRIVILEGES ON `vasdol_school_management`.* TO 'vasdol_app'@'localhost';
FLUSH PRIVILEGES;
