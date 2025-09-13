const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require("async");
const mongoose = require('mongoose');
const eventSchedule = require('../../models/eventScheduleDetails');
const eventMaster = require('../../models/event');
const eventScheduleMaster = require('../../models/eventSchedule');
const eventScheduleDetails = require('../../models/eventScheduleDetails');
const VenueMaster = require('../../models/venue');

const applicationkey = process.env.APPLICATION_KEY;

var bannerEventMapping = "banner_event_mapping";
var viewBannerEventMapping = "view_" + bannerEventMapping;

function reqData(req) {

    var data = {
        BANNER_ID: req.body.BANNER_ID,
        EVENT_ID: req.body.EVENT_ID,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
    }
    return data;
}

exports.validate = function () {
    return [
        body('BANNER_ID').isInt(),
        body('EVENT_ID').isInt(),
        body('ID').optional(),
    ]
}

exports.get = async (req, res) => {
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
            mm.executeQuery('select count(*) as cnt from ' + viewBannerEventMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.send({
                        "code": 400,
                        "message": "Failed to get bannerEventMapping count.",
                    });
                } else {
                    mm.executeQuery('select * from ' + viewBannerEventMapping + ' where 1 ' + criteria, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            return res.send({
                                "code": 400,
                                "message": "Failed to get bannerEventMapping information."
                            });
                        }

                        // Fetch event IDs from results
                        const eventIds = results.map(item => item.EVENT_ID);

                        // Fetch full event info from MongoDB
                        const eventDetails = await eventMaster.find(
                            { _id: { $in: eventIds } },
                            {
                                EVENT_NAME: 1,
                                CATEGORY_ID: 1,
                                CATEGORY_NAME: 1,
                                SUB_CATEGORY_ID: 1,
                                SUB_CATEGORY_NAME: 1,
                                LANGUAGE_IDS: 1,
                                LANGUAGE_NAMES: 1,
                                GENRE_IDS: 1,
                                GENRE_NAMES: 1,
                                TAGS: 1,
                                EVENT_SLUG: 1,
                                DURATION: 1,
                                RELEASE_DATE: 1,
                                CERTIFICATES: 1,
                                HAVE_INTERVAL: 1,
                                HAVE_SUBTITLES: 1,
                                DESCRIPTION: 1,
                                AWARDS: 1,
                                SEQUENCE_NO: 1,
                                STATUS: 1,
                                EVENT_IMAGE: 1,
                                BANNER_IMAGE: 1,
                                TRAILER_URL: 1,
                                TERMS_CONDITIONS: 1,
                                STAGE: 1
                            }
                        ).lean();

                        // Create a map for faster merging
                        const eventMap = {};
                        eventDetails.forEach(event => {
                            eventMap[event._id.toString()] = event;
                        });

                        // Merge MongoDB event info into MySQL result
                        const enrichedResults = results.map(item => {
                            const eventInfo = eventMap[item.EVENT_ID] || {};
                            return {
                                ...item,
                                ...eventInfo  // full merge
                            };
                        });

                        res.send({
                            "code": 200,
                            "message": "success",
                            "count": results1[0].cnt,
                            "data": enrichedResults
                        });
                    });
                }
            });
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
};

