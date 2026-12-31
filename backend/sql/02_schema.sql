-- Vasdol EduSphere schema for the SQLite3 database (backend/db.sqlite3).
-- Generated from the live database. No DROP statements.
-- The database file is created by: python manage.py migrate

CREATE TABLE IF NOT EXISTS "auth_group" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "name" varchar(150) NOT NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "auth_group_permissions" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "group_id" integer NOT NULL REFERENCES "auth_group" ("id") DEFERRABLE INITIALLY DEFERRED, "permission_id" integer NOT NULL REFERENCES "auth_permission" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "auth_permission" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "content_type_id" integer NOT NULL REFERENCES "django_content_type" ("id") DEFERRABLE INITIALLY DEFERRED, "codename" varchar(100) NOT NULL, "name" varchar(255) NOT NULL);

CREATE TABLE IF NOT EXISTS "core_announcement" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "title" varchar(180) NOT NULL, "message" text NOT NULL, "audience" varchar(12) NOT NULL, "date" date NULL, "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "published_by_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_assignment" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "title" varchar(160) NOT NULL, "description" text NOT NULL, "subject" varchar(80) NOT NULL, "class_name" varchar(32) NOT NULL, "due_date" date NOT NULL, "submitted" smallint unsigned NOT NULL CHECK ("submitted" >= 0), "total" smallint unsigned NOT NULL CHECK ("total" >= 0), "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "teacher_id" bigint NULL REFERENCES "core_teacher" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_attendance" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "class_name" varchar(32) NOT NULL, "date" date NOT NULL, "period" varchar(40) NOT NULL, "subject" varchar(80) NOT NULL, "teacher_name" varchar(120) NOT NULL, "present" smallint unsigned NOT NULL CHECK ("present" >= 0), "absent" smallint unsigned NOT NULL CHECK ("absent" >= 0), "percentage" decimal NOT NULL, "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "class_section_id" bigint NULL REFERENCES "core_classsection" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_auditlog" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "actor_name" varchar(140) NOT NULL, "action" varchar(140) NOT NULL, "target" varchar(240) NOT NULL, "ip" char(39) NULL, "created_at" datetime NOT NULL, "actor_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_bus" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "bus_id" varchar(16) NOT NULL, "reg_no" varchar(24) NOT NULL, "model_name" varchar(80) NOT NULL, "capacity" smallint unsigned NOT NULL CHECK ("capacity" >= 0), "status" varchar(14) NOT NULL, "gps_enabled" bool NOT NULL, "last_lat" decimal NULL, "last_lng" decimal NULL, "last_gps_at" datetime NULL, "driver_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "fitness_expiry" date NULL, "fuel_level" smallint unsigned NOT NULL CHECK ("fuel_level" >= 0), "insurance_expiry" date NULL, "odometer" integer unsigned NOT NULL CHECK ("odometer" >= 0), "permit_expiry" date NULL, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_classsection" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "class_name" varchar(32) NOT NULL, "section" varchar(8) NOT NULL, "stage" varchar(40) NOT NULL, "room" varchar(40) NOT NULL, "students" integer unsigned NOT NULL CHECK ("students" >= 0), "advisor" varchar(120) NOT NULL, "capacity" smallint unsigned NOT NULL CHECK ("capacity" >= 0), "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_college" ("id" varchar(40) NOT NULL PRIMARY KEY, "code" varchar(24) NOT NULL UNIQUE, "name" varchar(160) NOT NULL, "short_name" varchar(60) NOT NULL, "city" varchar(80) NOT NULL, "state" varchar(80) NOT NULL, "plan" varchar(20) NOT NULL, "billing_cycle" varchar(10) NOT NULL, "status" varchar(12) NOT NULL, "verified" bool NOT NULL, "mrr" integer unsigned NOT NULL CHECK ("mrr" >= 0), "addons" text NOT NULL CHECK ((JSON_VALID("addons") OR "addons" IS NULL)), "modules" text NOT NULL CHECK ((JSON_VALID("modules") OR "modules" IS NULL)), "trial_ends_at" date NULL, "renewal_at" date NULL, "created_at" datetime NOT NULL, "color" varchar(16) NOT NULL);

