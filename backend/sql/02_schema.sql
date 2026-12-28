-- Vasdol EduSphere schema for the MySQL database `vasdol_school_management`.
-- Safe to run on a new database: every statement uses IF NOT EXISTS and no table is dropped.
-- Older tables get missing columns with ALTER TABLE ... ADD COLUMN IF NOT EXISTS (MySQL 8.0+).
-- The Django migration path (python manage.py migrate) creates the same tables.
SET NAMES utf8mb4;

-- auth_group
CREATE TABLE IF NOT EXISTS `auth_group` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- auth_group_permissions
CREATE TABLE IF NOT EXISTS `auth_group_permissions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `group_id` int NOT NULL,
  `permission_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `auth_group_permissions_group_id_permission_id_0cd325b0_uniq` (`group_id`,`permission_id`),
  KEY `auth_group_permissio_permission_id_84c5c92e_fk_auth_perm` (`permission_id`),
  CONSTRAINT `auth_group_permissio_permission_id_84c5c92e_fk_auth_perm` FOREIGN KEY (`permission_id`) REFERENCES `auth_permission` (`id`),
  CONSTRAINT `auth_group_permissions_group_id_b120cbf9_fk_auth_group_id` FOREIGN KEY (`group_id`) REFERENCES `auth_group` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- auth_permission
CREATE TABLE IF NOT EXISTS `auth_permission` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `content_type_id` int NOT NULL,
  `codename` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `auth_permission_content_type_id_codename_01ab375a_uniq` (`content_type_id`,`codename`),
  CONSTRAINT `auth_permission_content_type_id_2f476e4b_fk_django_co` FOREIGN KEY (`content_type_id`) REFERENCES `django_content_type` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_announcement
CREATE TABLE IF NOT EXISTS `core_announcement` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `audience` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` date DEFAULT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `published_by_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_announcement_published_by_id_65e8e92c_fk_core_user_id` (`published_by_id`),
  KEY `core_announ_college_d9b855_idx` (`college_id`,`audience`,`status`),
  CONSTRAINT `core_announcement_college_id_ff273a93_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_announcement_published_by_id_65e8e92c_fk_core_user_id` FOREIGN KEY (`published_by_id`) REFERENCES `core_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_assignment
