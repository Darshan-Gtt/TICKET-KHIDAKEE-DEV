const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const venueLayoutDetailsSchema = new mongoose.Schema({
    VENUE_MASTER_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'VenueMaster', required: true },
    HOSTING_TYPE: { type: String, required: true },
    LAYOUT_JSON: { type: String, required: true },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
	IS_DRAFT: { type: Boolean, default: true },

}, {
    timestamps: true
});

const VenueSection = mongoose.model('VenueLayoutDetails', venueLayoutDetailsSchema);
module.exports = VenueSection;