CREATE TABLE IF NOT EXISTS "core_department" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "name" varchar(140) NOT NULL, "code" varchar(12) NOT NULL, "hod_name" varchar(120) NOT NULL, "faculty_count" integer unsigned NOT NULL CHECK ("faculty_count" >= 0), "student_count" integer unsigned NOT NULL CHECK ("student_count" >= 0), "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "attendance" decimal NOT NULL, "avg_cgpa" decimal NOT NULL, "placement_rate" decimal NOT NULL, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_driver" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "name" varchar(120) NOT NULL, "email" varchar(254) NOT NULL, "phone" varchar(24) NOT NULL, "licence_no" varchar(40) NOT NULL, "licence_expiry" date NULL, "experience" varchar(24) NOT NULL, "route_name" varchar(80) NOT NULL, "status" varchar(12) NOT NULL, "bus_id" bigint NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "user_id" bigint NULL UNIQUE REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_examination" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "name" varchar(120) NOT NULL, "class_name" varchar(32) NOT NULL, "subject" varchar(80) NOT NULL, "date" date NOT NULL, "time" varchar(48) NOT NULL, "room" varchar(60) NOT NULL, "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_examresult" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "student_name" varchar(120) NOT NULL, "roll_no" varchar(32) NOT NULL, "exam" varchar(120) NOT NULL, "percentage" decimal NOT NULL, "grade" varchar(8) NOT NULL, "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_feestructure" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "program" varchar(80) NOT NULL, "semester" varchar(40) NOT NULL, "tuition" decimal NOT NULL, "transport" decimal NOT NULL, "hostel" decimal NOT NULL, "total" decimal NOT NULL, "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_feetransaction" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "amount" decimal NOT NULL, "method" varchar(14) NOT NULL, "status" varchar(10) NOT NULL, "receipt_no" varchar(40) NOT NULL, "purpose" varchar(160) NOT NULL, "gateway_order_id" varchar(80) NOT NULL, "gateway_payment_id" varchar(80) NOT NULL, "gateway_signature_verified" bool NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "recorded_by_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NOT NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_genericrecord" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "collection" varchar(60) NOT NULL, "record_key" varchar(80) NOT NULL, "payload" text NOT NULL CHECK ((JSON_VALID("payload") OR "payload" IS NULL)), "college_id" varchar(40) NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_leaverequest" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "kind" varchar(8) NOT NULL, "staff_name" varchar(120) NOT NULL, "role_label" varchar(120) NOT NULL, "leave_type" varchar(40) NOT NULL, "from_date" date NOT NULL, "to_date" date NOT NULL, "days" smallint unsigned NOT NULL CHECK ("days" >= 0), "reason" text NOT NULL, "status" varchar(12) NOT NULL, "child_name" varchar(120) NOT NULL, "reported_on" date NULL, "applicant_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_mark" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "student_ref" varchar(24) NOT NULL, "student_name" varchar(120) NOT NULL, "class_name" varchar(32) NOT NULL, "assessment" varchar(120) NOT NULL, "max_marks" smallint unsigned NOT NULL CHECK ("max_marks" >= 0), "marks" decimal NOT NULL, "published" bool NOT NULL, "updated_by" varchar(120) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_notification" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "recipient_role" varchar(16) NOT NULL, "title" varchar(180) NOT NULL, "message" text NOT NULL, "category" varchar(14) NOT NULL, "severity" varchar(10) NOT NULL, "channels" text NOT NULL CHECK ((JSON_VALID("channels") OR "channels" IS NULL)), "delivery" text NOT NULL CHECK ((JSON_VALID("delivery") OR "delivery" IS NULL)), "dedupe_key" varchar(160) NULL UNIQUE, "read" bool NOT NULL, "retries" smallint unsigned NOT NULL CHECK ("retries" >= 0), "link" varchar(160) NOT NULL, "meta" text NOT NULL CHECK ((JSON_VALID("meta") OR "meta" IS NULL)), "created_at" datetime NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "recipient_user_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_parentlink" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "relation" varchar(24) NOT NULL, "verified" bool NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "parent_id" bigint NOT NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NOT NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_route" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "name" varchar(140) NOT NULL, "short_name" varchar(40) NOT NULL, "distance_km" decimal NOT NULL, "active" bool NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "path" text NOT NULL CHECK ((JSON_VALID("path") OR "path" IS NULL)), "record_key" varchar(64) NULL UNIQUE, "bus_id" bigint NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_routestop" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "name" varchar(140) NOT NULL, "sequence" smallint unsigned NOT NULL CHECK ("sequence" >= 0), "scheduled_time" time NOT NULL, "window_close" time NOT NULL, "kind" varchar(8) NOT NULL, "lat" decimal NULL, "lng" decimal NULL, "geofence_radius_m" integer unsigned NOT NULL CHECK ("geofence_radius_m" >= 0), "route_id" bigint NOT NULL REFERENCES "core_route" ("id") DEFERRABLE INITIALLY DEFERRED, "map_x" smallint NOT NULL, "map_y" smallint NOT NULL, "stop_key" varchar(24) NOT NULL);

