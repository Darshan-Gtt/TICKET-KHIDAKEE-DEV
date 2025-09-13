const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const scheduledEventSubscriptionPlan = new mongoose.Schema({
    EVENT_SCHEDULE_DETAILS_ID: { type: mongoose.Schema.Types.ObjectId, required: true },//eventScheduleDetails id 
    SUBSCRIPTION_PLAN_ID: { type: Number, required: true },
    CREATED_MODIFIED_DATETIME: { type: String, default: systemDate },
    NO_OF_RESERVED_SEATS: { type: Number, required: false },
    EARLY_ACCESS: { type: Number, required: false },
    SUBSCRIPTION_PLAN_NAME: { type: String, required: false },
    USED_QUOTA: { type: Number, required: true, default: 0 },

}, {
    timestamps: true
});

module.exports = mongoose.model('scheduledeventSubscriptionplans', scheduledEventSubscriptionPlan);