CREATE TABLE IF NOT EXISTS `core_assignment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `due_date` date NOT NULL,
  `submitted` smallint unsigned NOT NULL,
  `total` smallint unsigned NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `teacher_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_assignment_teacher_id_4a7fbc70_fk_core_teacher_id` (`teacher_id`),
  KEY `core_assign_college_04794b_idx` (`college_id`,`class_name`,`due_date`),
  CONSTRAINT `core_assignment_college_id_0f3abed1_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_assignment_teacher_id_4a7fbc70_fk_core_teacher_id` FOREIGN KEY (`teacher_id`) REFERENCES `core_teacher` (`id`),
  CONSTRAINT `core_assignment_chk_1` CHECK ((`submitted` >= 0)),
  CONSTRAINT `core_assignment_chk_2` CHECK ((`total` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_attendance
CREATE TABLE IF NOT EXISTS `core_attendance` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` date NOT NULL,
  `period` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `teacher_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `present` smallint unsigned NOT NULL,
  `absent` smallint unsigned NOT NULL,
  `percentage` decimal(5,2) NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_section_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_attend_college_f28c18_idx` (`college_id`,`class_name`,`date`),
  KEY `core_attendance_class_section_id_9db8095f_fk_core_clas` (`class_section_id`),
  CONSTRAINT `core_attendance_class_section_id_9db8095f_fk_core_clas` FOREIGN KEY (`class_section_id`) REFERENCES `core_classsection` (`id`),
  CONSTRAINT `core_attendance_college_id_a3bd217e_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_attendance_chk_1` CHECK ((`present` >= 0)),
  CONSTRAINT `core_attendance_chk_2` CHECK ((`absent` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_auditlog
CREATE TABLE IF NOT EXISTS `core_auditlog` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `actor_name` varchar(140) COLLATE utf8mb4_unicode_ci NOT NULL,
  `action` varchar(140) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target` varchar(240) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ip` char(39) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL,
  `actor_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `core_auditlog_actor_id_ab091f3c_fk_core_user_id` (`actor_id`),
  KEY `core_auditl_college_db8e6a_idx` (`college_id`,`created_at`),
  CONSTRAINT `core_auditlog_actor_id_ab091f3c_fk_core_user_id` FOREIGN KEY (`actor_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_auditlog_college_id_5b3dc7a2_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_bus
CREATE TABLE IF NOT EXISTS `core_bus` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `bus_id` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reg_no` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `model_name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `capacity` smallint unsigned NOT NULL,
  `status` varchar(14) COLLATE utf8mb4_unicode_ci NOT NULL,
  `gps_enabled` tinyint(1) NOT NULL,
  `last_lat` decimal(9,6) DEFAULT NULL,
  `last_lng` decimal(9,6) DEFAULT NULL,
  `last_gps_at` datetime(6) DEFAULT NULL,
  `driver_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fitness_expiry` date DEFAULT NULL,
  `fuel_level` smallint unsigned NOT NULL,
  `insurance_expiry` date DEFAULT NULL,
  `odometer` int unsigned NOT NULL,
  `permit_expiry` date DEFAULT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_bus_college_id_bus_id_1b7af8f3_uniq` (`college_id`,`bus_id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_bus_driver_id_c6acc470_fk_core_user_id` (`driver_id`),
  CONSTRAINT `core_bus_college_id_d7b5a151_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_bus_driver_id_c6acc470_fk_core_user_id` FOREIGN KEY (`driver_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_bus_chk_1` CHECK ((`capacity` >= 0)),
  CONSTRAINT `core_bus_chk_2` CHECK ((`fuel_level` >= 0)),
  CONSTRAINT `core_bus_chk_3` CHECK ((`odometer` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_classsection
CREATE TABLE IF NOT EXISTS `core_classsection` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `section` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stage` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `students` int unsigned NOT NULL,
  `advisor` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `capacity` smallint unsigned NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_classsection_college_id_class_name_section_b1df76fc_uniq` (`college_id`,`class_name`,`section`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_classs_college_d5f951_idx` (`college_id`,`class_name`),
  CONSTRAINT `core_classsection_college_id_ff1c0e8c_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_classsection_chk_1` CHECK ((`students` >= 0)),
  CONSTRAINT `core_classsection_chk_2` CHECK ((`capacity` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_college
CREATE TABLE IF NOT EXISTS `core_college` (
  `id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `short_name` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `city` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `state` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `plan` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `billing_cycle` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `verified` tinyint(1) NOT NULL,
  `mrr` int unsigned NOT NULL,
  `addons` json NOT NULL,
  `modules` json NOT NULL,
  `trial_ends_at` date DEFAULT NULL,
  `renewal_at` date DEFAULT NULL,
  `created_at` datetime(6) NOT NULL,
  `color` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  CONSTRAINT `core_college_chk_1` CHECK ((`mrr` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_department
CREATE TABLE IF NOT EXISTS `core_department` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `name` varchar(140) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `hod_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `faculty_count` int unsigned NOT NULL,
  `student_count` int unsigned NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attendance` decimal(5,2) NOT NULL,
  `avg_cgpa` decimal(4,2) NOT NULL,
  `placement_rate` decimal(5,2) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_department_college_id_code_c4a7a59a_uniq` (`college_id`,`code`),
  UNIQUE KEY `record_key` (`record_key`),
  CONSTRAINT `core_department_college_id_efc1eb5e_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_department_chk_1` CHECK ((`faculty_count` >= 0)),
  CONSTRAINT `core_department_chk_2` CHECK ((`student_count` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_driver
CREATE TABLE IF NOT EXISTS `core_driver` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `licence_no` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `licence_expiry` date DEFAULT NULL,
  `experience` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `route_name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bus_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  UNIQUE KEY `user_id` (`user_id`),
  KEY `core_driver_bus_id_e3284c55_fk_core_bus_id` (`bus_id`),
  KEY `core_driver_college_id_d20d4221_fk_core_college_id` (`college_id`),
  CONSTRAINT `core_driver_bus_id_e3284c55_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_driver_college_id_d20d4221_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_driver_user_id_bdd60846_fk_core_user_id` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_examination
CREATE TABLE IF NOT EXISTS `core_examination` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` date NOT NULL,
  `time` varchar(48) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_examin_college_52df38_idx` (`college_id`,`class_name`,`date`),
  CONSTRAINT `core_examination_college_id_d3cd5e10_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_examresult
CREATE TABLE IF NOT EXISTS `core_examresult` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `student_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `roll_no` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `exam` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `percentage` decimal(5,2) NOT NULL,
  `grade` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_examre_college_c13131_idx` (`college_id`,`exam`),
  KEY `core_examresult_student_id_010378ea_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_examresult_college_id_2a419414_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_examresult_student_id_010378ea_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_feestructure
CREATE TABLE IF NOT EXISTS `core_feestructure` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `program` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `semester` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tuition` decimal(10,2) NOT NULL,
  `transport` decimal(10,2) NOT NULL,
  `hostel` decimal(10,2) NOT NULL,
  `total` decimal(10,2) NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_feestructure_college_id_dc6421b3_fk_core_college_id` (`college_id`),
  CONSTRAINT `core_feestructure_college_id_dc6421b3_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_feetransaction
CREATE TABLE IF NOT EXISTS `core_feetransaction` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `method` varchar(14) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `receipt_no` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `purpose` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `gateway_order_id` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `gateway_payment_id` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `gateway_signature_verified` tinyint(1) NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `recorded_by_id` bigint DEFAULT NULL,
  `student_id` bigint NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_feetra_college_acc008_idx` (`college_id`,`status`),
  KEY `core_feetransaction_recorded_by_id_8eeaf3d8_fk_core_user_id` (`recorded_by_id`),
  KEY `core_feetransaction_student_id_589b6ddf_fk_core_student_id` (`student_id`),
  KEY `core_feetransaction_gateway_payment_id_5725a4c4` (`gateway_payment_id`),
  CONSTRAINT `core_feetransaction_college_id_c7709973_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_feetransaction_recorded_by_id_8eeaf3d8_fk_core_user_id` FOREIGN KEY (`recorded_by_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_feetransaction_student_id_589b6ddf_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_genericrecord
CREATE TABLE IF NOT EXISTS `core_genericrecord` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `collection` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `record_key` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payload` json NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_genericrecord_collection_record_key_348152f1_uniq` (`collection`,`record_key`),
  KEY `core_generi_college_a8e82c_idx` (`college_id`,`collection`),
  CONSTRAINT `core_genericrecord_college_id_abe5a153_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_leaverequest
CREATE TABLE IF NOT EXISTS `core_leaverequest` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `kind` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `staff_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role_label` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `leave_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `from_date` date NOT NULL,
  `to_date` date NOT NULL,
  `days` smallint unsigned NOT NULL,
  `reason` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `child_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reported_on` date DEFAULT NULL,
  `applicant_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_leaver_college_e168ac_idx` (`college_id`,`kind`,`status`),
  KEY `core_leaverequest_applicant_id_a3607363_fk_core_user_id` (`applicant_id`),
  KEY `core_leaverequest_student_id_d20cb5b0_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_leaverequest_applicant_id_a3607363_fk_core_user_id` FOREIGN KEY (`applicant_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_leaverequest_college_id_ed22c9fb_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_leaverequest_student_id_d20cb5b0_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_leaverequest_chk_1` CHECK ((`days` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_mark
CREATE TABLE IF NOT EXISTS `core_mark` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `student_ref` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `assessment` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `max_marks` smallint unsigned NOT NULL,
  `marks` decimal(6,2) NOT NULL,
  `published` tinyint(1) NOT NULL,
  `updated_by` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_mark_college_fe4d88_idx` (`college_id`,`class_name`),
  KEY `core_mark_college_2bc3f8_idx` (`college_id`,`student_ref`),
  KEY `core_mark_student_id_87870ff0_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_mark_college_id_97f88fe0_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_mark_student_id_87870ff0_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_mark_chk_1` CHECK ((`max_marks` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_notification
CREATE TABLE IF NOT EXISTS `core_notification` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `recipient_role` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(14) COLLATE utf8mb4_unicode_ci NOT NULL,
  `severity` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `channels` json NOT NULL,
  `delivery` json NOT NULL,
  `dedupe_key` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `read` tinyint(1) NOT NULL,
  `retries` smallint unsigned NOT NULL,
  `link` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `meta` json NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_user_id` bigint DEFAULT NULL,
  `student_id` bigint DEFAULT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `dedupe_key` (`dedupe_key`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_notifi_college_7a5bc0_idx` (`college_id`,`recipient_role`,`recipient_user_id`,`read`),
  KEY `core_notification_recipient_user_id_7de89d8f_fk_core_user_id` (`recipient_user_id`),
  KEY `core_notification_student_id_7c0e3921_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_notification_college_id_4cffe204_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_notification_recipient_user_id_7de89d8f_fk_core_user_id` FOREIGN KEY (`recipient_user_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_notification_student_id_7c0e3921_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_notification_chk_1` CHECK ((`retries` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_parentlink
CREATE TABLE IF NOT EXISTS `core_parentlink` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `relation` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `verified` tinyint(1) NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `parent_id` bigint NOT NULL,
  `student_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_parentlink_parent_id_student_id_7351ebfc_uniq` (`parent_id`,`student_id`),
  KEY `core_parentlink_college_id_2aba4fad_fk_core_college_id` (`college_id`),
  KEY `core_parentlink_student_id_31e2fd03_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_parentlink_college_id_2aba4fad_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_parentlink_parent_id_1ff3933b_fk_core_user_id` FOREIGN KEY (`parent_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_parentlink_student_id_31e2fd03_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_route
CREATE TABLE IF NOT EXISTS `core_route` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `name` varchar(140) COLLATE utf8mb4_unicode_ci NOT NULL,
  `short_name` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `distance_km` decimal(6,2) NOT NULL,
  `active` tinyint(1) NOT NULL,
  `bus_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `path` json NOT NULL DEFAULT (_utf8mb3'[]'),
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_route_college_id_2ea2f4f8_fk_core_college_id` (`college_id`),
  KEY `core_route_bus_id_5a6fe9b7` (`bus_id`),
  CONSTRAINT `core_route_bus_id_5a6fe9b7_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_route_college_id_2ea2f4f8_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_routestop
CREATE TABLE IF NOT EXISTS `core_routestop` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(140) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sequence` smallint unsigned NOT NULL,
  `scheduled_time` time(6) NOT NULL,
  `window_close` time(6) NOT NULL,
  `kind` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `lat` decimal(9,6) DEFAULT NULL,
  `lng` decimal(9,6) DEFAULT NULL,
  `geofence_radius_m` int unsigned NOT NULL,
  `route_id` bigint NOT NULL,
  `map_x` smallint NOT NULL,
  `map_y` smallint NOT NULL,
  `stop_key` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_routestop_route_id_sequence_d4c37a74_uniq` (`route_id`,`sequence`),
  CONSTRAINT `core_routestop_route_id_79b06ebc_fk_core_route_id` FOREIGN KEY (`route_id`) REFERENCES `core_route` (`id`),
  CONSTRAINT `core_routestop_chk_1` CHECK ((`sequence` >= 0)),
  CONSTRAINT `core_routestop_chk_2` CHECK ((`geofence_radius_m` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_scanrecord
CREATE TABLE IF NOT EXISTS `core_scanrecord` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `student_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mode` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL,
  `result` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` varchar(240) COLLATE utf8mb4_unicode_ci NOT NULL,
  `device_id` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `bus_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `driver_id` bigint DEFAULT NULL,
  `student_id` bigint DEFAULT NULL,
  `trip_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `core_scanre_college_d93983_idx` (`college_id`,`trip_id`),
  KEY `core_scanrecord_bus_id_dc89d06d_fk_core_bus_id` (`bus_id`),
  KEY `core_scanrecord_driver_id_05b7a302_fk_core_user_id` (`driver_id`),
  KEY `core_scanrecord_student_id_13220061_fk_core_student_id` (`student_id`),
  KEY `core_scanrecord_trip_id_ffa16461_fk_core_trip_id` (`trip_id`),
  CONSTRAINT `core_scanrecord_bus_id_dc89d06d_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_scanrecord_college_id_77e305a0_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_scanrecord_driver_id_05b7a302_fk_core_user_id` FOREIGN KEY (`driver_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_scanrecord_student_id_13220061_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_scanrecord_trip_id_ffa16461_fk_core_trip_id` FOREIGN KEY (`trip_id`) REFERENCES `core_trip` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_student
CREATE TABLE IF NOT EXISTS `core_student` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `student_id` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `photo` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `roll_no` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `admission_no` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `semester` smallint unsigned NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `parent_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `parent_phone` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attendance_percent` decimal(5,2) NOT NULL,
  `cgpa` decimal(4,2) NOT NULL,
  `backlogs` smallint unsigned NOT NULL,
  `fee_total` int unsigned NOT NULL,
  `fee_paid` int unsigned NOT NULL,
  `risk` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_token` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `active` tinyint(1) NOT NULL,
  `bus_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pickup_stop_id` bigint DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  `address` varchar(240) COLLATE utf8mb4_unicode_ci NOT NULL,
  `admission_date` date DEFAULT NULL,
  `blood_group` varchar(8) COLLATE utf8mb4_unicode_ci NOT NULL,
  `dob` date DEFAULT NULL,
  `gender` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `year` smallint unsigned NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `qr_token` (`qr_token`),
  UNIQUE KEY `core_student_college_id_student_id_7dae6022_uniq` (`college_id`,`student_id`),
  UNIQUE KEY `user_id` (`user_id`),
  KEY `core_studen_college_043490_idx` (`college_id`,`class_name`),
  KEY `core_studen_college_002919_idx` (`college_id`,`bus_id`),
  KEY `core_student_bus_id_936edfe0_fk_core_bus_id` (`bus_id`),
  KEY `core_student_pickup_stop_id_8edb2aff_fk_core_routestop_id` (`pickup_stop_id`),
  KEY `core_student_class_name_555bb076` (`class_name`),
  CONSTRAINT `core_student_bus_id_936edfe0_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_student_college_id_9ba7e263_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_student_pickup_stop_id_8edb2aff_fk_core_routestop_id` FOREIGN KEY (`pickup_stop_id`) REFERENCES `core_routestop` (`id`),
  CONSTRAINT `core_student_user_id_666ccffd_fk_core_user_id` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_student_chk_1` CHECK ((`semester` >= 0)),
  CONSTRAINT `core_student_chk_2` CHECK ((`backlogs` >= 0)),
  CONSTRAINT `core_student_chk_3` CHECK ((`fee_total` >= 0)),
  CONSTRAINT `core_student_chk_4` CHECK ((`fee_paid` >= 0)),
  CONSTRAINT `core_student_chk_5` CHECK ((`year` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_studenttransportassignment
CREATE TABLE IF NOT EXISTS `core_studenttransportassignment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `stop_index` smallint unsigned NOT NULL,
  `active` tinyint(1) NOT NULL,
  `assigned_on` date DEFAULT NULL,
  `bus_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `route_id` bigint DEFAULT NULL,
  `student_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `student_id` (`student_id`),
  KEY `core_studen_college_024aad_idx` (`college_id`,`bus_id`),
  KEY `core_studenttransportassignment_bus_id_e61d9cc0_fk_core_bus_id` (`bus_id`),
  KEY `core_studenttranspor_route_id_b9dd9ad1_fk_core_rout` (`route_id`),
  CONSTRAINT `core_studenttranspor_college_id_3c6ae79f_fk_core_coll` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_studenttranspor_route_id_b9dd9ad1_fk_core_rout` FOREIGN KEY (`route_id`) REFERENCES `core_route` (`id`),
  CONSTRAINT `core_studenttranspor_student_id_0e64199f_fk_core_stud` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_studenttransportassignment_bus_id_e61d9cc0_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_studenttransportassignment_chk_1` CHECK ((`stop_index` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_subject
CREATE TABLE IF NOT EXISTS `core_subject` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `code` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `semester` smallint unsigned NOT NULL,
  `credits` smallint unsigned NOT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `teacher_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_subject_college_id_code_90edb438_uniq` (`college_id`,`code`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_subjec_college_4d3864_idx` (`college_id`,`class_name`),
  CONSTRAINT `core_subject_college_id_379f19a8_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_subject_chk_1` CHECK ((`semester` >= 0)),
  CONSTRAINT `core_subject_chk_2` CHECK ((`credits` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_teacher
CREATE TABLE IF NOT EXISTS `core_teacher` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `employee_id` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `designation` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subjects` json NOT NULL,
  `classes` json NOT NULL,
  `workload_hours` smallint unsigned NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `experience` smallint unsigned NOT NULL,
  `photo` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_teacher_college_id_employee_id_55c1ef51_uniq` (`college_id`,`employee_id`),
  UNIQUE KEY `record_key` (`record_key`),
  CONSTRAINT `core_teacher_college_id_67243547_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_teacher_chk_1` CHECK ((`workload_hours` >= 0)),
  CONSTRAINT `core_teacher_chk_2` CHECK ((`experience` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_timetableentry
CREATE TABLE IF NOT EXISTS `core_timetableentry` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `day` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `time_slot` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `teacher_name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_timeta_college_5805fc_idx` (`college_id`,`class_name`,`day`),
  CONSTRAINT `core_timetableentry_college_id_7f1a89ba_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_transportattendance
CREATE TABLE IF NOT EXISTS `core_transportattendance` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `status` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `board_time` time(6) DEFAULT NULL,
  `board_method` varchar(18) COLLATE utf8mb4_unicode_ci NOT NULL,
  `drop_time` time(6) DEFAULT NULL,
  `drop_method` varchar(18) COLLATE utf8mb4_unicode_ci NOT NULL,
  `absence_reason` varchar(240) COLLATE utf8mb4_unicode_ci NOT NULL,
  `parent_notified` tinyint(1) NOT NULL,
  `notification_sent_at` datetime(6) DEFAULT NULL,
  `override_note` varchar(240) COLLATE utf8mb4_unicode_ci NOT NULL,
  `board_stop_id` bigint DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `drop_stop_id` bigint DEFAULT NULL,
  `override_by_id` bigint DEFAULT NULL,
  `stop_id` bigint NOT NULL,
  `student_id` bigint NOT NULL,
  `trip_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_transportattendance_trip_id_student_id_49a1acc6_uniq` (`trip_id`,`student_id`),
  KEY `core_transp_college_5d6d81_idx` (`college_id`,`trip_id`,`status`),
  KEY `core_transportattend_board_stop_id_556668b5_fk_core_rout` (`board_stop_id`),
  KEY `core_transportattend_drop_stop_id_49a4cf4e_fk_core_rout` (`drop_stop_id`),
  KEY `core_transportattendance_override_by_id_d6216973_fk_core_user_id` (`override_by_id`),
  KEY `core_transportattendance_stop_id_bcb125d8_fk_core_routestop_id` (`stop_id`),
  KEY `core_transportattendance_student_id_64e6239f_fk_core_student_id` (`student_id`),
  CONSTRAINT `core_transportattend_board_stop_id_556668b5_fk_core_rout` FOREIGN KEY (`board_stop_id`) REFERENCES `core_routestop` (`id`),
  CONSTRAINT `core_transportattend_drop_stop_id_49a4cf4e_fk_core_rout` FOREIGN KEY (`drop_stop_id`) REFERENCES `core_routestop` (`id`),
  CONSTRAINT `core_transportattendance_college_id_9ee28305_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_transportattendance_override_by_id_d6216973_fk_core_user_id` FOREIGN KEY (`override_by_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_transportattendance_stop_id_bcb125d8_fk_core_routestop_id` FOREIGN KEY (`stop_id`) REFERENCES `core_routestop` (`id`),
  CONSTRAINT `core_transportattendance_student_id_64e6239f_fk_core_student_id` FOREIGN KEY (`student_id`) REFERENCES `core_student` (`id`),
  CONSTRAINT `core_transportattendance_trip_id_907fe893_fk_core_trip_id` FOREIGN KEY (`trip_id`) REFERENCES `core_trip` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_trip
CREATE TABLE IF NOT EXISTS `core_trip` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `date` date NOT NULL,
  `status` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `current_stop_index` smallint unsigned NOT NULL,
  `sim_time` time(6) DEFAULT NULL,
  `started_at` datetime(6) DEFAULT NULL,
  `ended_at` datetime(6) DEFAULT NULL,
  `bus_id` bigint NOT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `driver_id` bigint DEFAULT NULL,
  `route_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `core_trip_college_c7b6ac_idx` (`college_id`,`status`),
  KEY `core_trip_college_2ebd86_idx` (`college_id`,`date`),
  KEY `core_trip_bus_id_4eceeecd_fk_core_bus_id` (`bus_id`),
  KEY `core_trip_driver_id_ecc55dbe_fk_core_user_id` (`driver_id`),
  KEY `core_trip_route_id_629f93a5_fk_core_route_id` (`route_id`),
  CONSTRAINT `core_trip_bus_id_4eceeecd_fk_core_bus_id` FOREIGN KEY (`bus_id`) REFERENCES `core_bus` (`id`),
  CONSTRAINT `core_trip_college_id_ce6906a4_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`),
  CONSTRAINT `core_trip_driver_id_ecc55dbe_fk_core_user_id` FOREIGN KEY (`driver_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `core_trip_route_id_629f93a5_fk_core_route_id` FOREIGN KEY (`route_id`) REFERENCES `core_route` (`id`),
  CONSTRAINT `core_trip_chk_1` CHECK ((`current_stop_index` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_user
CREATE TABLE IF NOT EXISTS `core_user` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `password` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_login` datetime(6) DEFAULT NULL,
  `is_superuser` tinyint(1) NOT NULL,
  `first_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_staff` tinyint(1) NOT NULL,
  `is_active` tinyint(1) NOT NULL,
  `date_joined` datetime(6) NOT NULL,
  `email` varchar(254) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(24) COLLATE utf8mb4_unicode_ci NOT NULL,
  `avatar` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `assigned_classes` json NOT NULL,
  `last_seen_ip` char(39) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `college_id` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `record_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `record_key` (`record_key`),
  KEY `core_user_college_9cdf7d_idx` (`college_id`,`role`),
  CONSTRAINT `core_user_college_id_e2074440_fk_core_college_id` FOREIGN KEY (`college_id`) REFERENCES `core_college` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_user_groups
CREATE TABLE IF NOT EXISTS `core_user_groups` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `group_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_user_groups_user_id_group_id_c82fcad1_uniq` (`user_id`,`group_id`),
  KEY `core_user_groups_group_id_fe8c697f_fk_auth_group_id` (`group_id`),
  CONSTRAINT `core_user_groups_group_id_fe8c697f_fk_auth_group_id` FOREIGN KEY (`group_id`) REFERENCES `auth_group` (`id`),
  CONSTRAINT `core_user_groups_user_id_70b4d9b8_fk_core_user_id` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- core_user_user_permissions
CREATE TABLE IF NOT EXISTS `core_user_user_permissions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `permission_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `core_user_user_permissions_user_id_permission_id_73ea0daa_uniq` (`user_id`,`permission_id`),
  KEY `core_user_user_permi_permission_id_35ccf601_fk_auth_perm` (`permission_id`),
  CONSTRAINT `core_user_user_permi_permission_id_35ccf601_fk_auth_perm` FOREIGN KEY (`permission_id`) REFERENCES `auth_permission` (`id`),
  CONSTRAINT `core_user_user_permissions_user_id_085123d3_fk_core_user_id` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- django_admin_log
CREATE TABLE IF NOT EXISTS `django_admin_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `action_time` datetime(6) NOT NULL,
  `object_id` longtext COLLATE utf8mb4_unicode_ci,
  `object_repr` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `action_flag` smallint unsigned NOT NULL,
  `change_message` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `content_type_id` int DEFAULT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `django_admin_log_content_type_id_c4bce8eb_fk_django_co` (`content_type_id`),
  KEY `django_admin_log_user_id_c564eba6_fk_core_user_id` (`user_id`),
  CONSTRAINT `django_admin_log_content_type_id_c4bce8eb_fk_django_co` FOREIGN KEY (`content_type_id`) REFERENCES `django_content_type` (`id`),
  CONSTRAINT `django_admin_log_user_id_c564eba6_fk_core_user_id` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`),
  CONSTRAINT `django_admin_log_chk_1` CHECK ((`action_flag` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- django_content_type
CREATE TABLE IF NOT EXISTS `django_content_type` (
  `id` int NOT NULL AUTO_INCREMENT,
  `app_label` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `model` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `django_content_type_app_label_model_76bd3d3b_uniq` (`app_label`,`model`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- django_migrations
CREATE TABLE IF NOT EXISTS `django_migrations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `app` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `applied` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- django_session
CREATE TABLE IF NOT EXISTS `django_session` (
  `session_key` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `session_data` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `expire_date` datetime(6) NOT NULL,
  PRIMARY KEY (`session_key`),
  KEY `django_session_expire_date_a5c62663` (`expire_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- token_blacklist_blacklistedtoken
CREATE TABLE IF NOT EXISTS `token_blacklist_blacklistedtoken` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `blacklisted_at` datetime(6) NOT NULL,
  `token_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_id` (`token_id`),
  CONSTRAINT `token_blacklist_blacklistedtoken_token_id_3cc7fe56_fk` FOREIGN KEY (`token_id`) REFERENCES `token_blacklist_outstandingtoken` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- token_blacklist_outstandingtoken
CREATE TABLE IF NOT EXISTS `token_blacklist_outstandingtoken` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `token` longtext COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `expires_at` datetime(6) NOT NULL,
  `user_id` bigint DEFAULT NULL,
  `jti` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_blacklist_outstandingtoken_jti_hex_d9bdf6f7_uniq` (`jti`),
  KEY `token_blacklist_outs_user_id_83bc629a_fk_core_user` (`user_id`),
  CONSTRAINT `token_blacklist_outs_user_id_83bc629a_fk_core_user` FOREIGN KEY (`user_id`) REFERENCES `core_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