CREATE TABLE IF NOT EXISTS "core_scanrecord" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "student_name" varchar(120) NOT NULL, "mode" varchar(5) NOT NULL, "result" varchar(8) NOT NULL, "code" varchar(24) NOT NULL, "message" varchar(240) NOT NULL, "device_id" varchar(80) NOT NULL, "created_at" datetime NOT NULL, "bus_id" bigint NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "driver_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED, "trip_id" bigint NULL REFERENCES "core_trip" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_student" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "name" varchar(120) NOT NULL, "photo" varchar(200) NOT NULL, "roll_no" varchar(24) NOT NULL, "admission_no" varchar(40) NOT NULL, "class_name" varchar(24) NOT NULL, "department" varchar(80) NOT NULL, "semester" smallint unsigned NOT NULL CHECK ("semester" >= 0), "email" varchar(254) NOT NULL, "phone" varchar(24) NOT NULL, "parent_name" varchar(120) NOT NULL, "parent_phone" varchar(24) NOT NULL, "attendance_percent" decimal NOT NULL, "cgpa" decimal NOT NULL, "backlogs" smallint unsigned NOT NULL CHECK ("backlogs" >= 0), "fee_total" integer unsigned NOT NULL CHECK ("fee_total" >= 0), "fee_paid" integer unsigned NOT NULL CHECK ("fee_paid" >= 0), "risk" varchar(8) NOT NULL, "qr_token" varchar(64) NOT NULL UNIQUE, "active" bool NOT NULL, "bus_id" bigint NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "pickup_stop_id" bigint NULL REFERENCES "core_routestop" ("id") DEFERRABLE INITIALLY DEFERRED, "user_id" bigint NULL UNIQUE REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "address" varchar(240) NOT NULL, "admission_date" date NULL, "blood_group" varchar(8) NOT NULL, "dob" date NULL, "gender" varchar(10) NOT NULL, "year" smallint unsigned NOT NULL CHECK ("year" >= 0), "student_id" varchar(24) NOT NULL);

