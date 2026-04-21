const express = require('express');
const pool = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const router = express.Router();

// Get all open projects (accessible to anyone)
router.get('/', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.*, u.name as client_name 
            FROM Projects p 
            JOIN Users u ON p.client_id = u.user_id 
            WHERE p.status = 'open'
            ORDER BY p.created_at DESC
        `);
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Get projects posted by the logged-in client
router.get('/my', verifyToken, requireRole(['client']), async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM Projects WHERE client_id = $1 ORDER BY created_at DESC', [req.user.user_id]);
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Create a new project (client only)
router.post('/', verifyToken, requireRole(['client']), async (req, res) => {
    try {
        const { title, description, budget, deadline } = req.body;
        // The DB trigger `trigger_check_client_role` will ensure only clients can do this, but we also enforced it via middleware.
        const newProject = await pool.query(
            'INSERT INTO Projects (client_id, title, description, budget, deadline) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [req.user.user_id, title, description, budget, deadline]
        );
        res.status(201).json(newProject.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

// Get project details including bids
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        const project = await pool.query('SELECT * FROM Projects WHERE project_id = $1', [id]);
        
        if (project.rows.length === 0) return res.status(404).json({ error: 'Project not found' });

        const bids = await pool.query(`
            SELECT b.*, u.name as freelancer_name 
            FROM Bids b 
            JOIN Users u ON b.freelancer_id = u.user_id 
            WHERE b.project_id = $1
            ORDER BY b.bid_amount ASC
        `, [id]);

        res.json({ project: project.rows[0], bids: bids.rows });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Server Error' });
    }
});

module.exports = router;
