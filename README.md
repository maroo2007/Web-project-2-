# GEM: The Pharaoh's Quest (course project demo)
## Install (XAMPP / any PHP 8 + MySQL)
1. Copy this folder to your web root (e.g. `htdocs/gem-quest`).
2. Import `database/schema.sql` (phpMyAdmin or `mysql < database/schema.sql`).
3. Edit DB settings in `backend/config.php`.
4. Create an admin: `php create_admin.php admin YourPassword`.
5. Open `http://localhost/gem-quest/public/index.html`. Admin: `/admin/index.php` (log in as admin in the game first).
## Notes
- QR codes encode `public/index.html?artifact_id=GEM001` ... `GEM005`. Print them from the admin page.
- Camera scanning needs HTTPS (or localhost).
- Scoring, hints, answers and mission unlocking are all validated in `backend/api.php`; the browser never sees correct answers.
- All artifact text is DEMO content. Replace with verified GEM catalogue facts and cite sources.
