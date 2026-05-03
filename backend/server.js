const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const nodemailer = require('nodemailer');

// Setup Ethereal Mail
let transporter;
nodemailer.createTestAccount().then(account => {
    transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
            user: account.user,
            pass: account.pass
        }
    });
    console.log(`[Ethereal] SMTP Testing Ready. User: ${account.user}`);
}).catch(err => console.error('Failed to create Ethereal account', err));

async function sendMatchEmail(toEmail, matchData) {
    if (!transporter) return;
    const htmlBody = `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #3b82f6;">Smart-Match: Potential Match Found! 🎉</h2>
            <p>Great news! Our database has automatically matched a system report with yours.</p>
            <div style="background: #f1f5f9; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p><strong>Lost Item:</strong> ${matchData.lost_item_title}</p>
                <p><strong>Found Item:</strong> ${matchData.found_item_title}</p>
                <p><strong>Match Score:</strong> ${matchData.match_score}%</p>
                <hr style="border: 1px solid #cbd5e1; margin: 15px 0;">
                <p>Please log in to your Smart-Match Dashboard to securely view the contact information and verify your item.</p>
            </div>
            <p style="font-size: 12px; color: #94a3b8;">This is an automated notification from the Campus Recovery System.</p>
        </div>
    `;

    try {
        const info = await transporter.sendMail({
            from: '"Smart-Match System" <noreply@smartmatch.campus>',
            to: toEmail,
            subject: 'Potential Match Found For Your Item!',
            html: htmlBody
        });
        console.log(`[EMAIL DISPATCHED TO ${toEmail}] -> ${nodemailer.getTestMessageUrl(info)}`);
    } catch(err) {
        console.error('Email send failed:', err);
    }
}
// Setup upload directory
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend'))); // Serve static files
app.use('/uploads', express.static(uploadDir)); // Serve upload images

// MySQL Database Connection Pool
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root', // Change this to your MySQL username
    password: 'Srijan0603', // User's Root Password
    database: 'CampusLostFound',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ==========================================
// ROUTES
// ==========================================

// 1. Get all categories for the dropdown menu
app.get('/api/categories', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT cat_id, cat_name FROM Categories');
        res.json(rows);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'Database error while fetching categories' });
    }
});

