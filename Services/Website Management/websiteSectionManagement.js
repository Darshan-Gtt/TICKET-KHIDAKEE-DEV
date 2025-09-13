const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const EventMaster1 = require('../../models/event')
const eventScheduleDetails = require('../../models/eventScheduleDetails')
const { Types } = require("mongoose");

const eventMaster = require('../../models/event');
const eventScheduleMaster = require('../../models/eventSchedule');
const VenueMaster = require('../../models/venue');
const mongoose = require('mongoose');

const applicationkey = process.env.APPLICATION_KEY;

var websiteSectionManagement = "website_section_management";
var viewWebsiteSectionManagement = "view_" + websiteSectionManagement;

function reqData(req) {

    var data = {
        TITLE: req.body.TITLE,
        DESCRIPTION: req.body.DESCRIPTION,
        SECTION_TYPE: req.body.SECTION_TYPE,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        IS_MAIN_BANNER: req.body.IS_MAIN_BANNER,
        DISPLAY_TIME: req.body.DISPLAY_TIME,
        IS_MIXED_CATEGORY: req.body.IS_MIXED_CATEGORY ? '1' : '0',
        CATEGORY_ID: req.body.CATEGORY_ID
    }
    return data;
}

exports.validate = function () {
    return [
        body('TITLE').optional(),
        body('DESCRIPTION').optional(),
        body('SECTION_TYPE').optional(),
        body('SEQUENCE_NUMBER').isInt().optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewWebsiteSectionManagement + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get websiteSectionManagements count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewWebsiteSectionManagement + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get websiteSectionManagement information."
                            });
                        }
                        else {
                            res.status(200).json({
                                "code": 200,
                                "message": "success",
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
            if (data.IS_MAIN_BANNER == 1) {
                const query = `SELECT IS_MAIN_BANNER FROM ${viewWebsiteSectionManagement} WHERE IS_MAIN_BANNER = 1`;
                mm.executeQuery(query, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                        res.status(400).json({
                            code: 400,
                            message: "Failed to get websiteSectionManagement information."
                        });
                    } else if (results.length > 0) {
                        // At least one main banner exists
                        res.status(300).json({
                            code: 300,
                            message: "Main Banner Section already created..."
                        });
                    } else {
                        insertSection();
                    }
                });
            } else {
                insertSection();
            }

            function insertSection() {
                mm.executeQueryData(`INSERT INTO ${websiteSectionManagement} SET ?`, data, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                        res.status(400).json({
                            code: 400,
                            message: "Failed to save websiteSectionManagement information..."
                        });
                    } else {
                        res.status(200).json({
                            code: 200,
                            message: "WebsiteSectionManagement information saved successfully..."
                        });
                    }
                });
            }
        } catch (e) {
            console.error("Unexpected error:", e);
            res.status(500).json({
                code: 500,
                message: "Internal Server Error"
            });
        }
    }
}

exports.update1 = (req, res) => {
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
            mm.executeQuery('select ID,IS_MAIN_BANNER from ' + viewWebsiteSectionManagement + ' where 1 AND IS_MAIN_BANNER=1 ', supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get websiteSectionManagement information."
                    });
                } else {
					
					console.log("update website section managemnet ",results[0].IS_MAIN_BANNER )
                    console.log("update website section managemnet ",results[0].ID )
 
                    if ((results[0].IS_MAIN_BANNER === 1 || criteria.ID !== results[0].ID) && data.IS_MAIN_BANNER === 1) {
                        res.status(300).json({
                            "code": 300,
                            "message": "Main Banner Section already created..."
                        });
                    } else {
                        mm.executeQueryData(`UPDATE ` + websiteSectionManagement + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to update websiteSectionManagement information."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "WebsiteSectionManagement information updated successfully...",
                                });
                            }
                        });
                    }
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

