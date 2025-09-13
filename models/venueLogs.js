const mongoose = require('mongoose');
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const venueLogSchema = new mongoose.Schema({
    VENUE_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'venuemasters', required: true },
    USER_ID: { type: Number, required: true },
    USER_NAME: { type: String, required: true },
    LOG_TEXT: { type: String, required: true },
    LOG_DATETIME: { type: Date },
    OLD_CHANGE: { type: String, default: null },
    NEW_CHANGE: { type: String, default: null }
}, {
    timestamps: true
});

const VenueSection = mongoose.model('venuelogs', venueLogSchema);
module.exports = VenueSection;

