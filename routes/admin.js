const express = require('express');
const pool = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const router = express.Router();

// Middleware to ensure all routes in this file are for admin only
router.use(verifyToken, requireRole(['admin']));

// Get all users
router.get('/users', async (req, res) => {
    try {
        const result = await pool.query('SELECT user_id, name, email, role, status, created_at FROM Users ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

// Get Audit Log
router.get('/audit', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM Audit_Log ORDER BY timestamp DESC LIMIT 50');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

// View: Active Contracts
router.get('/active-contracts', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM view_active_contracts');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

// View: Freelancer Earnings
router.get('/freelancer-earnings', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM view_freelancer_earnings');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

// View: Freelancer Ratings
router.get('/freelancer-ratings', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM view_freelancer_ratings');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

// View: Projects with no bids
router.get('/projects-no-bids', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM view_projects_no_bids');
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

module.exports = router;