exports.getBannerEvents1 = async (req, res) => {
    let BANNER_ID = req.body.BANNER_ID ? req.body.BANNER_ID : '0';
    let CITY_ID = req.body.CITY_ID ? req.body.CITY_ID : '0';
    var supportKey = req.headers['supportkey'];
    if (!BANNER_ID || !CITY_ID) {
        return res.send({
            code: 400,
            message: "BANNER_ID and CITY_ID are required"
        });
    }
    try {
        mm.executeQuery(`SELECT COUNT(*) AS cnt FROM ${bannerEventMapping} be JOIN banner_City_Mapping bc ON be.BANNER_ID = bc.BANNER_ID WHERE be.BANNER_ID = ${BANNER_ID} AND bc.CITY_ID = ${CITY_ID} and be.STATUS = 'M' and bc.IS_ACTIVE=1`, supportKey, (error, results1) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({
                    "code": 400,
                    "message": "Failed to get bannerEventMapping count.",
                });
            } else {
                mm.executeQuery(`SELECT * FROM ${bannerEventMapping} be JOIN banner_City_Mapping bc ON be.BANNER_ID = bc.BANNER_ID WHERE be.BANNER_ID = ${BANNER_ID} AND bc.CITY_ID = ${CITY_ID} and be.STATUS = 'M' and bc.IS_ACTIVE=1`, supportKey, async (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.send({
                            "code": 400,
                            "message": "Failed to get bannerEventMapping information."
                        });
                    }
                    else {
                        mm.executeQueryData('select * from banner_master where 1 AND ID=?', BANNER_ID, supportKey, async (error, results2) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                return res.send({
                                    "code": 400,
                                    "message": "Failed to get bannerEventMapping information."
                                });
                            }

                            // const eventIds = results.map(item => item.EVENT_ID);
                            // const eventDetails = await eventMaster.find(
                            //     { _id: { $in: eventIds}}
                            // ).lean();

                            // const eventScheduleDetails = await eventSchedule.find(
                            //     { EVENT_ID: { $in: eventIds } }
                            // ).lean();

                            // const eventMap = {};
                            // const eventScheduleMap = eventScheduleDetails[0];
                            // eventDetails.forEach(event => {
                            //     eventMap[event._id.toString()] = event;
                            // });

                            // const enrichedResults = results.map(item => {
                            //     console.log("eventMap",eventMap)
                            //     const eventInfo = eventMap[item.EVENT_ID] || {};
                            //     return {
                            //         ...item,
                            //         ...eventInfo,
                            //         ...SHOW_DATE,
                            //         ...SHOW_TIME
                            //      };
                            // });
                            const eventIds = results.map(item => item.EVENT_ID);

                            // Fetch Event Master and Event Schedule Data
                            const eventDetails = await eventMaster.find({ _id: { $in: eventIds } }).lean();
                            const eventScheduleDetails = await eventSchedule.find({ EVENT_ID: { $in: eventIds } }).lean();

                            // Create a map for Event Master
                            const eventMap = {};
                            eventDetails.forEach(event => {
                                eventMap[event._id.toString()] = event;
                            });

                            // Create a map for the earliest Event Schedule per EVENT_ID
                            const eventScheduleMap = {};
                            eventScheduleDetails.forEach(schedule => {
                                const eventId = schedule.EVENT_ID.toString();

                                // Convert SHOW_DATE and SHOW_TIME into a single Date object for comparison
                                const dateTime = new Date(`${schedule.SHOW_DATE}T${schedule.SHOW_TIME}`);

                                if (!eventScheduleMap[eventId]) {
                                    eventScheduleMap[eventId] = schedule;
                                    eventScheduleMap[eventId]._dateTime = dateTime;
                                } else {
                                    const existingDateTime = eventScheduleMap[eventId]._dateTime;
                                    if (dateTime < existingDateTime) {
                                        eventScheduleMap[eventId] = schedule;
                                        eventScheduleMap[eventId]._dateTime = dateTime;
                                    }
                                }
                            });

                            // Merge into enrichedResults
                            const enrichedResults = results.map(item => {
                                const eventInfo = eventMap[item.EVENT_ID] || {};
                                const scheduleInfo = eventScheduleMap[item.EVENT_ID];

                                // Remove the internal _dateTime property before returning
                                if (scheduleInfo) delete scheduleInfo._dateTime;

                                return {
                                    ...item,
                                    ...eventInfo,
                                    SHOW_DATE: scheduleInfo.SHOW_DATE || null,
                                    SHOW_TIME: scheduleInfo.SHOW_TIME || null
                                };
                            });




                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults,
                                "bannerData": results2,
                            });
                        });
                    }

                });
            }
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
};

