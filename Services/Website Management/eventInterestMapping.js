const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const eventService = require("../../models/event");
const EventScheduleDetails = require("../../models/eventScheduleDetails");

const applicationkey = process.env.APPLICATION_KEY;

var eventInterestMapping = "event_interest_mapping";
var viewEventInterestMapping = "view_" + eventInterestMapping;

function reqData(req) {

    var data = {
        EVENT_ID: req.body.EVENT_ID,
        MEMBER_ID: req.body.MEMBER_ID,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}

exports.validate = function () {
    return [
        body('EVENT_ID').optional(),
        body('MEMBER_ID').isInt(),
        body('ID').optional(),
    ]
}

exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewEventInterestMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get viewEventInterestMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select EVENT_ID,ID,MEMBER_ID,STATUS from ' + viewEventInterestMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get viewEventInterestMapping information."
                            });
                        }
                        else {
                            res.status(200).json({
                                "code": 200,
                                "message": "success11",
                                "count": results1[0].cnt,
                                "data": results
                            });
                        }
                    });
                }
            });
        }
        else {
            res.status(400).json({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
}

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + eventInterestMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save eventInterestMapping information..."
                    });
                }
                else {
                    addMemberLogs(data.MEMBER_ID, "event interest", "Added Event Interest", "Success", null, data.EVENT_ID);
                    res.status(200).json({
                        "code": 200,
                        "message": "eventInterestMapping information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}

exports.update = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + eventInterestMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update eventInterestMapping information."
                    });
                }
                else {
                    addMemberLogs(data.MEMBER_ID, "event interest", "Updated Event Interest", "Success", null, data.EVENT_ID);
                    res.status(200).json({
                        "code": 200,
                        "message": "eventInterestMapping information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}

exports.getEventInterest = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewEventInterestMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get viewEventInterestMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewEventInterestMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get viewEventInterestMapping information."
                            });
                        }
                        else {
                            res.status(200).json({
                                "code": 200,
                                "message": "success11",
                                "count": results1[0].cnt,
                                "data": results
                            });
                        }
                    });
                }
            });
        }
        else {
            res.status(400).json({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
}

/** custom  get to fetch and add event details with Latest schedule details (I) */
exports.getWishlistData12 = (req, res) => {
    const pageIndex = req.body.pageIndex || '';
    const pageSize = req.body.pageSize || '';
    const sortKey = req.body.sortKey || 'ID';
    const sortValue = req.body.sortValue || 'DESC';
    const filter = req.body.filter || '';
    const supportKey = req.headers['supportkey'];
    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    let start = 0, end = 0;
    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    const criteria = filter + ` ORDER BY ${sortKey} ${sortValue}` + (pageIndex && pageSize ? ` LIMIT ${start},${end}` : '');
    const countCriteria = filter;

    if (IS_FILTER_WRONG !== "0") {
        return res.status(400).json({ code: 400, message: "Invalid filter parameter." });
    }

    try {
        mm.executeQuery(`SELECT COUNT(*) AS cnt FROM ${viewEventInterestMapping} WHERE 1 ${countCriteria}`, supportKey, (error, results1) => {
            if (error) {
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(400).json({ code: 400, message: "Failed to get count." });
            }

            mm.executeQuery(`SELECT * FROM ${viewEventInterestMapping} WHERE 1 ${criteria}`, supportKey, async (error, results) => {
                if (error) {
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(400).json({ code: 400, message: "Failed to fetch records." });
                }

                try {
                    // Extract unique EVENT_IDs
                    const eventIds = results.map(r => r.EVENT_ID).filter(id => !!id);

                    // Build Mongo filter
                    let eventFilter = { _id: { $in: eventIds } };
                    const scheduleFilter = {};

                    // const inputFilter = req.body.mongoFilter || {};
                    // if (inputFilter.LANGUAGE_NAMES) eventFilter.LANGUAGE_NAMES = { $regex: inputFilter.LANGUAGE_NAMES, $options: 'i' };
                    // if (inputFilter.TAGS_NAMES) eventFilter.TAGS_NAMES = { $regex: inputFilter.TAGS_NAMES, $options: 'i' };
                    // if (inputFilter.SUB_CATEGORY_NAME) eventFilter.SUB_CATEGORY_NAME = { $regex: inputFilter.SUB_CATEGORY_NAME, $options: 'i' };
                    // if (inputFilter.GENRE_NAMES) eventFilter.GENRE_NAMES = { $regex: inputFilter.GENRE_NAMES, $options: 'i' };

                    // if (inputFilter.BOOKING_STATUS) {
                    //     scheduleFilter.BOOKING_STATUS = inputFilter.BOOKING_STATUS;
                    // }

                    const mongoEvents = await eventService.find(eventFilter).lean();
                    const mongoEventMap = {};
                    mongoEvents.forEach(event => {
                        mongoEventMap[event._id.toString()] = event;
                    });

                    // Schedule fetch for only relevant EVENT_IDs
                    const allSchedules = await EventScheduleDetails.find({
                        EVENT_ID: { $in: eventIds },
                        ...scheduleFilter
                    }).sort({ SHOW_DATE: 1, SHOW_TIME: 1 }).lean();

                    const latestSchedulesMap = {};
                    for (const sched of allSchedules) {
                        const eid = sched.EVENT_ID.toString();
                        if (!latestSchedulesMap[eid]) {
                            latestSchedulesMap[eid] = {
                                _id: sched._id,
                                SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                                BOOKING_STATUS: sched.BOOKING_STATUS,
                                SHOW_DATE: sched.SHOW_DATE,
                                SHOW_TIME: sched.SHOW_TIME
                            };
                        }
                    }

                    const enrichedResults = results.map(record => {
                        const eid = record.EVENT_ID?.toString();
                        const eventDetails = mongoEventMap[eid];
                        const latestSchedule = latestSchedulesMap[eid];

                        if (!eventDetails || !latestSchedule) return null;

                        return {
                            ...record,
                            EVENT_NAME: eventDetails.EVENT_NAME,
                            BANNER_IMAGE: eventDetails.BANNER_IMAGE,
                            // CATEGORY_ID: eventDetails.CATEGORY_ID,
                            // CATEGORY_NAME: eventDetails.CATEGORY_NAME,
                            // SUB_CATEGORY_ID: eventDetails.SUB_CATEGORY_ID,
                            // SUB_CATEGORY_NAME: eventDetails.SUB_CATEGORY_NAME,
                            // LANGUAGE_IDS: eventDetails.LANGUAGE_IDS,
                            LANGUAGE_NAMES: eventDetails.LANGUAGE_NAMES,
                            // GENRE_IDS: eventDetails.GENRE_IDS,
                            GENRE_NAMES: eventDetails.GENRE_NAMES,
                            // TAGS: eventDetails.TAGS,
                            // TAGS_NAMES: eventDetails.TAGS_NAMES,
                            // BOOKING_STATUS:latestSchedule.BOOKING_STATUS,
                            SHOW_TIME:latestSchedule.SHOW_TIME,
                            SHOW_DATE:latestSchedule.SHOW_DATE,
                            // schedules: [latestSchedule]
                        };
                    }).filter(Boolean);

                    return res.status(200).json({
                        code: 200,
                        message: "success",
                        count: results1[0].cnt,
                        data: enrichedResults
                    });
                } catch (mongoErr) {
                    console.error("MongoDB fetch error:", mongoErr);
                    return res.status(500).json({ code: 500, message: "Error fetching event details." });
                }
            });
        });
    } catch (err) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        return res.status(500).json({ code: 500, message: "Something went wrong." });
    }
};

/** custom  get to fetch and add event details with Latest schedule details (I) */
exports.getWishlistData = (req, res) => {
    const pageIndex = req.body.pageIndex || '';
    const pageSize = req.body.pageSize || '';
    const sortKey = req.body.sortKey || 'ID';
    const sortValue = req.body.sortValue || 'DESC';
    const filter = req.body.filter || '';
    const supportKey = req.headers['supportkey'];
    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    let start = 0, end = 0;
    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    const criteria = filter + ` ORDER BY ${sortKey} ${sortValue}` + (pageIndex && pageSize ? ` LIMIT ${start},${end}` : '');
    const countCriteria = filter;

    if (IS_FILTER_WRONG !== "0") {
        return res.status(400).json({ code: 400, message: "Invalid filter parameter." });
    }

    try {
        mm.executeQuery(`SELECT COUNT(*) AS cnt FROM ${viewEventInterestMapping} WHERE 1 ${countCriteria}`, supportKey, (error, results1) => {
            if (error) {
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(400).json({ code: 400, message: "Failed to get count." });
            }

            mm.executeQuery(`SELECT * FROM ${viewEventInterestMapping} WHERE 1 ${criteria}`, supportKey, async (error, results) => {
                if (error) {
                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                    return res.status(400).json({ code: 400, message: "Failed to fetch records." });
                }

                try {
                    // Extract unique EVENT_IDs
                    const eventIds = results.map(r => r.EVENT_ID).filter(id => !!id);

                    // Build Mongo filter
                    let eventFilter = { _id: { $in: eventIds } };
                    const scheduleFilter = {};

                    // const inputFilter = req.body.mongoFilter || {};
                    // if (inputFilter.LANGUAGE_NAMES) eventFilter.LANGUAGE_NAMES = { $regex: inputFilter.LANGUAGE_NAMES, $options: 'i' };
                    // if (inputFilter.TAGS_NAMES) eventFilter.TAGS_NAMES = { $regex: inputFilter.TAGS_NAMES, $options: 'i' };
                    // if (inputFilter.SUB_CATEGORY_NAME) eventFilter.SUB_CATEGORY_NAME = { $regex: inputFilter.SUB_CATEGORY_NAME, $options: 'i' };
                    // if (inputFilter.GENRE_NAMES) eventFilter.GENRE_NAMES = { $regex: inputFilter.GENRE_NAMES, $options: 'i' };

                    // if (inputFilter.BOOKING_STATUS) {
                    //     scheduleFilter.BOOKING_STATUS = inputFilter.BOOKING_STATUS;
                    // }

                    const mongoEvents = await eventService.find(eventFilter).lean();
                    const mongoEventMap = {};
                    mongoEvents.forEach(event => {
                        mongoEventMap[event._id.toString()] = event;
                    });

                    // Schedule fetch for only relevant EVENT_IDs
                    const allSchedules = await EventScheduleDetails.find({
                        EVENT_ID: { $in: eventIds },
                        ...scheduleFilter
                    }).sort({ SHOW_DATE: 1, SHOW_TIME: 1 }).lean();

                    const latestSchedulesMap = {};
                    for (const sched of allSchedules) {
                        const eid = sched.EVENT_ID.toString();
                        if (!latestSchedulesMap[eid]) {
                            latestSchedulesMap[eid] = {
                                _id: sched._id,
                                SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                                BOOKING_STATUS: sched.BOOKING_STATUS,
                                SHOW_DATE: sched.SHOW_DATE,
                                SHOW_TIME: sched.SHOW_TIME
                            };
                        }
                    }

                    const enrichedResults = results.map(record => {
                        const eid = record.EVENT_ID?.toString();
                        const eventDetails = mongoEventMap[eid];
                        const latestSchedule = latestSchedulesMap[eid];

                        if (!eventDetails || !latestSchedule) return null;

                        return {
                            ...record,
                            EVENT_NAME: eventDetails.EVENT_NAME,
                            BANNER_IMAGE: eventDetails.BANNER_IMAGE,
                            CATEGORY_ID: eventDetails.CATEGORY_ID,
                            CATEGORY_NAME: eventDetails.CATEGORY_NAME,
                             SUB_CATEGORY_ID: eventDetails.SUB_CATEGORY_ID,
                             SUB_CATEGORY_NAME: eventDetails.SUB_CATEGORY_NAME,
                            // LANGUAGE_IDS: eventDetails.LANGUAGE_IDS,
                            LANGUAGE_NAMES: eventDetails.LANGUAGE_NAMES,
                            // GENRE_IDS: eventDetails.GENRE_IDS,
                            GENRE_NAMES: eventDetails.GENRE_NAMES,
                            EVENT_SLUG: eventDetails.EVENT_SLUG,
                             TAGS_NAMES: eventDetails.TAGS_NAMES,
                            // BOOKING_STATUS:latestSchedule.BOOKING_STATUS,
                            SHOW_TIME:latestSchedule.SHOW_TIME,
                            SHOW_DATE:latestSchedule.SHOW_DATE,
                            // schedules: [latestSchedule]
                        };
                    }).filter(Boolean);

                    return res.status(200).json({
                        code: 200,
                        message: "success",
                        count: results1[0].cnt,
                        data: enrichedResults
                    });
                } catch (mongoErr) {
                    console.error("MongoDB fetch error:", mongoErr);
                    return res.status(500).json({ code: 500, message: "Error fetching event details." });
                }
            });
        });
    } catch (err) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(err)}`, applicationkey);
        return res.status(500).json({ code: 500, message: "Something went wrong." });
    }
};

function addMemberLogs(MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON,EVENT_ID) {
    var systemDate = mm.getSystemDate();
    var data = {
        MEMBER_ID: MEMBER_ID,
        ACTION_TYPE: ACTION_TYPE,
        ACTION_DETAIL: ACTION_DETAIL,
        ACTION_STATUS: ACTION_STATUS,
        CREATED_AT: systemDate,
        FAILURE_REASON: FAILURE_REASON,
        CLIENT_ID: 1,
        EVENT_ID: EVENT_ID
    };
    mm.executeQueryData('INSERT INTO member_action_logs SET ?', data, '123456789', (error, results) => {
        if (error) {
            console.log("Error adding member logs:", error);
        } else {
            console.log("Member logs added successfully.");
        }
    });
}