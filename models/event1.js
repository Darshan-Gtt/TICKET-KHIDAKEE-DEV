const mongoose = require('mongoose');

const eventMasterSchema = new mongoose.Schema({
    EVENT_NAME: { type: String ,required: true},
    CATEGORY_ID: { type: String, required: true},
    CATEGORY_NAME: { type: String,required: true},
    SUB_CATEGORY_ID: { type: String,required: true},
    SUB_CATEGORY_NAME: { type: String ,required: true},
    LANGUAGE_IDS: { type: String ,required: false,default: null},
    LANGUAGE_NAMES: { type: String, required: false,default: null},
    GENRE_IDS: { type: String,required: false,default: null},
    GENRE_NAMES: { type: String ,required: false,default: null},
    TAGS: { type: String, default: null },
	TAGS_NAMES: { type: String ,required: true},
    EVENT_SLUG: { type: String },
    DURATION: { type: String },
    RELEASE_DATE: { type: Date, default: null },
    CERTIFICATES: { type: String , default: null},
    HAVE_INTERVAL: { type: Boolean, default: false },
    HAVE_SUBTITLES: { type: Boolean, default: false },
    //DESCRIPTION: { type: String, required: true },
    AWARDS: { type: String, default: null },
    SEQUENCE_NO: { type: Number, default: 0 },
    STATUS: { type: Boolean, default: true },
    EVENT_IMAGE: { type: String , default: null},
    BANNER_IMAGE: { type: String , default: null},
    TRAILER_URL: { type: String , default: null},
    TERMS_CONDITIONS: { type: Array , default: []},
    STAGE: { type: Number , default: 0},
    IS_DRAFT: { type: Boolean, default: true },
	AGE_GROUP:{type:String,required: false,default: null},
    PLAY_WRITER : { type: String , default: null},
	SHORT_CODE :{type:String,default:null},
    ORGANISER_ID: { type: Number, required: false, default: null },
    ORGANISER_NAME: { type: String, required: false, default: null },
	DESCRIPTION: { type: String, required: false,default: null },
    IS_PROMOTED: { type: Boolean, required: false, default: false },
    SOCIAL_FEED:{type: String, required: false, default: null},
    PHOTO_GALLERY:{type: String, required: false, default: null},
    LIKE_COUNT: { type: String, required: false},
IS_EXTRA_INFO: { type: Boolean, required: false, default: false },
    EXTRA_INFO_ID :  { type: Number ,required: false,default: null}
}, {
    timestamps: true
});

const eventMaster = mongoose.model('eventmasters', eventMasterSchema);
module.exports = eventMaster;