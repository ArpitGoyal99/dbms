const express = require('express');
const pool = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const router = express.Router();

// Client assigns a contract (accepts a bid)
router.post('/', verifyToken, requireRole(['client']), async (req, res) => {
    try {
        const { project_id, freelancer_id, end_date } = req.body;
        
        // Note: The trigger `trigger_update_project_status` will auto-update project status 
        // to 'assigned' and reject all other bids.
        
        const newContract = await pool.query(
            'INSERT INTO Contracts (project_id, freelancer_id, start_date, end_date) VALUES ($1, $2, CURRENT_DATE, $3) RETURNING *',
            [project_id, freelancer_id, end_date]
        );

        res.status(201).json(newContract.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: err.message || 'Server Error' });
    }
});

// View my contracts
router.get('/my', verifyToken, async (req, res) => {
    try {
        let queryStr = '';
        if (req.user.role === 'client') {
            queryStr = `
                SELECT c.*, p.title as project_title, u.name as freelancer_name 
                FROM Contracts c
                JOIN Projects p ON c.project_id = p.project_id
                JOIN Users u ON c.freelancer_id = u.user_id
                WHERE p.client_id = $1
                ORDER BY c.created_at DESC
            `;
        } else if (req.user.role === 'freelancer') {
            queryStr = `
                SELECT c.*, p.title as project_title, u.name as client_name 
                FROM Contracts c
                JOIN Projects p ON c.project_id = p.project_id
                JOIN Users u ON p.client_id = u.user_id
                WHERE c.freelancer_id = $1
                ORDER BY c.created_at DESC
            `;
        } else {
            return res.status(403).json({ error: 'Admins view contracts from admin dashboard' });
        }

        const result = await pool.query(queryStr, [req.user.user_id]);
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Pay for a contract
router.post('/:id/pay', verifyToken, requireRole(['client']), async (req, res) => {
    try {
        const { amount } = req.body;
        const { id } = req.params;

        // DB Trigger `trigger_log_payment` will auto-log this into Audit_Log
        const newPayment = await pool.query(
            'INSERT INTO Payments (contract_id, amount) VALUES ($1, $2) RETURNING *',
            [id, amount]
        );

        // Update contract status to completed (optional logic)
        await pool.query("UPDATE Contracts SET status = 'completed' WHERE contract_id = $1", [id]);
        // Update project status to completed
        await pool.query(`
            UPDATE Projects 
            SET status = 'completed' 
            WHERE project_id = (SELECT project_id FROM Contracts WHERE contract_id = $1)
        `, [id]);

        res.status(201).json(newPayment.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Leave a review
router.post('/:id/review', verifyToken, requireRole(['client']), async (req, res) => {
    try {
        const { rating, comment } = req.body;
        const { id } = req.params;

        const newReview = await pool.query(
            'INSERT INTO Reviews (contract_id, rating, comment) VALUES ($1, $2, $3) RETURNING *',
            [id, rating, comment]
        );

        res.status(201).json(newReview.rows[0]);
    } catch (err) {
        console.error(err.message);
        if (err.code === '23505') {
            return res.status(400).json({ error: 'Review already exists for this contract.' });
        }
        res.status(500).json({ error: 'Server Error' });
    }
});

module.exports = router;
