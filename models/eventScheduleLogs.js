const mongoose = require('mongoose');

const eventScheduleLogsSchema = new mongoose.Schema({
    VENUE_ID: { type: String, required: true }, // Keep as required: true
    EVENT_ID: { type: String, required: true },
    SCHEDULE_EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventschedules', required: true },
    SCHEDULE_DEATILS_EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventscheduledetails', required: true }, // Keep as required: true
    USER_ID: { type: String, required: true },
    USER_NAME: { type: String, required: true },
    LOG_TEXT: { type: String, required: true },
    DRAFT_DATETIME: { type: Date, default: null },
    PUBLISH_DATETIME: { type: Date, default: null },
}, {
    timestamps: true // Good practice for logs
});

const eventScheduleLogs = mongoose.model('eventSchedulelogs', eventScheduleLogsSchema);
module.exports = eventScheduleLogs;