exports.getAllSectionWithMappings = (req, res) => {
    const supportKey = req.headers['supportkey'];

    if (!SECTION_ID) {
        return res.status(400).json({
            code: 400,
            message: "SECTION_ID is required."
        });
    }

    try {
        // Step 1: Get section details
        mm.executeQuery(`SELECT * FROM ${websiteSectionManagement} `, supportKey, (err, sectionResults) => {
            if (err) {
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(err), applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to fetch section details."
                });
            }

            if (sectionResults.length === 0) {
                return res.status(404).json({
                    code: 404,
                    message: "Section not found."
                });
            }

            const section = sectionResults[0];
            const SECTION_ID = sectionResults[0].ID;

            // Step 2: Get all mappings for this SECTION_ID
            mm.executeQuery(
                `SELECT * FROM ${websiteSectionMapping} WHERE SECTION_ID = ${SECTION_ID}`,
                supportKey,
                (err, mappingResults) => {
                    if (err) {
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(err), applicationkey);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to fetch section mappings."
                        });
                    }

                    return res.status(200).json({
                        code: 200,
                        message: "success",
                        section: section,
                        mappings: mappingResults
                    });
                }
            );
        }
        );
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

//Created by darshan on 30-05-2025
exports.getMappingData_09_06 = async (req, res) => {
    try {
        const { SECTION_ID, SECTION_TYPE, CATEGORY_ID, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!SECTION_ID) {
            return res.status(400).json({
                code: 400,
                message: "SECTION_ID is required in the payload."
            });
        }

        if (!SECTION_TYPE) {
            return res.status(400).json({
                code: 400,
                message: "SECTION_TYPE is required in the payload."
            });
        }
		var supportKey ='345678';
		
		if (SECTION_TYPE === 'B') {
            // Fetch BANNER IDs from mapping table
            const bannerMapQuery = `SELECT BANNER_ID, DISPLAY_TIME, SEQUENCE_NUMBER,STATUS FROM view_website_section_mapping WHERE SECTION_TYPE = 'B' and SECTION_ID = ${SECTION_ID} ORDER BY ${sortKey} ${sortValue}`;
            const bannersMap = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerMapQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            const bannerIds = bannersMap.map(row => row.BANNER_ID).filter(Boolean);
            if (bannerIds.length === 0) {
                return res.status(200).json({ code: 200, message: "success", count: 0, data: [] });
            }

            const bannerDetailsQuery = `
                SELECT ID as BANNER_ID, TITLE, IMG_URL, CATEGORY_TYPE,STATUS
                FROM view_banner_master
                WHERE ID IN (${bannerIds.map(id => `'${id}'`).join(',')}) AND STATUS = 1
            `;

            const banners = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerDetailsQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            // Merge DISPLAY_TIME into banner details
            const bannersWithTime = banners.map(banner => {
                console.log("banner12345", banner);
                // const match = bannersMap.find(b => b.BANNER_ID == banner.ID);
                const match = bannersMap.find(b => b.BANNER_ID == banner.BANNER_ID);
                return {
                    ...banner,
                    DISPLAY_TIME: match?.DISPLAY_TIME || null,
                    SEQUENCE_NUMBER: match?.SEQUENCE_NUMBER || null,
                    // STATUS: match?.STATUS || null
                };
            });

            return res.status(200).json({
                code: 200,
                message: "success",
                count: bannersWithTime.length,
                data: bannersWithTime
            });
        }


if (SECTION_TYPE === 'E') {
        const getMappedQuery = `SELECT EVENT_ID FROM view_website_section_mapping WHERE SECTION_ID = ${SECTION_ID} AND SECTION_TYPE = '${SECTION_TYPE}' AND STATUS = 1`;

        mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
            if (error) {
                console.error(error);
                return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
            }

            const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));

            const query = {
                _id: { $in: mappedEventIds }
            };

            const totalCount = await eventMaster.countDocuments({ _id: { $in: mappedEventIds } });

            const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
            const sortField = sortKey || '_id'; // fallback to _id

            const events = await eventMaster.find({ _id: { $in: mappedEventIds } })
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

            const enrichedEvents = await Promise.all(events.map(async (event) => {
                const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                    '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                );

                const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                    const details = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID: schedule._id }).select(
                        '_id SCHEDULE_EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY VENUE_CITY_ID FREQUENCY SHOW_DATE SHOW_TIME'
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

            res.status(200).json({
                code: 200,
                message: "success",
                count: transformedEvents.length,
                data: transformedEvents
            });
        });
}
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
        event.eventSchedules = event.eventSchedules.map(schedule => {
            // Group all scheduleDetails under same SCHEDULE_EVENT_ID
            const grouped = {};

            schedule.eventScheduleDetails.forEach(detail => {
                const id = detail.SCHEDULE_EVENT_ID;

                if (!grouped[id]) {
                    grouped[id] = {
                        ...detail,
                        allDates: [],
                        allCities: new Set(),
                    };
                }

                grouped[id].allDates.push(detail.SHOW_DATE);
                grouped[id].allCities.add(detail.VENUE_CITY);
            });

            // Convert to simplified structure
            const newDetails = Object.values(grouped).map(item => {
                const sortedDates = [...new Set(item.allDates)].sort();

                const formatDate = dateStr => {
                    const [year, month, day] = dateStr.split("-");
                    return `${day}-${month}-${year}`;
                };

                const startDate = formatDate(sortedDates[0]);
                const endDate = formatDate(sortedDates[sortedDates.length - 1]);

                return {
                    SCHEDULE_EVENT_ID: item.SCHEDULE_EVENT_ID,
                    SHOW_START_DATES: `${startDate} TO ${endDate}`,
                    SHOW_CITIES: [...item.allCities].join(", "),
                    VENUE_ID: item.VENUE_ID,
                    BOOKING_STATUS: item.BOOKING_STATUS,
                    venu_details: item.venu_details,
                };
            });
            schedule.eventScheduleDetails = newDetails;
            return schedule;
        });

        return event;
    });
}