exports.getBannerEventsOLD = async (req, res) => {
    let BANNER_ID = req.body.BANNER_ID ? req.body.BANNER_ID : '0';
    let CITY_ID = req.body.CITY_ID;
    var supportKey = req.headers['supportkey'];
	
	let cityCondition = CITY_ID ? `AND bc.CITY_ID = ${CITY_ID}` : '';
const baseWhere = `WHERE be.BANNER_ID = ${BANNER_ID} ${cityCondition} AND be.STATUS = 'M' AND bc.IS_ACTIVE=1 AND be.IS_ACTIVE=1 AND bc.STATUS='M'`;

    if (!BANNER_ID) {
        return res.send({
            code: 400,
            message: "BANNER_ID and CITY_ID are required"
        });
    }
    try {
        mm.executeQuery(`SELECT COUNT(*) AS cnt FROM ${bannerEventMapping} be JOIN banner_City_Mapping bc ON be.BANNER_ID = bc.BANNER_ID ${baseWhere}`, supportKey, (error, results1) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({
                    "code": 400,
                    "message": "Failed to get bannerEventMapping count.",
                });
            } else {
                mm.executeQuery(`SELECT * FROM ${bannerEventMapping} be JOIN banner_City_Mapping bc ON be.BANNER_ID = bc.BANNER_ID ${baseWhere}`, supportKey, async (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.send({
                            "code": 400,
                            "message": "Failed to get bannerEventMapping information."
                        });
                    } else {
                        // Fetch banner_master data
						//console.log("results",results);
                        mm.executeQueryData('select * from banner_master where 1 AND ID=? and STATUS = 1', BANNER_ID, supportKey, async (error, results2) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                return res.send({
                                    "code": 400,
                                    "message": "Failed to get bannerEventMapping information."
                                });
                            }
//console.log("results2",results2);
                            const eventIds = results.map(item => item.EVENT_ID);

                            // Fetch Event Master and Event Schedule Data (assuming these are still MongoDB/Mongoose)
                            const eventDetails = await eventMaster.find({ _id: { $in: eventIds } }).lean();
                            const eventScheduleDetails = await eventSchedule.find({ EVENT_ID: { $in: eventIds } }).lean();

                            // Create a map for Event Master
                            const eventMap = {};
                            eventDetails.forEach(event => {
                                eventMap[event._id.toString()] = event;
                            });

                            console.log("eventScheduleDetails:", eventScheduleDetails);

                            // Process eventScheduleDetails to get SHOW_CITIES (from VENUE_CITY) and SHOW_DATES (min to max)
                            const eventScheduleAggregated = {};
                            eventScheduleDetails.forEach(schedule => {
                                const eventId = schedule.EVENT_ID.toString();
                                const venueCity = schedule.VENUE_CITY; // Use VENUE_CITY directly
                                const showDate = schedule.SHOW_DATE; // Assuming SHOW_DATE is in 'YYYY-MM-DD' format

                                if (!eventScheduleAggregated[eventId]) {
                                    eventScheduleAggregated[eventId] = {
                                        cities: new Set(),
                                        minDate: showDate,
                                        maxDate: showDate,
                                        earliestShowTime: schedule.SHOW_TIME // Initialize with the first one
                                    };
                                }

                                // Add city
                                if (venueCity) {
                                    eventScheduleAggregated[eventId].cities.add(venueCity);
                                }

                                // Update min and max dates
                                if (new Date(showDate) < new Date(eventScheduleAggregated[eventId].minDate)) {
                                    eventScheduleAggregated[eventId].minDate = showDate;
                                }
                                if (new Date(showDate) > new Date(eventScheduleAggregated[eventId].maxDate)) {
                                    eventScheduleAggregated[eventId].maxDate = showDate;
                                }

                                // Update earliest show time for the event
                                // Compare full date-times to ensure earliest time for the earliest date
                                const currentDateTime = new Date(`${showDate}T${schedule.SHOW_TIME}`);
                                const existingDateTime = new Date(`${eventScheduleAggregated[eventId].minDate}T${eventScheduleAggregated[eventId].earliestShowTime}`);

                                if (currentDateTime < existingDateTime) {
                                    eventScheduleAggregated[eventId].earliestShowTime = schedule.SHOW_TIME;
                                    eventScheduleAggregated[eventId].minDate = showDate; // Ensure minDate is aligned with earliest time
                                }
                            });

                            console.log("\n\n\n\nresults", results);

                            // Merge into enrichedResults, selecting only the desired keys
                            const enrichedResults = results.map(item => {
                                const eventInfo = eventMap[item.EVENT_ID] || {};
                                const aggregatedScheduleInfo = eventScheduleAggregated[item.EVENT_ID] || { cities: new Set(), minDate: null, maxDate: null, earliestShowTime: null };

                                const showCities = Array.from(aggregatedScheduleInfo.cities).join(', ');
                                let showDates = null;
                                if (aggregatedScheduleInfo.minDate && aggregatedScheduleInfo.maxDate) {
                                    if (aggregatedScheduleInfo.minDate === aggregatedScheduleInfo.maxDate) {
                                        showDates = `${aggregatedScheduleInfo.minDate}`; // Changed to single date if min and max are the same
                                    } else {
                                        showDates = `${aggregatedScheduleInfo.minDate} TO ${aggregatedScheduleInfo.maxDate}`;
                                    }
                                }

                                return {
                                    "ID": item.ID,
                                    "BANNER_ID": item.BANNER_ID,
                                    "EVENT_ID": item.EVENT_ID,
                                    "STATUS": item.STATUS,
                                    "SEQUENCE_NO": item.SEQUENCE_NO,
                                    "IS_ACTIVE": item.IS_ACTIVE,
                                    "CITY_ID": item.CITY_ID,
                                    "_id": eventInfo._id, // From eventMaster
                                    "EVENT_NAME": eventInfo.EVENT_NAME,
                                    "CATEGORY_ID": eventInfo.CATEGORY_ID,
                                    "CATEGORY_NAME": eventInfo.CATEGORY_NAME,
                                    "SUB_CATEGORY_ID": eventInfo.SUB_CATEGORY_ID,
                                    "SUB_CATEGORY_NAME": eventInfo.SUB_CATEGORY_NAME,
                                    "LANGUAGE_IDS": eventInfo.LANGUAGE_IDS,
                                    "LANGUAGE_NAMES": eventInfo.LANGUAGE_NAMES,
                                    "GENRE_IDS": eventInfo.GENRE_IDS,
                                    "GENRE_NAMES": eventInfo.GENRE_NAMES,
                                    "TAGS": eventInfo.TAGS,
                                    "TAGS_NAMES": eventInfo.TAGS_NAMES,
                                    "EVENT_SLUG": eventInfo.EVENT_SLUG,
                                    "EVENT_IMAGE": eventInfo.EVENT_IMAGE,
                                    "BANNER_IMAGE": eventInfo.BANNER_IMAGE,
                                    "AGE_GROUP": eventInfo.AGE_GROUP,
                                    "SHOW_CITIES": showCities,
                                    "SHOW_DATES": showDates,
                                    "SHOW_TIME": aggregatedScheduleInfo.earliestShowTime
                                };
                            });

                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults,
                                "bannerData": results2,
                            });
                        }); // End of banner_master fetch callback
                    }
                }); // End of bannerEventMapping fetch callback
            }
        }); // End of bannerEventMapping count fetch callback
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
};

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + bannerEventMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save bannerEventMapping information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "bannerCityMapping information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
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
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + bannerEventMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update bannerEventMapping information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "bannerEventMapping information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                message: "Something went wrong."
            });
        }
    }
}

