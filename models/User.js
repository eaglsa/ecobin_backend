const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    _id: String, // 'demo_user_001'
    total_plastic_kg: { type: Number, default: 0 },
    eco_points: { type: Number, default: 0 },
    payout_earned: { type: Number, default: 0 }
});

module.exports = mongoose.model('User', UserSchema);