// 1.5 Get all locations for dropdown
app.get('/api/locations', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT loc_id, building_name FROM Locations');
        res.json(rows);
    } catch (error) {
        console.error('Error fetching locations:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// 2. Fetch all reported Items (Lost/Found/Resolved) with Category Details
app.get('/api/items', async (req, res) => {
    try {
        const query = `
            SELECT i.item_id, i.title, i.status, i.date_reported, l.building_name as location, c.cat_name, u.name as reported_by_name, u.phone as reported_by_phone, i.image_url,
            b.reward_desc
            FROM Items i
            JOIN Categories c ON i.cat_id = c.cat_id
            JOIN Locations l ON i.loc_id = l.loc_id
            JOIN Users u ON i.reported_by = u.user_id
            LEFT JOIN Bounties b ON i.item_id = b.item_id AND b.status = 'Active'
            WHERE i.is_active = TRUE
            ORDER BY i.date_reported DESC
        `;
        const [rows] = await pool.query(query);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching items:', error);
        res.status(500).json({ error: 'Database error while fetching items' });
    }
});

// 3. Receive new Lost or Found Item Report
app.post('/api/items', upload.single('image'), async (req, res) => {
    const { title, cat_id, status, description, reporter_name, reporter_email, reporter_roll, reporter_phone, date_reported, loc_id, bounty } = req.body;
    
    // Simple validation
    if (!title || !cat_id || !status || !reporter_name || !reporter_email || !reporter_roll || !reporter_phone || !date_reported || !loc_id) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        let reported_by;
        const [existingUser] = await pool.query('SELECT user_id FROM Users WHERE email = ? OR roll_no = ?', [reporter_email, reporter_roll]);
        if (existingUser.length > 0) {
            reported_by = existingUser[0].user_id;
        } else {
            const [newUser] = await pool.query('INSERT INTO Users (name, email, roll_no, phone) VALUES (?, ?, ?, ?)', [reporter_name, reporter_email, reporter_roll, reporter_phone]);
            reported_by = newUser.insertId;
        }

        const imageUrl = req.file ? '/uploads/' + req.file.filename : null;

        const query = `
            INSERT INTO Items (title, cat_id, status, description, reported_by, date_reported, loc_id, image_url) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const [result] = await pool.query(query, [title, cat_id, status, description, reported_by, date_reported, loc_id, imageUrl]);
        
        const newItemId = result.insertId;

        // Insert bounty if requested for a lost item
        if (status === 'Lost' && bounty && bounty.trim() !== '') {
            await pool.query('INSERT INTO Bounties (item_id, reward_desc) VALUES (?, ?)', [newItemId, bounty]);
        }

        // Auto-match logic is now handled globally by MySQL TRIGGER
        // Now we query if a match was made involving this newItemId
        const matchQuery = `
            SELECT 
                pm.match_score, 
                i_lost.title AS lost_item_title, 
                i_found.title AS found_item_title,
                u_lost.email AS lost_email,
                u_found.email AS found_email
            FROM Potential_Matches pm
            JOIN Items i_lost ON pm.lost_item_id = i_lost.item_id
            JOIN Users u_lost ON i_lost.reported_by = u_lost.user_id
            JOIN Items i_found ON pm.found_item_id = i_found.item_id
            JOIN Users u_found ON i_found.reported_by = u_found.user_id
            WHERE pm.lost_item_id = ? OR pm.found_item_id = ?
        `;
        const [recentMatches] = await pool.query(matchQuery, [newItemId, newItemId]);

        if (recentMatches.length > 0) {
            // Send email to both parties for the HIGHEST score match (first one)
            const bestMatch = recentMatches[0];
            await sendMatchEmail(bestMatch.lost_email, bestMatch);
            await sendMatchEmail(bestMatch.found_email, bestMatch);
            console.log(`Matches processed and emails dispatched for item ${newItemId}`);
        } else {
            console.log(`No immediate matches found for new item ${newItemId}`);
        }

        res.status(201).json({ 
            message: 'Item reported successfully!', 
            itemId: newItemId 
        });
    } catch (error) {
        console.error('Error inserting item:', error);
        res.status(500).json({ error: 'Database error while saving item' });
    }
});

// 4. Fetch Potential Matches
app.get('/api/matches', async (req, res) => {
    try {
        const query = `
            SELECT 
                pm.match_id, 
                il.title AS lost_item_title, 
                iff.title AS found_item_title, 
                pm.status,
                pm.match_score
            FROM Potential_Matches pm
            JOIN Items il ON pm.lost_item_id = il.item_id
            JOIN Items iff ON pm.found_item_id = iff.item_id
            ORDER BY pm.match_date DESC
        `;
        const [rows] = await pool.query(query);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching matches:', error);
        res.status(500).json({ error: 'Database error while fetching potential matches' });
    }
});

// 5. Fetch Karma Leaderboard
app.get('/api/leaderboard', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT name, karma_points FROM Users ORDER BY karma_points DESC LIMIT 5');
        res.json(rows);
    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// 6. Resolve Match & Grant Karma
app.post('/api/matches/:id/resolve', async (req, res) => {
    const matchId = req.params.id;
    try {
        const [m] = await pool.query('SELECT * FROM Potential_Matches WHERE match_id = ?', [matchId]);
        if(m.length === 0) return res.status(404).send('Match not found');
        
        // Update Items to Resolved
        await pool.query('UPDATE Items SET status = "Resolved" WHERE item_id IN (?, ?)', [m[0].lost_item_id, m[0].found_item_id]);
        
        // Grant karma to finder
        const [foundItem] = await pool.query('SELECT reported_by FROM Items WHERE item_id = ?', [m[0].found_item_id]);
        await pool.query('UPDATE Users SET karma_points = karma_points + 50 WHERE user_id = ?', [foundItem[0].reported_by]);
        
        // Log Custody
        await pool.query('INSERT INTO Custody_Log (item_id, handled_by, building_loc, notes) VALUES (?, ?, ?, ?)', [m[0].lost_item_id, foundItem[0].reported_by, 'Front Desk', 'Item securely resolved and handed back to owner']);

        res.json({ success: true, message: 'Match resolved, karma awarded!' });
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log('Ensure MySQL is running and the database schema has been imported.');
});
