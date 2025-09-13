const mongoose = require('mongoose');

const eventOrganiserActivityLogsSchema = new mongoose.Schema({
    EVENT_ID: { type: String, required: true },
    EVENT_NAME: { type: String, required: true },
    VENUE_ID: { type: String, required: false },
    VENUE_NAME: { type: String, required: false },
    SHOW_DATE: { type: String, required: false },
    SHOW_TIME: { type: String, required: false },
    ORGANISER_ID: { type: Number, required: false },
    ORGANISER_NAME: { type: String, required: false },
    CREATED_DATE: { type: String, required: true },
    LOG_TEXT: { type: String, required: true },
    SCHEDULE_EVENT_ID: { type: String, required: false, default: null },
}, {
    timestamps: true // Good practice for logs
});

const eventOrganiserActivityLogs = mongoose.model('eventOrganiserActivityLogs', eventOrganiserActivityLogsSchema);
module.exports = eventOrganiserActivityLogs;