CREATE TABLE IF NOT EXISTS "core_studenttransportassignment" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "stop_index" smallint unsigned NOT NULL CHECK ("stop_index" >= 0), "active" bool NOT NULL, "assigned_on" date NULL, "bus_id" bigint NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "route_id" bigint NULL REFERENCES "core_route" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NOT NULL UNIQUE REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_subject" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "code" varchar(24) NOT NULL, "name" varchar(120) NOT NULL, "department" varchar(80) NOT NULL, "semester" smallint unsigned NOT NULL CHECK ("semester" >= 0), "credits" smallint unsigned NOT NULL CHECK ("credits" >= 0), "class_name" varchar(32) NOT NULL, "teacher_name" varchar(120) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_teacher" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "employee_id" varchar(24) NOT NULL, "name" varchar(120) NOT NULL, "email" varchar(254) NOT NULL, "phone" varchar(24) NOT NULL, "department" varchar(80) NOT NULL, "designation" varchar(80) NOT NULL, "subjects" text NOT NULL CHECK ((JSON_VALID("subjects") OR "subjects" IS NULL)), "classes" text NOT NULL CHECK ((JSON_VALID("classes") OR "classes" IS NULL)), "workload_hours" smallint unsigned NOT NULL CHECK ("workload_hours" >= 0), "status" varchar(12) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "experience" smallint unsigned NOT NULL CHECK ("experience" >= 0), "photo" varchar(200) NOT NULL, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_timetableentry" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "record_key" varchar(64) NULL UNIQUE, "day" varchar(10) NOT NULL, "time_slot" varchar(40) NOT NULL, "subject" varchar(80) NOT NULL, "class_name" varchar(32) NOT NULL, "room" varchar(40) NOT NULL, "teacher_name" varchar(120) NOT NULL, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_transportattendance" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "status" varchar(12) NOT NULL, "board_time" time NULL, "board_method" varchar(18) NOT NULL, "drop_time" time NULL, "drop_method" varchar(18) NOT NULL, "absence_reason" varchar(240) NOT NULL, "parent_notified" bool NOT NULL, "notification_sent_at" datetime NULL, "override_note" varchar(240) NOT NULL, "board_stop_id" bigint NULL REFERENCES "core_routestop" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "drop_stop_id" bigint NULL REFERENCES "core_routestop" ("id") DEFERRABLE INITIALLY DEFERRED, "override_by_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "stop_id" bigint NOT NULL REFERENCES "core_routestop" ("id") DEFERRABLE INITIALLY DEFERRED, "student_id" bigint NOT NULL REFERENCES "core_student" ("id") DEFERRABLE INITIALLY DEFERRED, "trip_id" bigint NOT NULL REFERENCES "core_trip" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_trip" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "created_at" datetime NOT NULL, "updated_at" datetime NOT NULL, "date" date NOT NULL, "status" varchar(10) NOT NULL, "current_stop_index" smallint unsigned NOT NULL CHECK ("current_stop_index" >= 0), "sim_time" time NULL, "started_at" datetime NULL, "ended_at" datetime NULL, "bus_id" bigint NOT NULL REFERENCES "core_bus" ("id") DEFERRABLE INITIALLY DEFERRED, "college_id" varchar(40) NOT NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "driver_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "route_id" bigint NOT NULL REFERENCES "core_route" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_user" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "password" varchar(128) NOT NULL, "last_login" datetime NULL, "is_superuser" bool NOT NULL, "first_name" varchar(150) NOT NULL, "last_name" varchar(150) NOT NULL, "is_staff" bool NOT NULL, "is_active" bool NOT NULL, "date_joined" datetime NOT NULL, "email" varchar(254) NOT NULL UNIQUE, "name" varchar(120) NOT NULL, "role" varchar(16) NOT NULL, "phone" varchar(24) NOT NULL, "avatar" varchar(200) NOT NULL, "title" varchar(160) NOT NULL, "department" varchar(80) NOT NULL, "assigned_classes" text NOT NULL CHECK ((JSON_VALID("assigned_classes") OR "assigned_classes" IS NULL)), "last_seen_ip" char(39) NULL, "college_id" varchar(40) NULL REFERENCES "core_college" ("id") DEFERRABLE INITIALLY DEFERRED, "record_key" varchar(64) NULL UNIQUE);

CREATE TABLE IF NOT EXISTS "core_user_groups" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "user_id" bigint NOT NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "group_id" integer NOT NULL REFERENCES "auth_group" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "core_user_user_permissions" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "user_id" bigint NOT NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "permission_id" integer NOT NULL REFERENCES "auth_permission" ("id") DEFERRABLE INITIALLY DEFERRED);

CREATE TABLE IF NOT EXISTS "django_admin_log" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "object_id" text NULL, "object_repr" varchar(200) NOT NULL, "action_flag" smallint unsigned NOT NULL CHECK ("action_flag" >= 0), "change_message" text NOT NULL, "content_type_id" integer NULL REFERENCES "django_content_type" ("id") DEFERRABLE INITIALLY DEFERRED, "user_id" bigint NOT NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "action_time" datetime NOT NULL);