exports.mapEvent = (req, res) => {

    var BANNER_ID = req.body.BANNER_ID;
    var STATUS = req.body.STATUS;
    var IS_ACTIVE = STATUS == 'M' ? '1' : '0';
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        if (BANNER_ID && data) {
            const connection = mm.openConnection()
            async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
                mm.executeDML(`select * from banner_event_mapping where EVENT_ID=? and BANNER_ID=?`, [roleDetailsItem.EVENT_ID, BANNER_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                    if (error) {
                        console.log(error);
                        inner_callback(error);
                    } else {

                        if (resultsIsDataPresent.length > 0) {
                            mm.executeDML(`update banner_event_mapping set IS_ACTIVE = ? ,STATUS = ? where  ID = ?`, [IS_ACTIVE, STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        } else {
                            mm.executeDML('INSERT INTO banner_event_mapping (BANNER_ID,EVENT_ID,IS_ACTIVE,STATUS,CLIENT_ID) VALUES (?,?,?,?,?)', [BANNER_ID, roleDetailsItem.EVENT_ID, IS_ACTIVE, STATUS, 1], supportKey, connection, (error, resultsInsert) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        }
                    }
                });
            }, function subCb(error) {
                if (error) {
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to Insert bannerEventMapping information..."
                    });
                } else {
                    mm.commitConnection(connection);
                    res.send({
                        "code": 200,
                        "message": "New bannerEventMapping Successfully added",
                    });
                }
            });
        } else {
            res.send({
                "code": 300,
                "message": "provide banner_id and data"
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMapEvent = (req, res) => {
    var BANNER_ID = req.body.BANNER_ID;
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        if (BANNER_ID && data) {
            const connection = mm.openConnection()
            async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
                mm.executeDML(`select * from banner_event_mapping where EVENT_ID=? AND BANNER_ID=?`, [roleDetailsItem.EVENT_ID, BANNER_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                    if (error) {
                        console.log(error);
                        inner_callback(error);
                    } else {
                        if (resultsIsDataPresent.length > 0) {
                            mm.executeDML(`update banner_event_mapping set STATUS = ?,IS_ACTIVE=? where  ID = ?`, ["M", roleDetailsItem.IS_ACTIVE, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        } else {
                            inner_callback(null);
                        }
                    }
                });
            }, function subCb(error) {
                if (error) {
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to Insert bannerEventMapping information..."
                    });
                } else {
                    mm.commitConnection(connection);
                    res.send({
                        "code": 200,
                        "message": "bannerEventMapping unmapped successfully",
                    });
                }
            });
        } else {
            res.send({
                "code": 300,
                "message": "provide BANNER_ID and data"
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMappedEvents = async (req, res) => {
    try {
        const { BANNER_ID, CATEGORY_ID, BOOKING_STATUS, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!BANNER_ID) {
            return res.status(400).json({
                code: 400,
                message: "BANNER_ID is required in the payload."
            });
        }

        const getMappedQuery = `SELECT EVENT_ID FROM banner_event_mapping WHERE BANNER_ID = ${BANNER_ID}`;

        mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
            if (error) {
                console.error(error);
                return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
            }
            const getCityQuery = `SELECT CITY_ID FROM banner_city_mapping WHERE BANNER_ID = ${BANNER_ID}`;
            mm.executeQuery(getCityQuery, "supportKey", async (error, mappedcityResults) => {
                if (error) {
                    console.error(error);
                    return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
                }

                const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));
                const mappedCityIds = mappedcityResults.map(e => parseInt(e.CITY_ID));

                // Step 1: Build filter query
                const query = {
                    _id: { $nin: mappedEventIds }
                };

                if (CATEGORY_ID) {
                    query.CATEGORY_ID = parseInt(CATEGORY_ID);
                }

                // Step 2: Count total
                const totalCount = await eventMaster.countDocuments(query);

                const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
                const sortField = sortKey || '_id'; // fallback to _id

                // Step 3: Get events (pagination and projection)
                const events = await eventMaster.find(query)
                    .sort({ [sortField]: sortDirection })
                    .skip((pageIndex - 1) * pageSize)
                    .limit(pageSize)
                    .select(
                        '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT'
                    );

                if (!events.length) {
                    return res.status(200).json({
                        code: 404,
                        message: "No events found."
                    });
                }

                // Step 4: Enrich each event with schedules + scheduleDetails + venue
                const enrichedEvents = await Promise.all(events.map(async (event) => {
                    const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                        '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                    );

                    const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                        const details = await eventScheduleDetails.find({ BOOKING_STATUS:BOOKING_STATUS, SCHEDULE_EVENT_ID: schedule._id, VENUE_CITY_ID: { $in: mappedCityIds } }).select(
                            '_id SCHEDULE_EVENT_ID EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY SHOW_DATE SHOW_TIME'
                        );

                        const venueIds = details.map(d => d.VENUE_ID).filter(Boolean);
                        const venues = await VenueMaster.find({ _id: { $in: venueIds } }).select(
                            '_id VENUE_NAME ADDRESS_DETAILS'
                        );

                        const venueMap = {};
                        venues.forEach(v => {
                            venueMap[v._id.toString()] = {
                                VENUE_NAME: v.VENUE_NAME,
                                VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                            };
                        });

                        const enrichedDetails = details.map(detail => {
                            const obj = detail.toObject();
                            obj.venu_details = venueMap[detail.VENUE_ID?.toString()] || {};
                            return obj;
                        });

                        return {
                            ...schedule.toObject(),
                            eventScheduleDetails: enrichedDetails
                        };
                    }));

                    return {
                        ...event.toObject(),
                        eventSchedules: enrichedSchedules
                    };
                }));

                const filteredEvents = enrichedEvents.map(event => {
                    const filteredSchedules = event.eventSchedules.map(schedule => {
                        const filteredDetails = schedule.eventScheduleDetails.filter(
                            detail => detail.BOOKING_STATUS === 'S'
                        );
                        return { ...schedule, eventScheduleDetails: filteredDetails };
                    }).filter(schedule => schedule.eventScheduleDetails.length > 0); // remove empty schedule blocks

                    return { ...event, eventSchedules: filteredSchedules };
                }).filter(event => event.eventSchedules.length > 0); // remove events with no valid schedules

                const transformedEvents = transformEventData(filteredEvents);
                // Step 5: Final response
                res.status(200).json({
                    code: 200,
                    message: "success",
                    count: totalCount,
                    data: transformedEvents
                });
            });
        });
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getEventDetailsData = async (req, res) => {
    try {
        const { BANNER_ID, CATEGORY_ID, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!BANNER_ID) {
            return res.status(400).json({
                code: 400,
                message: "BANNER_ID is required in the payload."
            });
        }

        const getMappedQuery = `SELECT EVENT_ID FROM banner_event_mapping WHERE BANNER_ID = ${BANNER_ID}`;

        mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
            if (error) {
                console.error(error);
                return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
            }
            const getCityQuery = `SELECT CITY_ID FROM banner_city_mapping WHERE BANNER_ID = ${BANNER_ID}`;
            mm.executeQuery(getCityQuery, "supportKey", async (error, mappedcityResults) => {
                if (error) {
                    console.error(error);
                    return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
                }

                const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));
                const mappedCityIds = mappedcityResults.map(e => parseInt(e.CITY_ID));

                // Step 1: Build filter query
                const query = {
                    _id: { $nin: mappedEventIds }
                };

                if (CATEGORY_ID) {
                    query.CATEGORY_ID = parseInt(CATEGORY_ID);
                }

                // Step 2: Count total
                const totalCount = await eventMaster.countDocuments(query);

                const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
                const sortField = sortKey || '_id'; // fallback to _id

                // Step 3: Get events (pagination and projection)
                const events = await eventMaster.find(query)
                    .sort({ [sortField]: sortDirection })
                    .skip((pageIndex - 1) * pageSize)
                    .limit(pageSize)
                    .select(
                        '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT'
                    );

                if (!events.length) {
                    return res.status(200).json({
                        code: 404,
                        message: "No events found."
                    });
                }

                // Step 4: Enrich each event with schedules + scheduleDetails + venue
                const enrichedEvents = await Promise.all(events.map(async (event) => {
                    const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                        '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                    );

                    const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                        const details = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID: schedule._id, VENUE_CITY_ID: { $in: mappedCityIds } }).select(
                            '_id SCHEDULE_EVENT_ID EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY SHOW_DATE SHOW_TIME'
                        );

                        const venueIds = details.map(d => d.VENUE_ID).filter(Boolean);
                        const venues = await VenueMaster.find({ _id: { $in: venueIds } }).select(
                            '_id VENUE_NAME ADDRESS_DETAILS'
                        );

                        const venueMap = {};
                        venues.forEach(v => {
                            venueMap[v._id.toString()] = {
                                VENUE_NAME: v.VENUE_NAME,
                                VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                            };
                        });

                        const enrichedDetails = details.map(detail => {
                            const obj = detail.toObject();
                            obj.venu_details = venueMap[detail.VENUE_ID?.toString()] || {};
                            return obj;
                        });

                        return {
                            ...schedule.toObject(),
                            eventScheduleDetails: enrichedDetails
                        };
                    }));

                    return {
                        ...event.toObject(),
                        eventSchedules: enrichedSchedules
                    };
                }));

                const filteredEvents = enrichedEvents.map(event => {
                    const filteredSchedules = event.eventSchedules.map(schedule => {
                        const filteredDetails = schedule.eventScheduleDetails.filter(
                            detail => detail.BOOKING_STATUS === 'S'
                        );
                        return { ...schedule, eventScheduleDetails: filteredDetails };
                    }).filter(schedule => schedule.eventScheduleDetails.length > 0); // remove empty schedule blocks

                    return { ...event, eventSchedules: filteredSchedules };
                }).filter(event => event.eventSchedules.length > 0); // remove events with no valid schedules

                const transformedEvents = transformEventData(filteredEvents);
                // Step 5: Final response
                res.status(200).json({
                    code: 200,
                    message: "success",
                    count: totalCount,
                    data: transformedEvents
                });
            });
        });
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getMappedEventsData = async (req, res) => {
    try {
        const { BANNER_ID, CATEGORY_ID, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!BANNER_ID) {
            return res.status(400).json({
                code: 400,
                message: "BANNER_ID is required in the payload."
            });
        }

        const getMappedQuery = `SELECT EVENT_ID, IS_ACTIVE FROM banner_event_mapping WHERE BANNER_ID = ${BANNER_ID}`;

        mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
            if (error) {
                console.error(error);
                return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
            }

            if(!mappedResults.length) {
                return res.status(200).json({
                    code: 300,
                    message: "No events found."
                });
            }

            // Create a map for quick lookup of mappedResults by EVENT_ID
            const mappedResultsMap = new Map(mappedResults.map(m => [m.EVENT_ID.toString(), m]));

            const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));

            // Step 1: Build filter query
            const query = {
                _id: { $in: mappedEventIds }
            };

            if (CATEGORY_ID) {
                query.CATEGORY_ID = parseInt(CATEGORY_ID);
            }

            // Step 2: Count total
            const totalCount = await eventMaster.countDocuments(query);

            const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
            const sortField = sortKey || '_id'; // fallback to _id

            // Step 3: Get events (pagination and projection)
            const events = await eventMaster.find(query)
                .sort({ [sortField]: sortDirection })
                .skip((pageIndex - 1) * pageSize)
                .limit(pageSize)
                .select(
                    '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT'
                );

            if (!events.length) {
                return res.status(200).json({
                    code: 404,
                    message: "No events found."
                });
            }

            // Step 4: Enrich each event with schedules + scheduleDetails + venue, and add IS_ACTIVE and EVENT_ID from mappedResults
            const enrichedEvents = await Promise.all(events.map(async (event) => {
                const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                    '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                );

                const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                    const details = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID: schedule._id }).select(
                        '_id SCHEDULE_EVENT_ID EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY SHOW_DATE SHOW_TIME'
                    );

                    const venueIds = details.map(d => d.VENUE_ID).filter(Boolean);
                    const venues = await VenueMaster.find({ _id: { $in: venueIds } }).select(
                        '_id VENUE_NAME ADDRESS_DETAILS'
                    );

                    const venueMap = {};
                    venues.forEach(v => {
                        venueMap[v._id.toString()] = {
                            VENUE_NAME: v.VENUE_NAME,
                            VENUE_DETAILED_ADDRESS: v.ADDRESS_DETAILS
                        };
                    });

                    const enrichedDetails = details.map(detail => {
                        const obj = detail.toObject();
                        obj.venu_details = venueMap[detail.VENUE_ID?.toString()] || {};
                        return obj;
                    });

                    return {
                        ...schedule.toObject(),
                        eventScheduleDetails: enrichedDetails
                    };
                }));

                // Check for IS_ACTIVE and EVENT_ID from mappedResultsMap
                const mappedEvent = mappedResultsMap.get(event._id.toString());
                const isActive = mappedEvent ? mappedEvent.IS_ACTIVE : false; // default to false if not found
                const eventId = mappedEvent ? mappedEvent.EVENT_ID : null;

                return {
                    ...event.toObject(),
                    eventSchedules: enrichedSchedules,
                    IS_ACTIVE: isActive,
                    EVENT_ID: eventId
                };
            }));

            const filteredEvents = enrichedEvents.map(event => {
                const filteredSchedules = event.eventSchedules.map(schedule => {
                    const filteredDetails = schedule.eventScheduleDetails.filter(
                        detail => detail.BOOKING_STATUS === 'S'
                    );
                    return { ...schedule, eventScheduleDetails: filteredDetails };
                }).filter(schedule => schedule.eventScheduleDetails.length > 0); // remove empty schedule blocks

                return { ...event, eventSchedules: filteredSchedules };
            }).filter(event => event.eventSchedules.length > 0); // remove events with no valid schedules

            const transformedEvents = transformEventData(filteredEvents);

            // Step 5: Final response
            res.status(200).json({
                code: 200,
                message: "success",
                count: totalCount,
                data: transformedEvents
            });
        });
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function transformEventData(events) {
    return events.map(event => {
        const allEventDates = new Set();
        const allEventCities = new Set();
        let firstScheduleDetails = null; // To hold one set of common details like VENUE_ID, venu_details, etc.

        // Iterate through all schedules for the current event
        event.eventSchedules.forEach(schedule => {
            schedule.eventScheduleDetails.forEach(detail => {
                allEventDates.add(detail.SHOW_DATE);
                allEventCities.add(detail.VENUE_CITY);

                // Capture the first detail encountered to use its common fields
                if (!firstScheduleDetails) {
                    firstScheduleDetails = detail;
                }
            });
        });

        // Construct the single consolidated eventSchedule object
        let consolidatedSchedule = null;
        if (firstScheduleDetails) {
            const sortedDates = [...allEventDates].sort();

            const formatDate = dateStr => {
                if (!dateStr) return '';
                const [year, month, day] = dateStr.split("-");
                return `${day}-${month}-${year}`;
            };

            const startDate = sortedDates.length > 0 ? formatDate(sortedDates[0]) : '';
            const endDate = sortedDates.length > 0 ? formatDate(sortedDates[sortedDates.length - 1]) : '';

            consolidatedSchedule = {
                _id: event.eventSchedules[0] ? event.eventSchedules[0]._id : null, // Use the _id of the first schedule, or null if no schedules
                EVENT_ID: event._id, // Use the event's EVENT_ID
                EVENT_NAME: event.EVENT_NAME,
                IS_PUBLISHED: event.eventSchedules[0] ? event.eventSchedules[0].IS_PUBLISHED : null, // Take IS_PUBLISHED from the first schedule
                eventScheduleDetails: [
                    {
                        // Use the SCHEDULE_EVENT_ID from the first detail for this consolidated entry
                        SCHEDULE_EVENT_ID: firstScheduleDetails.SCHEDULE_EVENT_ID,
                        // SHOW_START_DATES: `${startDate}${startDate && endDate && startDate !== endDate ? ' TO ' + endDate : ''}`,
                        SHOW_START_DATES: `${startDate} TO ${endDate}`,
                        SHOW_CITIES: [...allEventCities].filter(Boolean).join(", "),
                        VENUE_ID: firstScheduleDetails.VENUE_ID,
                        EVENT_ID: event._id, // Ensure this points to the parent event's ID
                        BOOKING_STATUS: firstScheduleDetails.BOOKING_STATUS,
                        venu_details: firstScheduleDetails.venu_details,
                    }
                ]
            };
        }

        // Replace the original eventSchedules array with the single consolidated schedule (if it exists)
        event.eventSchedules = consolidatedSchedule ? [consolidatedSchedule] : [];

        return event;
    });
}

