const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./database');
const { createEventOnChain, registerStudentsOnChain } = require('./sync');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

app.use(cors());
app.use(express.json());

// Middleware to verify token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// --- Auth Routes ---

app.post('/auth/register', (req, res) => {
    const { email, password, role } = req.body;
    if (!email || !password || !role) return res.status(400).json({ error: "Missing fields" });

    const hash = bcrypt.hashSync(password, 10);

    db.run("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)",
        [email, hash, role],
        function (err) {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ id: this.lastID, email, role });
        }
    );
});

app.post('/auth/login', (req, res) => {
    const { email, password } = req.body;

    db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!user) return res.status(401).json({ error: "User not found" });

        if (bcrypt.compareSync(password, user.password_hash)) {
            const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
            res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
        } else {
            res.status(401).json({ error: "Invalid password" });
        }
    });
});

// --- Event Routes ---

// Create Event (Organizer)
app.post('/events', authenticateToken, (req, res) => {
    if (req.user.role !== 'organizer') return res.status(403).json({ error: "Organizer only" });

    const { eventId, name, date, organizerWallet } = req.body; // Using ID provided by client or generate one?
    // Contract uses uint256 eventId. Ideally backend generates it or uses timestamp/random.
    // Client sends 'eventId' just for simulation, or we use the DB ID. 
    // Let's use the DB ID as eventId for contract simplicity, but we need to insert first.
    // Actually, prompt says "createEvent(eventId, organizerWallet)".
    // Let's trust client sent ID or generate random one.

    const id = eventId || Math.floor(Date.now() / 1000);

    db.run("INSERT INTO events (event_id, name, date, organizer_id) VALUES (?, ?, ?, ?)",
        [id, name, date, req.user.id],
        async function (err) {
            if (err) return res.status(400).json({ error: err.message });

            // Sync to blockchain immediately? 
            // "Stores eventId -> organizer wallet"
            // The prompt says "Before event day: sync registered wallets".
            // But 'createEvent' is likely needed first.
            try {
                // We need the organizer's wallet. The backend user is just email/pass.
                // We should expect organizerWallet in the body.
                await createEventOnChain(id, organizerWallet, name);
                res.json({ eventId: id, name, status: "created_and_synced" });
            } catch (syncErr) {
                console.error("Sync failed", syncErr);
                // Event created in DB but not on chain? Risk.
                // For now, return warning.
                res.json({ eventId: id, name, status: "created_db_only", error: syncErr.message });
            }
        }
    );
});

// Get Events
app.get('/events', (req, res) => {
    db.all("SELECT * FROM events", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Student Register for Event
app.post('/events/:id/register', authenticateToken, (req, res) => {
    if (req.user.role !== 'student') return res.status(403).json({ error: "Student only" });

    const { walletAddress } = req.body;
    const eventId = req.params.id;

    if (!walletAddress) return res.status(400).json({ error: "Wallet address required" });

    db.run("INSERT INTO registrations (student_id, event_id, wallet_address) VALUES (?, ?, ?)",
        [req.user.id, eventId, walletAddress],
        function (err) {
            if (err) {
                if (err.message.includes("UNIQUE constraint")) return res.status(400).json({ error: "Already registered" });
                return res.status(500).json({ error: err.message });
            }
            res.json({ status: "registered", registrationId: this.lastID });
        }
    );
});

// Finalize / Sync Registrations (Organizer)
// This calls registerStudents on contract
app.post('/events/:id/sync', authenticateToken, (req, res) => {
    if (req.user.role !== 'organizer') return res.status(403).json({ error: "Organizer only" });

    const eventId = req.params.id;

    // Check ownership
    db.get("SELECT organizer_id FROM events WHERE event_id = ?", [eventId], (err, row) => {
        if (err || !row) return res.status(404).json({ error: "Event not found" });
        if (row.organizer_id !== req.user.id) return res.status(403).json({ error: "Not your event" });

        // Get all registered wallets
        db.all("SELECT wallet_address FROM registrations WHERE event_id = ?", [eventId], async (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });

            const wallets = rows.map(r => r.wallet_address);
            if (wallets.length === 0) return res.json({ status: "no_registrations_to_sync" });

            try {
                await registerStudentsOnChain(eventId, wallets);
                db.run("UPDATE events SET synced = 1 WHERE event_id = ?", [eventId]);
                res.json({ status: "synced", count: wallets.length });
            } catch (syncErr) {
                res.status(500).json({ error: syncErr.message });
            }
        });
    });
});

// Get My Registrations (Student)
app.get('/registrations/me', authenticateToken, (req, res) => {
    if (req.user.role !== 'student') return res.status(403).json({ error: "Student only" });

    db.all(`
        SELECT r.*, e.name as event_name, e.date 
        FROM registrations r 
        JOIN events e ON r.event_id = e.event_id 
        WHERE r.student_id = ?`,
        [req.user.id],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows);
        }
    );
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
