-- GEM: The Pharaoh's Quest. All content below is DEMO content; verify facts with the museum catalogue before launch.
CREATE DATABASE IF NOT EXISTS gem_quest CHARACTER SET utf8mb4;
USE gem_quest;
CREATE TABLE users(id INT AUTO_INCREMENT PRIMARY KEY,username VARCHAR(30) NOT NULL UNIQUE,pass_hash VARCHAR(255),avatar VARCHAR(10) DEFAULT 'A',difficulty ENUM('explorer','adventurer','pharaoh') DEFAULT 'explorer',role ENUM('player','admin') DEFAULT 'player',is_guest TINYINT DEFAULT 0,created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE artifacts(id INT AUTO_INCREMENT PRIMARY KEY,code VARCHAR(12) NOT NULL UNIQUE,name VARCHAR(120),background TEXT,source_url VARCHAR(255),image VARCHAR(255));
CREATE TABLE qr_codes(id INT AUTO_INCREMENT PRIMARY KEY,artifact_id INT NOT NULL,qr_url VARCHAR(255),FOREIGN KEY(artifact_id) REFERENCES artifacts(id));
CREATE TABLE missions(id INT AUTO_INCREMENT PRIMARY KEY,seq INT NOT NULL,title VARCHAR(80),story TEXT,clue_next TEXT,symbol VARCHAR(20) NULL);
CREATE TABLE mission_dependencies(mission_id INT,requires_mission_id INT,PRIMARY KEY(mission_id,requires_mission_id),FOREIGN KEY(mission_id) REFERENCES missions(id),FOREIGN KEY(requires_mission_id) REFERENCES missions(id));
CREATE TABLE challenges(id INT AUTO_INCREMENT PRIMARY KEY,artifact_id INT NOT NULL,mission_id INT NOT NULL,title VARCHAR(100),type ENUM('choice','text','order') NOT NULL,prompt TEXT,difficulty ENUM('easy','medium','hard') DEFAULT 'easy',hint VARCHAR(255),FOREIGN KEY(artifact_id) REFERENCES artifacts(id),FOREIGN KEY(mission_id) REFERENCES missions(id));
CREATE TABLE challenge_answers(id INT AUTO_INCREMENT PRIMARY KEY,challenge_id INT NOT NULL,answer_text VARCHAR(160),is_correct TINYINT DEFAULT 0,position INT NULL,FOREIGN KEY(challenge_id) REFERENCES challenges(id));
CREATE TABLE player_progress(id INT AUTO_INCREMENT PRIMARY KEY,user_id INT,challenge_id INT,attempts INT DEFAULT 0,hints_used INT DEFAULT 0,completed TINYINT DEFAULT 0,points_awarded INT DEFAULT 0,completed_at DATETIME NULL,UNIQUE(user_id,challenge_id),FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(challenge_id) REFERENCES challenges(id));
CREATE TABLE scores(id INT AUTO_INCREMENT PRIMARY KEY,user_id INT,points INT,reason VARCHAR(60),created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(user_id) REFERENCES users(id));
CREATE TABLE achievements(id INT AUTO_INCREMENT PRIMARY KEY,code VARCHAR(20) UNIQUE,title VARCHAR(60),description VARCHAR(160));
CREATE TABLE collected_symbols(id INT AUTO_INCREMENT PRIMARY KEY,user_id INT,symbol VARCHAR(20),mission_id INT,UNIQUE(user_id,symbol),FOREIGN KEY(user_id) REFERENCES users(id));
CREATE TABLE player_achievements(user_id INT,achievement_id INT,earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,achievement_id));
INSERT INTO artifacts(code,name,background,source_url) VALUES
('GEM001','Statue of Ramesses II (DEMO placement)','Ramesses II was a king of the 19th Dynasty. DEMO text: replace with GEM catalogue entry.','https://grandegyptianmuseum.org'),
('GEM002','Tutankhamun collection (DEMO placement)','Howard Carter''s team found the tomb of Tutankhamun in 1922. DEMO text: replace with GEM catalogue entry.','https://grandegyptianmuseum.org'),
('GEM003','Hieroglyphic stela (DEMO placement)','Egyptian hieroglyphs combine picture signs and sound signs. DEMO text.','https://grandegyptianmuseum.org'),
('GEM004','Royal statue gallery (DEMO placement)','Egyptian history is grouped into kingdoms and periods. DEMO text.','https://grandegyptianmuseum.org'),
('GEM005','Grand Staircase (DEMO placement)','The final mission connects clues from your journey. DEMO text.','https://grandegyptianmuseum.org');
INSERT INTO qr_codes(artifact_id,qr_url) SELECT id,CONCAT('/public/index.html?artifact_id=',code) FROM artifacts;
INSERT INTO missions(seq,title,story,clue_next,symbol) VALUES
(1,'The first secret','Discover which dynasty a famous ruler belonged to.','Remember the number. Seek the young king whose tomb was found intact in the Valley of the Kings.','ankh'),
(2,'The hidden symbol','Name the king whose tomb was found in 1922.','Look for a stone covered in tiny pictures that speak.',NULL),
(3,'The lost message','Decode the meaning of a famous hieroglyph.','Find the halls where time is arranged in kingdoms.','eye'),
(4,'The pharaoh''s puzzle','Put the great ages of Egypt in order.','Return to the first secret. Its number opens the last door.',NULL),
(5,'The final discovery','Combine the first clue with the final lock.','The Pharaoh''s Secret Chamber is ready.','scarab');
INSERT INTO mission_dependencies VALUES(2,1),(3,2),(4,3),(5,4);
INSERT INTO challenges(artifact_id,mission_id,title,type,prompt,difficulty,hint) VALUES
(1,1,'Dynasty of the ruler','choice','Ramesses II ruled in which dynasty?','easy','He is a Ramesside king, a famous name of the New Kingdom.'),
(2,2,'The young king','text','Whose tomb did Howard Carter find in 1922? Type one name.','medium','He became king as a boy and has a famous golden mask.'),
(3,3,'Decode the sign','text','The ankh hieroglyph stands for a single idea. What is it? Type one word.','medium','Every living thing has it.'),
(4,4,'Ages of Egypt','order','Tap the ages from earliest to latest.','hard','The pyramids of Giza belong to the earliest age here.'),
(5,5,'The final lock','text','Mission 1 asked for a dynasty. Type that number to open the chamber.','hard','Look back at the answer to the first secret.');
INSERT INTO challenge_answers(challenge_id,answer_text,is_correct,position) VALUES
(1,'18th Dynasty',0,NULL),(1,'19th Dynasty',1,NULL),(1,'20th Dynasty',0,NULL),(1,'26th Dynasty',0,NULL),
(2,'tutankhamun',1,NULL),(2,'tutankhamen',1,NULL),(2,'tut',1,NULL),
(3,'life',1,NULL),
(4,'Old Kingdom',1,1),(4,'Middle Kingdom',1,2),(4,'New Kingdom',1,3),(4,'Late Period',1,4),
(5,'19',1,NULL),(5,'nineteen',1,NULL);
INSERT INTO achievements(code,title,description) VALUES('first','First secret','Complete your first mission.'),('qr','Hidden discoverer','Solve a mission by scanning a real QR code.'),('pharaoh','Pharaoh badge','Unlock the Pharaoh''s Secret Chamber.');