CREATE TABLE IF NOT EXISTS "django_content_type" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "app_label" varchar(100) NOT NULL, "model" varchar(100) NOT NULL);

CREATE TABLE IF NOT EXISTS "django_migrations" ("id" integer NOT NULL PRIMARY KEY AUTOINCREMENT, "app" varchar(255) NOT NULL, "name" varchar(255) NOT NULL, "applied" datetime NOT NULL);

CREATE TABLE IF NOT EXISTS "django_session" ("session_key" varchar(40) NOT NULL PRIMARY KEY, "session_data" text NOT NULL, "expire_date" datetime NOT NULL);

CREATE TABLE IF NOT EXISTS "token_blacklist_blacklistedtoken" ("blacklisted_at" datetime NOT NULL, "token_id" bigint NOT NULL UNIQUE REFERENCES "token_blacklist_outstandingtoken" ("id") DEFERRABLE INITIALLY DEFERRED, "id" integer NOT NULL PRIMARY KEY AUTOINCREMENT);

CREATE TABLE IF NOT EXISTS "token_blacklist_outstandingtoken" ("token" text NOT NULL, "created_at" datetime NULL, "expires_at" datetime NOT NULL, "user_id" bigint NULL REFERENCES "core_user" ("id") DEFERRABLE INITIALLY DEFERRED, "jti" varchar(255) NOT NULL UNIQUE, "id" integer NOT NULL PRIMARY KEY AUTOINCREMENT);

CREATE INDEX IF NOT EXISTS "auth_group_permissions_group_id_b120cbf9" ON "auth_group_permissions" ("group_id");

CREATE UNIQUE INDEX IF NOT EXISTS "auth_group_permissions_group_id_permission_id_0cd325b0_uniq" ON "auth_group_permissions" ("group_id", "permission_id");

CREATE INDEX IF NOT EXISTS "auth_group_permissions_permission_id_84c5c92e" ON "auth_group_permissions" ("permission_id");

CREATE INDEX IF NOT EXISTS "auth_permission_content_type_id_2f476e4b" ON "auth_permission" ("content_type_id");

CREATE UNIQUE INDEX IF NOT EXISTS "auth_permission_content_type_id_codename_01ab375a_uniq" ON "auth_permission" ("content_type_id", "codename");

CREATE INDEX IF NOT EXISTS "core_announ_college_d9b855_idx" ON "core_announcement" ("college_id", "audience", "status");

CREATE INDEX IF NOT EXISTS "core_announcement_college_id_ff273a93" ON "core_announcement" ("college_id");

CREATE INDEX IF NOT EXISTS "core_announcement_published_by_id_65e8e92c" ON "core_announcement" ("published_by_id");

CREATE INDEX IF NOT EXISTS "core_assign_college_04794b_idx" ON "core_assignment" ("college_id", "class_name", "due_date");

CREATE INDEX IF NOT EXISTS "core_assignment_college_id_0f3abed1" ON "core_assignment" ("college_id");

CREATE INDEX IF NOT EXISTS "core_assignment_teacher_id_4a7fbc70" ON "core_assignment" ("teacher_id");

CREATE INDEX IF NOT EXISTS "core_attend_college_f28c18_idx" ON "core_attendance" ("college_id", "class_name", "date");

CREATE INDEX IF NOT EXISTS "core_attendance_class_section_id_9db8095f" ON "core_attendance" ("class_section_id");

CREATE INDEX IF NOT EXISTS "core_attendance_college_id_a3bd217e" ON "core_attendance" ("college_id");

CREATE INDEX IF NOT EXISTS "core_auditl_college_db8e6a_idx" ON "core_auditlog" ("college_id", "created_at");

CREATE INDEX IF NOT EXISTS "core_auditlog_actor_id_ab091f3c" ON "core_auditlog" ("actor_id");