exports.getBannerEvents = async (req, res) => {
    let BANNER_ID = req.body.BANNER_ID ? req.body.BANNER_ID : '0';
    let CITY_ID = req.body.CITY_ID;
    var supportKey = req.headers['supportkey'];

    if (!BANNER_ID) {
        return res.send({
            code: 400,
            message: "BANNER_ID and CITY_ID are required"
        });
    }

    let cityCondition = CITY_ID ? `AND bc.CITY_ID = ${CITY_ID}` : '';
    const baseWhere = `WHERE be.BANNER_ID = ${BANNER_ID} ${cityCondition} 
                       AND be.STATUS = 'M' AND bc.IS_ACTIVE=1 
                       AND be.IS_ACTIVE=1 AND bc.STATUS='M'`;

    try {
        mm.executeQuery(
            `SELECT * FROM ${bannerEventMapping} be 
             JOIN banner_City_Mapping bc ON be.BANNER_ID = bc.BANNER_ID 
             ${baseWhere}`, 
            supportKey, 
            async (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.send({ code: 400, message: "Failed to get bannerEventMapping information." });
                }

                // Fetch banner_master data
                mm.executeQueryData(
                    'SELECT * FROM banner_master WHERE ID=? AND STATUS=1',
                    BANNER_ID,
                    supportKey,
                    async (error, results2) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            return res.send({ code: 400, message: "Failed to get banner_master information." });
                        }

                        const eventIds = [...new Set(results.map(item => item.EVENT_ID))];

                        // Fetch Event Master + Schedule Data
                        const eventDetails = await eventMaster.find({ _id: { $in: eventIds } }).lean();
                        //const eventScheduleDetails = await eventSchedule.find({ EVENT_ID: { $in: eventIds } }).lean();
						const eventScheduleDetails = await eventSchedule.find({
							EVENT_ID: { $in: eventIds },
							BOOKING_STATUS: "S"
						}).lean();

                        // Map Event Master
                        const eventMap = {};
                        eventDetails.forEach(event => {
                            eventMap[event._id.toString()] = event;
                        });

                        // Aggregate Event Schedules
                        const eventScheduleAggregated = {};
                        eventScheduleDetails.forEach(schedule => {
                            const eventId = schedule.EVENT_ID.toString();
                            const venueCity = schedule.VENUE_CITY;
                            const showDate = schedule.SHOW_DATE;

                            if (!eventScheduleAggregated[eventId]) {
                                eventScheduleAggregated[eventId] = {
                                    cities: new Set(),
                                    minDate: showDate,
                                    maxDate: showDate,
                                    earliestShowTime: schedule.SHOW_TIME
                                };
                            }

                            if (venueCity) eventScheduleAggregated[eventId].cities.add(venueCity);

                            if (new Date(showDate) < new Date(eventScheduleAggregated[eventId].minDate)) {
                                eventScheduleAggregated[eventId].minDate = showDate;
                            }
                            if (new Date(showDate) > new Date(eventScheduleAggregated[eventId].maxDate)) {
                                eventScheduleAggregated[eventId].maxDate = showDate;
                            }

                            const currentDateTime = new Date(`${showDate}T${schedule.SHOW_TIME}`);
                            const existingDateTime = new Date(`${eventScheduleAggregated[eventId].minDate}T${eventScheduleAggregated[eventId].earliestShowTime}`);
                            if (currentDateTime < existingDateTime) {
                                eventScheduleAggregated[eventId].earliestShowTime = schedule.SHOW_TIME;
                                eventScheduleAggregated[eventId].minDate = showDate;
                            }
                        });

                        // Deduplicate events by EVENT_ID
                        const uniqueEventsMap = new Map();

                        /*results.forEach(item => {
                            const eventInfo = eventMap[item.EVENT_ID] || {};
                            const aggregatedScheduleInfo = eventScheduleAggregated[item.EVENT_ID] || {
                                cities: new Set(),
                                minDate: null,
                                maxDate: null,
                                earliestShowTime: null
                            };

                            const showCities = Array.from(aggregatedScheduleInfo.cities).join(', ');
                            let showDates = null;
                            if (aggregatedScheduleInfo.minDate && aggregatedScheduleInfo.maxDate) {
                                if (aggregatedScheduleInfo.minDate === aggregatedScheduleInfo.maxDate) {
                                    showDates = `${aggregatedScheduleInfo.minDate}`;
                                } else {
                                    showDates = `${aggregatedScheduleInfo.minDate} TO ${aggregatedScheduleInfo.maxDate}`;
                                }
                            }

                            if (!uniqueEventsMap.has(item.EVENT_ID)) {
                                uniqueEventsMap.set(item.EVENT_ID, {
                                    "ID": item.ID,
                                    "BANNER_ID": item.BANNER_ID,
                                    "EVENT_ID": item.EVENT_ID,
                                    "STATUS": item.STATUS,
                                    "SEQUENCE_NO": item.SEQUENCE_NO,
                                    "IS_ACTIVE": item.IS_ACTIVE,
                                    "CITY_ID": item.CITY_ID,
                                    "_id": eventInfo._id,
                                    "EVENT_NAME": eventInfo.EVENT_NAME,
                                    "CATEGORY_ID": eventInfo.CATEGORY_ID,
                                    "CATEGORY_NAME": eventInfo.CATEGORY_NAME,
                                    "SUB_CATEGORY_ID": eventInfo.SUB_CATEGORY_ID,
                                    "SUB_CATEGORY_NAME": eventInfo.SUB_CATEGORY_NAME,
                                    "LANGUAGE_IDS": eventInfo.LANGUAGE_IDS,
                                    "LANGUAGE_NAMES": eventInfo.LANGUAGE_NAMES,
                                    "GENRE_IDS": eventInfo.GENRE_IDS,
                                    "GENRE_NAMES": eventInfo.GENRE_NAMES,
                                    "TAGS": eventInfo.TAGS,
                                    "TAGS_NAMES": eventInfo.TAGS_NAMES,
                                    "EVENT_SLUG": eventInfo.EVENT_SLUG,
                                    "EVENT_IMAGE": eventInfo.EVENT_IMAGE,
                                    "BANNER_IMAGE": eventInfo.BANNER_IMAGE,
                                    "AGE_GROUP": eventInfo.AGE_GROUP,
                                    "SHOW_CITIES": showCities,
                                    "SHOW_DATES": showDates,
                                    "SHOW_TIME": aggregatedScheduleInfo.earliestShowTime
                                });
                            } else {
                                // Merge SHOW_CITIES if same event already exists
                                const existing = uniqueEventsMap.get(item.EVENT_ID);
                                const mergedCities = new Set([
                                    ...existing.SHOW_CITIES.split(',').map(c => c.trim()).filter(Boolean),
                                    ...showCities.split(',').map(c => c.trim()).filter(Boolean),
                                ]);
                                existing.SHOW_CITIES = Array.from(mergedCities).join(', ');
                                uniqueEventsMap.set(item.EVENT_ID, existing);
                            }
                        });*/
						
						
						results.forEach(item => {
							const aggregatedScheduleInfo = eventScheduleAggregated[item.EVENT_ID];
								if (!aggregatedScheduleInfo) {
									// ❌ skip this event since it has no started schedules
								return;
							}

							const eventInfo = eventMap[item.EVENT_ID] || {};

							const showCities = Array.from(aggregatedScheduleInfo.cities).join(', ');
							let showDates = null;
							if (aggregatedScheduleInfo.minDate && aggregatedScheduleInfo.maxDate) {
								if (aggregatedScheduleInfo.minDate === aggregatedScheduleInfo.maxDate) {
            showDates = `${aggregatedScheduleInfo.minDate}`;
        } else {
            showDates = `${aggregatedScheduleInfo.minDate} TO ${aggregatedScheduleInfo.maxDate}`;
        }
    }

    if (!uniqueEventsMap.has(item.EVENT_ID)) {
        uniqueEventsMap.set(item.EVENT_ID, {
            "ID": item.ID,
            "BANNER_ID": item.BANNER_ID,
            "EVENT_ID": item.EVENT_ID,
            "STATUS": item.STATUS,
            "SEQUENCE_NO": item.SEQUENCE_NO,
            "IS_ACTIVE": item.IS_ACTIVE,
            "CITY_ID": item.CITY_ID,
            "_id": eventInfo._id,
            "EVENT_NAME": eventInfo.EVENT_NAME,
            "CATEGORY_ID": eventInfo.CATEGORY_ID,
            "CATEGORY_NAME": eventInfo.CATEGORY_NAME,
            "SUB_CATEGORY_ID": eventInfo.SUB_CATEGORY_ID,
            "SUB_CATEGORY_NAME": eventInfo.SUB_CATEGORY_NAME,
            "LANGUAGE_IDS": eventInfo.LANGUAGE_IDS,
            "LANGUAGE_NAMES": eventInfo.LANGUAGE_NAMES,
            "GENRE_IDS": eventInfo.GENRE_IDS,
            "GENRE_NAMES": eventInfo.GENRE_NAMES,
            "TAGS": eventInfo.TAGS,
            "TAGS_NAMES": eventInfo.TAGS_NAMES,
            "EVENT_SLUG": eventInfo.EVENT_SLUG,
            "EVENT_IMAGE": eventInfo.EVENT_IMAGE,
            "BANNER_IMAGE": eventInfo.BANNER_IMAGE,
            "AGE_GROUP": eventInfo.AGE_GROUP,
            "SHOW_CITIES": showCities,
            "SHOW_DATES": showDates,
            "SHOW_TIME": aggregatedScheduleInfo.earliestShowTime
        });
    } else {
        // Merge SHOW_CITIES
        const existing = uniqueEventsMap.get(item.EVENT_ID);
        const mergedCities = new Set([
            ...existing.SHOW_CITIES.split(',').map(c => c.trim()).filter(Boolean),
            ...showCities.split(',').map(c => c.trim()).filter(Boolean),
        ]);
        existing.SHOW_CITIES = Array.from(mergedCities).join(', ');
        uniqueEventsMap.set(item.EVENT_ID, existing);
    }
});


                        const finalResults = Array.from(uniqueEventsMap.values());
						//const finalResults = Array.from(uniqueEventsMap.values())
    //.filter(event => event.SHOW_DATES !== null);  // ensure only S-status schedules are included


                        res.send({
                            code: 200,
                            message: "success",
                            count: finalResults.length,
                            data: finalResults,
                            bannerData: results2,
                        });
                    }
                );
            }
        );
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({ message: "Something went wrong." });
    }
};