exports.getMappingData1 = async (req, res) => {
    try {
        const { SECTION_ID, SECTION_TYPE, CATEGORY_ID, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!SECTION_ID) {
            return res.send({
                code: 400,
                message: "SECTION_ID is required in the payload."
            });
        }

        if (!SECTION_TYPE) {
            return res.send({
                code: 400,
                message: "SECTION_TYPE is required in the payload."
            });
        }
        var supportKey = '345678';

        if (SECTION_TYPE === 'B') {
            // Fetch BANNER IDs from mapping table
            const bannerMapQuery = `SELECT BANNER_ID, DISPLAY_TIME, SEQUENCE_NUMBER,STATUS FROM view_website_section_mapping WHERE SECTION_TYPE = 'B' and SECTION_ID = ${SECTION_ID} ORDER BY ${sortKey} ${sortValue}`;
            const bannersMap = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerMapQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            const bannerIds = bannersMap.map(row => row.BANNER_ID).filter(Boolean);
            if (bannerIds.length === 0) {
                return res.send({ code: 200, message: "success", count: 0, data: [] });
            }

            const bannerDetailsQuery = `
                SELECT ID as BANNER_ID, TITLE, IMG_URL, CATEGORY_TYPE,STATUS
                FROM view_banner_master
                WHERE ID IN (${bannerIds.map(id => `'${id}'`).join(',')}) AND STATUS = 1
            `;

            const banners = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerDetailsQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            // Merge DISPLAY_TIME into banner details
            const bannersWithTime = banners.map(banner => {
                console.log("banner12345", banner);
                // const match = bannersMap.find(b => b.BANNER_ID == banner.ID);
                const match = bannersMap.find(b => b.BANNER_ID == banner.BANNER_ID);
                return {
                    ...banner,
                    DISPLAY_TIME: match?.DISPLAY_TIME || null,
                    SEQUENCE_NUMBER: match?.SEQUENCE_NUMBER || null,
                    // STATUS: match?.STATUS || null
                };
            });

            return res.send({
                code: 200,
                message: "success",
                count: bannersWithTime.length,
                data: bannersWithTime
            });
        }


        if (SECTION_TYPE === 'E') {
            const getMappedQuery = `SELECT EVENT_ID, SEQUENCE_NUMBER,STATUS FROM view_website_section_mapping WHERE SECTION_ID = ${SECTION_ID} AND SECTION_TYPE = '${SECTION_TYPE}' AND STATUS = 1`;

            mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
                if (error) {
                    console.error(error);
                    return res.send({ code: 500, message: "Failed to fetch mapped events." });
                }

                const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));

                // Step 1: Build filter query
                const query = {
                    _id: { $in: mappedEventIds }
                };

                // if (CATEGORY_ID) {
                //     query.CATEGORY_ID = parseInt(CATEGORY_ID);
                // }

                // Step 2: Count total
                const totalCount = await eventMaster.countDocuments({ _id: { $in: mappedEventIds } });

                const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
                const sortField = sortKey || '_id'; // fallback to _id

                // Step 3: Get events (pagination and projection)
                const events = await eventMaster.find({ _id: { $in: mappedEventIds } })
                    .sort({ [sortField]: sortDirection })
                    .skip((pageIndex - 1) * pageSize)
                    .limit(pageSize)
                    .select(
                        '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT'
                    );

                if (!events.length) {
                    return res.send({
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
                        const details = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID: schedule._id }).select(
                            '_id SCHEDULE_EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY VENUE_CITY_ID FREQUENCY SHOW_DATE SHOW_TIME'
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

                // console.log(JSON.stringify(filteredEvents, null, 2));
                const transformedEvents = transformEventData(filteredEvents);
                // Step 5: Final response
                res.send({
                    code: 200,
                    message: "success",
                    count: transformedEvents.length,
                    data: transformedEvents
                });
            });
        }
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

