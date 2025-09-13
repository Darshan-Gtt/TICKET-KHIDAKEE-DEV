const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const eventMetaInformationSchema = new mongoose.Schema({
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventMaster', required: false },
    META_NAME: { type: String, required: false },
    META_KEYWORDS: { type: String, required: false },
    META_DESCRIPTION: { type: String, required: false },
    OG_TAG_TITLE: { type: String, required: false },
    OG_TAG_DESCRIPTION: { type: String, required: false },
    OG_TAG_IMAGE: { type: String, required: false },
    CANONICAL_URL: { type: String, required: false },
    ROBOTS_META_TAG: { type: String, required: false },
    TWITTER_CARD_TYPE: { type: String, required: false },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate }  
}, {
    timestamps: true
});

const eventMetaInformation = mongoose.model('eventMetaInformation', eventMetaInformationSchema);
module.exports = eventMetaInformation;
