const express = require('express');
const pool = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const router = express.Router();

// Freelancer submits a bid
router.post('/', verifyToken, requireRole(['freelancer']), async (req, res) => {
    try {
        const { project_id, bid_amount } = req.body;
        
        // Note: The database trigger `trigger_prevent_late_bids` will automatically block
        // bids on projects that are not 'open'.
        // Also the UNIQUE constraint on (project_id, freelancer_id) prevents double bidding.

        const newBid = await pool.query(
            'INSERT INTO Bids (project_id, freelancer_id, bid_amount) VALUES ($1, $2, $3) RETURNING *',
            [project_id, req.user.user_id, bid_amount]
        );

        res.status(201).json(newBid.rows[0]);
    } catch (err) {
        console.error(err.message);
        // Handle DB errors gracefully
        if (err.code === '23505') {
            return res.status(400).json({ error: 'You have already placed a bid on this project.' });
        }
        res.status(500).json({ error: err.message || 'Server Error' });
    }
});

// Freelancer views their bids
router.get('/my', verifyToken, requireRole(['freelancer']), async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT b.*, p.title as project_title, p.status as project_status
            FROM Bids b
            JOIN Projects p ON b.project_id = p.project_id
            WHERE b.freelancer_id = $1
            ORDER BY b.bid_date DESC
        `, [req.user.user_id]);

        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

module.exports = router;