//Created by darshan on 30-05-2025
exports.getMappingData = async (req, res) => {
	
    try {
        const { SECTION_ID, SECTION_TYPE, CATEGORY_ID, filter, sortKey, sortValue, pageIndex, pageSize } = req.body;

        if (!SECTION_ID) {
            return res.send({
                code: 400,
                message: "SECTION_ID is required in the payload."
            });
        }

        if (!SECTION_TYPE) {
            return res.send({
                code: 400,
                message: "SECTION_TYPE is required in the payload."
            });
        };
        var supportKey = '345678';
/*
        if (SECTION_TYPE === 'B') {
            // Fetch BANNER IDs from mapping table
            const bannerMapQuery = `SELECT BANNER_ID, DISPLAY_TIME, SEQUENCE_NUMBER,STATUS FROM view_website_section_mapping WHERE SECTION_TYPE = 'B' and SECTION_ID = ${SECTION_ID} ORDER BY ${sortKey} ${sortValue}`;
            const bannersMap = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerMapQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            const bannerIds = bannersMap.map(row => row.BANNER_ID).filter(Boolean);
            if (bannerIds.length === 0) {
                return res.send({ code: 200, message: "success", count: 0, data: [] });
            }

            const bannerDetailsQuery = `
                SELECT ID as BANNER_ID, TITLE, IMG_URL, CATEGORY_TYPE,STATUS
                FROM view_banner_master
                WHERE ID IN (${bannerIds.map(id => `'${id}'`).join(',')}) AND STATUS = 1
            `;

            const banners = await new Promise((resolve, reject) =>
                mm.executeQuery(bannerDetailsQuery, supportKey, (err, result) =>
                    err ? reject(err) : resolve(result)
                )
            );

            // Merge DISPLAY_TIME into banner details
            const bannersWithTime = banners.map(banner => {
                console.log("banner12345", banner);
                const match = bannersMap.find(b => b.BANNER_ID == banner.BANNER_ID);
                return {
                    ...banner,
                    DISPLAY_TIME: match?.DISPLAY_TIME || null,
                    SEQUENCE_NUMBER: match?.SEQUENCE_NUMBER || null,
                };
            });

            return res.send({
                code: 200,
                message: "success",
                count: bannersWithTime.length,
                data: bannersWithTime
            });
        }*/
		
		if (SECTION_TYPE === 'B') {
    const sortField = sortKey || 'SEQUENCE_NUMBER';
    const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
    const page = Number(pageIndex) || 1;
    const size = Number(pageSize) || 10;

    // Step 1: Fetch mapping data
    const bannerMapQuery = `
        SELECT BANNER_ID, DISPLAY_TIME, SEQUENCE_NUMBER, STATUS 
        FROM view_website_section_mapping 
        WHERE SECTION_TYPE = 'B' AND SECTION_ID = ${SECTION_ID}
    `;

    const bannersMap = await new Promise((resolve, reject) =>
        mm.executeQuery(bannerMapQuery, supportKey, (err, result) =>
            err ? reject(err) : resolve(result)
        )
    );

    const bannerIds = bannersMap.map(row => row.BANNER_ID).filter(Boolean);
    if (bannerIds.length === 0) {
        return res.send({ code: 200, message: "success", count: 0, data: [] });
    }

    // Step 2: Fetch banner master data
    const bannerDetailsQuery = `
        SELECT ID as BANNER_ID, TITLE, IMG_URL, CATEGORY_TYPE, STATUS
        FROM view_banner_master
        WHERE ID IN (${bannerIds.map(id => `'${id}'`).join(',')}) AND STATUS = 1
    `;

    const banners = await new Promise((resolve, reject) =>
        mm.executeQuery(bannerDetailsQuery, supportKey, (err, result) =>
            err ? reject(err) : resolve(result)
        )
    );

    // Step 3: Merge map info with banner data
    const enrichedBanners = banners.map(banner => {
        const match = bannersMap.find(b => b.BANNER_ID == banner.BANNER_ID);
        return {
            ...banner,
            DISPLAY_TIME: match?.DISPLAY_TIME || null,
            SEQUENCE_NUMBER: match?.SEQUENCE_NUMBER || null,
            STATUS: match?.STATUS || null
        };
    });

    // Step 4: Sorting
    enrichedBanners.sort((a, b) => {
        const aVal = a[sortField] ?? '';
        const bVal = b[sortField] ?? '';

        if (typeof aVal === 'string') {
            return sortDirection * aVal.localeCompare(bVal);
        }
        return sortDirection * ((aVal || 0) - (bVal || 0));
    });

    // Step 5: Pagination
    const paginatedBanners = enrichedBanners.slice((page - 1) * size, page * size);

    // Step 6: Send response
    return res.send({
        code: 200,
        message: "success",
        count: enrichedBanners.length,
        data: paginatedBanners
    });
}
 
 


        if (SECTION_TYPE === 'E') {
            const getMappedQuery = `SELECT EVENT_ID, SEQUENCE_NUMBER,0 AS SEQUENCE_NO, STATUS FROM view_website_section_mapping WHERE SECTION_ID = ${SECTION_ID} AND SECTION_TYPE = '${SECTION_TYPE}' AND STATUS = 1`;

            mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
                if (error) {
                    console.error(error);
                    return res.send({ code: 500, message: "Failed to fetch mapped events." });
                }

                // Create a map for easy lookup of SEQUENCE_NUMBER and STATUS
                const mappedEventDetails = new Map();
                mappedResults.forEach(e => {
                    mappedEventDetails.set(e.EVENT_ID.toString(), {
                        SEQUENCE_NUMBER: e.SEQUENCE_NUMBER,
                        SEQUENCE_NO: e.SEQUENCE_NUMBER,
                        STATUS: e.STATUS
                    });
                });

                const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));

                // Step 1: Build filter query
                const query = {
                    _id: { $in: mappedEventIds }
                };

                // Step 2: Count total
                const totalCount = await eventMaster.countDocuments({ _id: { $in: mappedEventIds } });

                const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
                // We'll sort by the SEQUENCE_NUMBER from mappedResults later in JavaScript
                const sortField = sortKey || '_id';

                // Step 3: Get events (pagination and projection)
                const events = await eventMaster.find({ _id: { $in: mappedEventIds } })
                    .select(
                        '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG EVENT_IMAGE IS_DRAFT' // Removed SEQUENCE_NO from here
                    );

                if (!events.length) {
                    return res.send({
                        code: 404,
                        message: "No events found."
                    });
                }

                // Step 4: Enrich each event with schedules + scheduleDetails + venue and add SEQUENCE_NUMBER from mappedResults
                const enrichedEvents = await Promise.all(events.map(async (event) => {
                    const eventDetail = mappedEventDetails.get(event._id.toString());
                    const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                        '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                    );

                    const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                        const details = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID: schedule._id }).select(
                            '_id SCHEDULE_EVENT_ID VENUE_ID VENUE_CITY_ID BOOKING_STATUS VENUE_CITY VENUE_CITY_ID FREQUENCY SHOW_DATE SHOW_TIME'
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
                        eventSchedules: enrichedSchedules,
                        SEQUENCE_NUMBER: eventDetail?.SEQUENCE_NUMBER || null, // Add SEQUENCE_NUMBER from mappedResults
                        SEQUENCE_NO: eventDetail?.SEQUENCE_NUMBER || null, // Add SEQUENCE_NUMBER from mappedResults
                        STATUS: eventDetail?.STATUS || null // Add STATUS from mappedResults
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

                // Apply sorting and pagination after enriching with SEQUENCE_NUMBER
                let finalSortedEvents = filteredEvents;

                // Sort by SEQUENCE_NUMBER if sortKey is 'SEQUENCE_NUMBER'
                if (sortKey === 'SEQUENCE_NUMBER') {
                    finalSortedEvents.sort((a, b) => {
                        if (sortValue === 'DESC' || sortValue === -1) {
                            return (b.SEQUENCE_NUMBER || 0) - (a.SEQUENCE_NUMBER || 0);
                        } else {
                            return (a.SEQUENCE_NUMBER || 0) - (b.SEQUENCE_NUMBER || 0);
                        }
                    });
                } else if (sortKey) { // Apply other sorts if specified
                    finalSortedEvents.sort((a, b) => {
                        const valA = a[sortKey];
                        const valB = b[sortKey];

                        if (typeof valA === 'string' && typeof valB === 'string') {
                            return sortDirection * valA.localeCompare(valB);
                        }
                        return sortDirection * (valA - valB);
                    });
                }


                // Apply pagination
                const paginatedEvents = finalSortedEvents.slice((pageIndex - 1) * pageSize, pageIndex * pageSize);


                const transformedEvents = transformEventData(paginatedEvents);
                // Step 5: Final response
                res.send({
                    code: 200,
                    message: "success",
                    count: finalSortedEvents.length, // total count before pagination
                    data: transformedEvents
                });
            });
        }
    } catch (error) {
        console.error("Error in getEventDetailsData:", error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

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
            mm.executeQueryData('select IS_MAIN_BANNER from ' + viewWebsiteSectionManagement + ' where 1 AND IS_MAIN_BANNER=1 AND ID<>?',criteria.ID, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get websiteSectionManagement information."
                    });
                } else {
                    if (results.length > 0 && data.IS_MAIN_BANNER ==1) {
                        res.status(300).json({
                            "code": 300,
                            "message": "Main Banner Section already created..."
                        });
                    } else {
                        mm.executeQueryData(`UPDATE ` + websiteSectionManagement + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to update websiteSectionManagement information."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "WebsiteSectionManagement information updated successfully...",
                                });
                            }
                        });
                    }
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