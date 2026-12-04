SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS role_assignments;
DROP TABLE IF EXISTS speech_projects;
DROP TABLE IF EXISTS meetings;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('officer','member') NOT NULL DEFAULT 'member',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE meetings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  meeting_title VARCHAR(180) NOT NULL,
  meeting_date DATE NOT NULL,
  start_time TIME NOT NULL,
  location VARCHAR(150) NOT NULL,
  agenda TEXT NULL,
  created_by INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_meetings_creator
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE role_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  meeting_id INT NOT NULL,
  member_id INT NULL,
  role_name VARCHAR(80) NOT NULL,
  status ENUM('open','pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'open',
  signed_up_at DATETIME NULL,
  assigned_at DATETIME NULL,
  confirmed_by INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_role_meeting
    FOREIGN KEY (meeting_id) REFERENCES meetings(id),
  CONSTRAINT fk_role_member
    FOREIGN KEY (member_id) REFERENCES users(id),
  CONSTRAINT fk_role_confirmer
    FOREIGN KEY (confirmed_by) REFERENCES users(id),
  INDEX idx_role_status (status),
  INDEX idx_role_member_history (member_id, status, assigned_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE speech_projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  project_title VARCHAR(180) NOT NULL,
  project_description TEXT NULL,
  status ENUM('not_started','in_progress','completed') NOT NULL DEFAULT 'not_started',
  completed_at DATETIME NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_project_member
    FOREIGN KEY (member_id) REFERENCES users(id),
  INDEX idx_project_member (member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Sample accounts for local testing:
-- officer@talumpaticlub.test / officer123
-- member1@talumpaticlub.test / member123
-- member2@talumpaticlub.test / member123
-- member3@talumpaticlub.test / member123
-- Passwords are stored as hashes, not plain text.

INSERT INTO users (id, full_name, email, password_hash, role) VALUES
(1, 'Club Officer', 'officer@talumpaticlub.test', '$2y$12$ks2GnYNMaGvZ0mgvW86hhe3ALS50EfnWWymFRWVwwc6B4C6.A1pXS', 'officer'),
(2, 'Alex Rivera', 'member1@talumpaticlub.test', '$2y$12$NQ6Ov9bg8UYKdfng4O3l0OMyIan33TkGXOOh7RRZchfgC3COQYQlW', 'member'),
(3, 'Jamie Santos', 'member2@talumpaticlub.test', '$2y$12$77B5AAnfKKZDMlC5pgVhVOOyZepohMypbfjS2daY0sGUjp3XatY9G', 'member'),
(4, 'Taylor Cruz', 'member3@talumpaticlub.test', '$2y$12$sRVDvBzHoQrz8KuEAyuvBuXuRjRk4Ax22xf3JtKHkAjYqQJDzvCiS', 'member');

INSERT INTO meetings (id, meeting_title, meeting_date, start_time, location, agenda, created_by) VALUES
(1, 'Weekly Speech Practice', DATE_ADD(CURDATE(), INTERVAL 3 DAY), '14:00:00', 'Club Room', 'Practice prepared speeches and give feedback.', 1),
(2, 'Impromptu Speaking Workshop', DATE_ADD(CURDATE(), INTERVAL 7 DAY), '15:30:00', 'Computer Laboratory 2', 'Practice short impromptu speeches.', 1);

-- Additional meeting types for Role Assignments
INSERT INTO meetings
  (id, meeting_title, meeting_date, start_time, location, agenda, created_by)
VALUES
(3, 'Regular Club Meeting',
 DATE_ADD(CURDATE(), INTERVAL 1 DAY),
 '14:00:00', 'Club Room',
 'Discuss club updates and activities.', 1),

(4, 'Speech Practice Session',
 DATE_ADD(CURDATE(), INTERVAL 3 DAY),
 '14:00:00', 'Club Room',
 'Practice prepared speeches.', 1),

(5, 'Table Topics / Impromptu Speaking',
 DATE_ADD(CURDATE(), INTERVAL 5 DAY),
 '15:00:00', 'Club Room',
 'Practice spontaneous speaking.', 1),

(6, 'Speech Evaluation Meeting',
 DATE_ADD(CURDATE(), INTERVAL 7 DAY),
 '14:00:00', 'Club Room',
 'Evaluate and provide feedback on speeches.', 1),

(7, 'Public Speaking Workshop',
 DATE_ADD(CURDATE(), INTERVAL 10 DAY),
 '14:00:00', 'Computer Laboratory 2',
 'Develop public speaking skills.', 1),

(8, 'Officers Planning Meeting',
 DATE_ADD(CURDATE(), INTERVAL 12 DAY),
 '14:00:00', 'Club Room',
 'Plan upcoming club activities.', 1),

(9, 'Contest Preparation Meeting',
 DATE_ADD(CURDATE(), INTERVAL 14 DAY),
 '14:00:00', 'Club Room',
 'Prepare members for speaking contests.', 1);

-- PASS test: role assignment 1 is OPEN, so a member can sign up for it.
-- FAIL test: role assignment 2 is already CONFIRMED, so another sign-up must return HTTP 409.
INSERT INTO role_assignments
  (id, meeting_id, member_id, role_name, status, signed_up_at, assigned_at, confirmed_by)
VALUES
(1, 1, NULL, 'Speaker', 'open', NULL, NULL, NULL),
(2, 1, 2, 'Evaluator', 'confirmed', DATE_SUB(NOW(), INTERVAL 12 DAY), DATE_SUB(NOW(), INTERVAL 11 DAY), 1),
(3, 1, 3, 'Timer', 'completed', DATE_SUB(NOW(), INTERVAL 48 DAY), DATE_SUB(NOW(), INTERVAL 47 DAY), 1),
(4, 2, 4, 'Speaker', 'pending', DATE_SUB(NOW(), INTERVAL 1 HOUR), NULL, NULL);

INSERT INTO speech_projects
  (member_id, project_title, project_description, status, completed_at, notes)
VALUES
(2, 'Ice Breaker Speech', 'Prepare a short speech to introduce yourself.', 'in_progress', NULL, 'Draft is being practiced.'),
(3, 'Informative Speech', 'Prepare a speech that explains a topic.', 'completed', DATE_SUB(NOW(), INTERVAL 10 DAY), 'Completed and presented.'),
(4, 'Persuasive Speech', 'Prepare a speech that convinces the audience.', 'not_started', NULL, 'Choose a topic first.');
