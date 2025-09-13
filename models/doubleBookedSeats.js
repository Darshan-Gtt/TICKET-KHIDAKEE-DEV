const mongoose = require('mongoose');

const doubleBookedSchema = new mongoose.Schema({
    TEMP_UNIQUE_ID: String,
    EVENT_TICKET_BOOKING_ID: mongoose.Schema.Types.ObjectId,
    SEATS_REQUESTED: [String],
    SEATS_IN_TEMP: [String],
    TIMESTAMP: { type: Date, default: Date.now }
});

module.exports = mongoose.model("doubleBookedSeats", doubleBookedSchema);