CREATE INDEX IF NOT EXISTS "core_auditlog_college_id_5b3dc7a2" ON "core_auditlog" ("college_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_bus_college_id_bus_id_1b7af8f3_uniq" ON "core_bus" ("college_id", "bus_id");

CREATE INDEX IF NOT EXISTS "core_bus_college_id_d7b5a151" ON "core_bus" ("college_id");

CREATE INDEX IF NOT EXISTS "core_bus_driver_id_c6acc470" ON "core_bus" ("driver_id");

CREATE INDEX IF NOT EXISTS "core_classs_college_d5f951_idx" ON "core_classsection" ("college_id", "class_name");

CREATE UNIQUE INDEX IF NOT EXISTS "core_classsection_college_id_class_name_section_b1df76fc_uniq" ON "core_classsection" ("college_id", "class_name", "section");

CREATE INDEX IF NOT EXISTS "core_classsection_college_id_ff1c0e8c" ON "core_classsection" ("college_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_department_college_id_code_c4a7a59a_uniq" ON "core_department" ("college_id", "code");

CREATE INDEX IF NOT EXISTS "core_department_college_id_efc1eb5e" ON "core_department" ("college_id");

CREATE INDEX IF NOT EXISTS "core_driver_bus_id_e3284c55" ON "core_driver" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_driver_college_id_d20d4221" ON "core_driver" ("college_id");

CREATE INDEX IF NOT EXISTS "core_examin_college_52df38_idx" ON "core_examination" ("college_id", "class_name", "date");

CREATE INDEX IF NOT EXISTS "core_examination_college_id_d3cd5e10" ON "core_examination" ("college_id");

CREATE INDEX IF NOT EXISTS "core_examre_college_c13131_idx" ON "core_examresult" ("college_id", "exam");

CREATE INDEX IF NOT EXISTS "core_examresult_college_id_2a419414" ON "core_examresult" ("college_id");

CREATE INDEX IF NOT EXISTS "core_examresult_student_id_010378ea" ON "core_examresult" ("student_id");

CREATE INDEX IF NOT EXISTS "core_feestructure_college_id_dc6421b3" ON "core_feestructure" ("college_id");

CREATE INDEX IF NOT EXISTS "core_feetra_college_acc008_idx" ON "core_feetransaction" ("college_id", "status");

CREATE INDEX IF NOT EXISTS "core_feetransaction_college_id_c7709973" ON "core_feetransaction" ("college_id");

CREATE INDEX IF NOT EXISTS "core_feetransaction_gateway_payment_id_5725a4c4" ON "core_feetransaction" ("gateway_payment_id");

CREATE INDEX IF NOT EXISTS "core_feetransaction_recorded_by_id_8eeaf3d8" ON "core_feetransaction" ("recorded_by_id");

CREATE INDEX IF NOT EXISTS "core_feetransaction_student_id_589b6ddf" ON "core_feetransaction" ("student_id");

CREATE INDEX IF NOT EXISTS "core_generi_college_a8e82c_idx" ON "core_genericrecord" ("college_id", "collection");

CREATE UNIQUE INDEX IF NOT EXISTS "core_genericrecord_collection_record_key_348152f1_uniq" ON "core_genericrecord" ("collection", "record_key");

CREATE INDEX IF NOT EXISTS "core_genericrecord_college_id_abe5a153" ON "core_genericrecord" ("college_id");

CREATE INDEX IF NOT EXISTS "core_leaver_college_e168ac_idx" ON "core_leaverequest" ("college_id", "kind", "status");

CREATE INDEX IF NOT EXISTS "core_leaverequest_applicant_id_a3607363" ON "core_leaverequest" ("applicant_id");

CREATE INDEX IF NOT EXISTS "core_leaverequest_college_id_ed22c9fb" ON "core_leaverequest" ("college_id");

CREATE INDEX IF NOT EXISTS "core_leaverequest_student_id_d20cb5b0" ON "core_leaverequest" ("student_id");

CREATE INDEX IF NOT EXISTS "core_mark_college_2bc3f8_idx" ON "core_mark" ("college_id", "student_ref");

CREATE INDEX IF NOT EXISTS "core_mark_college_fe4d88_idx" ON "core_mark" ("college_id", "class_name");

CREATE INDEX IF NOT EXISTS "core_mark_college_id_97f88fe0" ON "core_mark" ("college_id");

CREATE INDEX IF NOT EXISTS "core_mark_student_id_87870ff0" ON "core_mark" ("student_id");

CREATE INDEX IF NOT EXISTS "core_notifi_college_7a5bc0_idx" ON "core_notification" ("college_id", "recipient_role", "recipient_user_id", "read");

CREATE INDEX IF NOT EXISTS "core_notification_college_id_4cffe204" ON "core_notification" ("college_id");

CREATE INDEX IF NOT EXISTS "core_notification_recipient_user_id_7de89d8f" ON "core_notification" ("recipient_user_id");

CREATE INDEX IF NOT EXISTS "core_notification_student_id_7c0e3921" ON "core_notification" ("student_id");

CREATE INDEX IF NOT EXISTS "core_parentlink_college_id_2aba4fad" ON "core_parentlink" ("college_id");

CREATE INDEX IF NOT EXISTS "core_parentlink_parent_id_1ff3933b" ON "core_parentlink" ("parent_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_parentlink_parent_id_student_id_7351ebfc_uniq" ON "core_parentlink" ("parent_id", "student_id");

CREATE INDEX IF NOT EXISTS "core_parentlink_student_id_31e2fd03" ON "core_parentlink" ("student_id");

CREATE INDEX IF NOT EXISTS "core_route_bus_id_5a6fe9b7" ON "core_route" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_route_college_id_2ea2f4f8" ON "core_route" ("college_id");

CREATE INDEX IF NOT EXISTS "core_routestop_route_id_79b06ebc" ON "core_routestop" ("route_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_routestop_route_id_sequence_d4c37a74_uniq" ON "core_routestop" ("route_id", "sequence");

CREATE INDEX IF NOT EXISTS "core_scanre_college_d93983_idx" ON "core_scanrecord" ("college_id", "trip_id");

CREATE INDEX IF NOT EXISTS "core_scanrecord_bus_id_dc89d06d" ON "core_scanrecord" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_scanrecord_college_id_77e305a0" ON "core_scanrecord" ("college_id");

CREATE INDEX IF NOT EXISTS "core_scanrecord_driver_id_05b7a302" ON "core_scanrecord" ("driver_id");

CREATE INDEX IF NOT EXISTS "core_scanrecord_student_id_13220061" ON "core_scanrecord" ("student_id");

CREATE INDEX IF NOT EXISTS "core_scanrecord_trip_id_ffa16461" ON "core_scanrecord" ("trip_id");

CREATE INDEX IF NOT EXISTS "core_studen_college_002919_idx" ON "core_student" ("college_id", "bus_id");

CREATE INDEX IF NOT EXISTS "core_studen_college_024aad_idx" ON "core_studenttransportassignment" ("college_id", "bus_id");

CREATE INDEX IF NOT EXISTS "core_studen_college_043490_idx" ON "core_student" ("college_id", "class_name");

CREATE INDEX IF NOT EXISTS "core_student_bus_id_936edfe0" ON "core_student" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_student_class_name_555bb076" ON "core_student" ("class_name");

CREATE INDEX IF NOT EXISTS "core_student_college_id_9ba7e263" ON "core_student" ("college_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_student_college_id_student_id_7dae6022_uniq" ON "core_student" ("college_id", "student_id");

CREATE INDEX IF NOT EXISTS "core_student_pickup_stop_id_8edb2aff" ON "core_student" ("pickup_stop_id");

CREATE INDEX IF NOT EXISTS "core_studenttransportassignment_bus_id_e61d9cc0" ON "core_studenttransportassignment" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_studenttransportassignment_college_id_3c6ae79f" ON "core_studenttransportassignment" ("college_id");

CREATE INDEX IF NOT EXISTS "core_studenttransportassignment_route_id_b9dd9ad1" ON "core_studenttransportassignment" ("route_id");

CREATE INDEX IF NOT EXISTS "core_subjec_college_4d3864_idx" ON "core_subject" ("college_id", "class_name");

CREATE INDEX IF NOT EXISTS "core_subject_college_id_379f19a8" ON "core_subject" ("college_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_subject_college_id_code_90edb438_uniq" ON "core_subject" ("college_id", "code");

CREATE INDEX IF NOT EXISTS "core_teacher_college_id_67243547" ON "core_teacher" ("college_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_teacher_college_id_employee_id_55c1ef51_uniq" ON "core_teacher" ("college_id", "employee_id");

CREATE INDEX IF NOT EXISTS "core_timeta_college_5805fc_idx" ON "core_timetableentry" ("college_id", "class_name", "day");

CREATE INDEX IF NOT EXISTS "core_timetableentry_college_id_7f1a89ba" ON "core_timetableentry" ("college_id");

CREATE INDEX IF NOT EXISTS "core_transp_college_5d6d81_idx" ON "core_transportattendance" ("college_id", "trip_id", "status");

CREATE INDEX IF NOT EXISTS "core_transportattendance_board_stop_id_556668b5" ON "core_transportattendance" ("board_stop_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_college_id_9ee28305" ON "core_transportattendance" ("college_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_drop_stop_id_49a4cf4e" ON "core_transportattendance" ("drop_stop_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_override_by_id_d6216973" ON "core_transportattendance" ("override_by_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_stop_id_bcb125d8" ON "core_transportattendance" ("stop_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_student_id_64e6239f" ON "core_transportattendance" ("student_id");

CREATE INDEX IF NOT EXISTS "core_transportattendance_trip_id_907fe893" ON "core_transportattendance" ("trip_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_transportattendance_trip_id_student_id_49a1acc6_uniq" ON "core_transportattendance" ("trip_id", "student_id");

CREATE INDEX IF NOT EXISTS "core_trip_bus_id_4eceeecd" ON "core_trip" ("bus_id");

CREATE INDEX IF NOT EXISTS "core_trip_college_2ebd86_idx" ON "core_trip" ("college_id", "date");

CREATE INDEX IF NOT EXISTS "core_trip_college_c7b6ac_idx" ON "core_trip" ("college_id", "status");

CREATE INDEX IF NOT EXISTS "core_trip_college_id_ce6906a4" ON "core_trip" ("college_id");

CREATE INDEX IF NOT EXISTS "core_trip_driver_id_ecc55dbe" ON "core_trip" ("driver_id");

CREATE INDEX IF NOT EXISTS "core_trip_route_id_629f93a5" ON "core_trip" ("route_id");

CREATE INDEX IF NOT EXISTS "core_user_college_9cdf7d_idx" ON "core_user" ("college_id", "role");

CREATE INDEX IF NOT EXISTS "core_user_college_id_e2074440" ON "core_user" ("college_id");

CREATE INDEX IF NOT EXISTS "core_user_groups_group_id_fe8c697f" ON "core_user_groups" ("group_id");

CREATE INDEX IF NOT EXISTS "core_user_groups_user_id_70b4d9b8" ON "core_user_groups" ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_user_groups_user_id_group_id_c82fcad1_uniq" ON "core_user_groups" ("user_id", "group_id");

CREATE INDEX IF NOT EXISTS "core_user_user_permissions_permission_id_35ccf601" ON "core_user_user_permissions" ("permission_id");

CREATE INDEX IF NOT EXISTS "core_user_user_permissions_user_id_085123d3" ON "core_user_user_permissions" ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "core_user_user_permissions_user_id_permission_id_73ea0daa_uniq" ON "core_user_user_permissions" ("user_id", "permission_id");

CREATE INDEX IF NOT EXISTS "django_admin_log_content_type_id_c4bce8eb" ON "django_admin_log" ("content_type_id");

CREATE INDEX IF NOT EXISTS "django_admin_log_user_id_c564eba6" ON "django_admin_log" ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "django_content_type_app_label_model_76bd3d3b_uniq" ON "django_content_type" ("app_label", "model");

CREATE INDEX IF NOT EXISTS "django_session_expire_date_a5c62663" ON "django_session" ("expire_date");

CREATE INDEX IF NOT EXISTS "token_blacklist_outstandingtoken_user_id_83bc629a" ON "token_blacklist_outstandingtoken" ("user_id");
