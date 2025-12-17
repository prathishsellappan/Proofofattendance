const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'attendance.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initDb();
    }
});

function initDb() {
    db.serialize(() => {
        // Users: Organizers and Students
        // Role: 'organizer' | 'student'
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password_hash TEXT,
            role TEXT
        )`);

        // Events
        db.run(`CREATE TABLE IF NOT EXISTS events (
            event_id INTEGER PRIMARY KEY,
            name TEXT,
            date TEXT,
            organizer_id INTEGER,
            is_active INTEGER DEFAULT 1,
            synced INTEGER DEFAULT 0,
            FOREIGN KEY (organizer_id) REFERENCES users (id)
        )`);

        // Registrations
        // wallet_address is needed for blockchain sync
        db.run(`CREATE TABLE IF NOT EXISTS registrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            event_id INTEGER,
            wallet_address TEXT,
            FOREIGN KEY (student_id) REFERENCES users (id),
            FOREIGN KEY (event_id) REFERENCES events (event_id),
            UNIQUE(student_id, event_id)
        )`);

        console.log("Database initialized tables.");
    });
}

module.exports = db;
