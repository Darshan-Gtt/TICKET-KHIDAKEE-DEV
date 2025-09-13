const mongoose = require('mongoose');
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const eventScheduleSchema = new mongoose.Schema({
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventMaster', required: true },
    CLIENT_ID: { type: String, required: true },
    STEP: { type: Number, required: true,default: 0 },
    IS_DRAFT: { type: Boolean, default: true },
    EVENT_NAME: { type: String, required: true },
	IS_PUBLISHED: { type: String, default: "P" },// P- pending // PU published
	DURATION: { type: String, required: true },
	USER_ID: { type: Number, required: false },
	USER_TYPE: {type: String, required: false}
}, {
    timestamps: true
});

const eventSchedule = mongoose.model('eventschedules', eventScheduleSchema);
module.exports = eventSchedule;
