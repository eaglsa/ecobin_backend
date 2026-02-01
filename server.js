require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const User = require('./models/User');
const Transaction = require('./models/Transaction');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const DEMO_USER_ID = 'demo_user_001';

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI, {
    // Options deprecated in newer mongoose but harmless, removing to be clean is better but keeping compatible
}).then(async () => {
    console.log('MongoDB Connected');
    try {
        let user = await User.findById(DEMO_USER_ID);
        if (!user) {
            user = new User({ _id: DEMO_USER_ID });
            await user.save();
        }
    } catch (e) {
        console.error("Error seeding user:", e);
    }
}).catch(err => {
    console.error("MongoDB Connection Error:", err);
});

// GET /api/user/status
app.get('/api/user/status', async (req, res) => {
    try {
        // Check connection state
        if (mongoose.connection.readyState !== 1) {
            return res.json({
                _id: DEMO_USER_ID,
                total_plastic_kg: 0,
                eco_points: 0,
                payout_earned: 0,
                offline_mode: true
            });
        }

        const user = await User.findById(DEMO_USER_ID);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        res.json({
            _id: DEMO_USER_ID,
            total_plastic_kg: 0,
            eco_points: 0,
            payout_earned: 0,
            offline_mode: true,
            error: err.message
        });
    }
});

// POST /api/deposit
app.post('/api/deposit', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ error: 'Database not connected (Offline Mode)' });
        }

        const { gross_weight } = req.body;
        if (gross_weight === undefined || gross_weight === null) return res.status(400).json({ error: 'Missing gross_weight' });

        const tare = 0.05;
        const net_weight = Math.max(0, gross_weight - tare);
        const points = Math.floor(net_weight * 10); // 10 points per kg

        // Atomic Update
        const user = await User.findByIdAndUpdate(DEMO_USER_ID, {
            $inc: {
                total_plastic_kg: net_weight,
                eco_points: points
            }
        }, { new: true });

        if (!user) return res.status(404).json({ error: 'User not found' });

        // Log Transaction
        await Transaction.create({
            userId: DEMO_USER_ID,
            type: 'deposit',
            weight: net_weight,
            points: points
        });

        res.json({
            message: 'Deposit successful',
            added_points: points,
            total_points: user.eco_points,
            total_weight: user.total_plastic_kg
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/redeem
app.post('/api/redeem', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({ error: 'Database not connected (Offline Mode)' });
        }

        const { points_to_redeem } = req.body;
        if (!points_to_redeem || points_to_redeem <= 0) return res.status(400).json({ error: 'Invalid points' });

        // Atomic Check and Update
        const user = await User.findOneAndUpdate(
            { _id: DEMO_USER_ID, eco_points: { $gte: points_to_redeem } },
            { $inc: { eco_points: -points_to_redeem } },
            { new: true }
        );

        if (!user) {
            // Check if user exists but just not enough points
            const checkUser = await User.findById(DEMO_USER_ID);
            if (!checkUser) return res.status(404).json({ error: 'User not found' });
            return res.status(400).json({ error: 'Insufficient funds' });
        }

        // Log Transaction
        await Transaction.create({
            userId: DEMO_USER_ID,
            type: 'redemption',
            weight: 0,
            points: -points_to_redeem
        });

        res.json({
            message: 'Redemption successful',
            redeemed_points: points_to_redeem,
            total_points: user.eco_points
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
