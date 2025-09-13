const mongoose = require('mongoose');
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const venueMasterSchema = new mongoose.Schema({
    VENUE_NAME: { type: String },
    CO_ORDINATIOR_NAME: { type: String, default: null },
    CO_ORDINATOR_EMAIL: { type: String, default: null },
    CO_ORDINATOR_MOBILE: { type: String, default: null },
    MAX_CAPACITY: { type: Number, default: null },
    VENUE_SLUG: { type: String, default: null },
    HOSTING_TYPE: { type: String, default: null },
    DESCRIPTION: { type: String, default: null },
    CITY_ID: { type: Number, default: null },
    LONGITUDE: { type: String, default: null },
    LATITUDE: { type: String, default: null },
    ADDRESS_DETAILS: { type: String, default: null },
    AMENITY_ID: { type: Array, default: [] },
    BANNER_IMAGE: { type: String, default: null },
    STATUS: { type: Boolean, default: true },
    SEQUENCE_NO: { type: Number, default: 0 },
    CITY_NAME: { type: String, default: null },
    AMENITY_NAMES: { type: Array, default: [] },
    RATING: { type: String, default: "0" },
	SHORT_CODE :{type:String,default:null},
    CREATED_MODIFIED_DATETIME: { type: Date },
	SHORT_CODE: { type: String, default: null },
	SCREEN_TYPE: { type: String, default: null },
	STATE_ID:{type:Number, required: false},
    STATE_NAME:{type:String, required: false},
	DISPLAY_NAME: { type: String },
    LOAD_FROM_TUGOZ :{ type: Boolean, default: true },
	TUGOZ_LAYOUT_ID :{ type: String, default: null },
}, {
    timestamps: true
});

const VenueMaster = mongoose.model('VenueMaster', venueMasterSchema);
module.exports = VenueMaster;
