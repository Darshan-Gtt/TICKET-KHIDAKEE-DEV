const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const manageUnchartedVenueSchema = new mongoose.Schema({
    SEAT_TYPE: { type: String, required: true },
    CAPACITY: { type: Number, required: true },
    SEAT_PRICE: { type: String, required: true },
    VENUE_ID: { type: String, required: true },
    SEAT_TYPE_NAME: { type: String, required: true },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate }
}, {
    timestamps: true
});

const eventMaster = mongoose.model('manageunchartedvenues', manageUnchartedVenueSchema);
module.exports = eventMaster;
