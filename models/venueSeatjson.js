const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const venueSeatDataSchema = new mongoose.Schema({
    VENUE_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'venuemasters', required: true },
    LAYOUT_JSON: { type: String, required: true },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
	IS_DRAFT: { type: Boolean, default: true },
}, {
    timestamps: true
});

const VenueSection = mongoose.model('venueseatjsondata', venueSeatDataSchema);
module.exports = VenueSection;
