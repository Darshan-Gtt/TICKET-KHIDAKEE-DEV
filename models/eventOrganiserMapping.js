const mongoose = require('mongoose');

const eventOrganiserMappingSchema = new mongoose.Schema({
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventMaster', required: false },
    EVENT_NAME: { type: String, required: false },
    ORGANISER_ID: { type: Number, required: false },
    ORGANISER_NAME: { type: String, required: false },
    STATUS: { type: Boolean, required: false }

}, {
    timestamps: true
});

const eventOrganiserMapping = mongoose.model('eventOrganiserMapping', eventOrganiserMappingSchema);
module.exports = eventOrganiserMapping;
