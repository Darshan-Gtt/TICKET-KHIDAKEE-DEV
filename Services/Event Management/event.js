const eventService = require("../../models/event");
const eventCastMapping = require("../../models/eventCastMapping");
const eventMetaInfo = require("../../models/eventMetaInfo");
const EventScheduleDetails = require("../../models/eventScheduleDetails");
const mm = require('../../utilities/globalModule');
const mongoose = require("mongoose");
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const eventExtraInfo = require("../../models/eventExtraInfo");
const eventScheduleDetails = require('../../models/eventScheduleDetails');
const eventSchedule = require('../../models/eventSchedule');
const eventOrganiserMapping = require('../../models/eventOrganiserMapping');
const eventOrganiserActivityLogService = require('../../models/eventOrganiserActivityLog');
const moment = require('moment'); 

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventService = new eventService(data);

        const savedeventService = await neweventService.save();
        if (!savedeventService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventService information saved successfully."
            });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.update = async (req, res) => {
    try {
        const { ID, ...data } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {

            const updatedeventService = await eventService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventService information updated successfully.",
                });
            }
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

function getAverageRating(EVENT_ID) {
    var supportKey = 'supportkey'
    return new Promise((resolve, reject) => {
        mm.executeQuery(
            `SELECT AVG(RATING) AS averageRating FROM event_rating_review_mapping WHERE EVENT_ID = "${EVENT_ID}" and STATUS = 1`,
            supportKey,
            (error, results) => {
                if (error) {
                    // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return reject(error);
                }
                const avgRating = results?.[0]?.averageRating || 0;
                resolve(avgRating);
            }
        );
    });
}

function getInterested(EVENT_ID) {
    var supportKey = 'supportkey'
    return new Promise((resolve, reject) => {
        mm.executeQuery(
            `SELECT COUNT(MEMBER_ID) AS interested FROM event_interest_mapping WHERE EVENT_ID = "${EVENT_ID}" and STATUS = 1`,
            supportKey,
            (error, results) => {
                if (error) {
                    // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return reject(error);
                }
                const interested = results?.[0]?.interested || 0;
                resolve(interested);
            }
        );
    });
}

/** Sends only distinct values (optional CITY_ID filter) */
exports.getDistinct = async (req, res) => {
    try {
        const {
            CITY_ID,
            CATEGORY_ID,
            excludeEventIds = [],
            filter = {}
        } = req.body;

        if (!CATEGORY_ID) {
            return res.status(400).json({
                code: 400,
                message: "CATEGORY_ID is required."
            });
        }

        let eventFilter = { ...filter };
        let eventIdFilter = {};


        // Move BOOKING_STATUS to schedule-level filter only if CITY_ID is provided
        let scheduleFilter = {
            BOOKING_STATUS: 'S'  // ✅ Force BOOKING_STATUS = 'S'
        };

        if (CITY_ID) {
            scheduleFilter.VENUE_CITY_ID = CITY_ID;
        }

        // Convert comma-separated filters into regex matchers
        const applyRegexFilter = (key) => {
            if (eventFilter[key]) {
                const values = eventFilter[key].split(",").map(v => v.trim());
                eventFilter[key] = {
                    $in: values.map(v => new RegExp(v, "i"))
                };
            }
        };

        ["LANGUAGE_NAMES", "TAGS_NAMES", "SUB_CATEGORY_NAME", "GENRE_NAMES"].forEach(applyRegexFilter);

        if (excludeEventIds.length > 0) {
            eventFilter._id = {
                ...(eventFilter._id || {}),
                $nin: excludeEventIds.map(id => new mongoose.Types.ObjectId(id))
            };
        }

        eventFilter.CATEGORY_ID = CATEGORY_ID.toString();

        // Always apply schedule-level filters (BOOKING_STATUS, VENUE_CITY_ID, etc.)
        if (eventFilter.BOOKING_STATUS) {
            scheduleFilter.BOOKING_STATUS = eventFilter.BOOKING_STATUS;
            delete eventFilter.BOOKING_STATUS;
        }

        if (CITY_ID) {
            scheduleFilter.VENUE_CITY_ID = CITY_ID;
        }

        // Get matching EVENT_IDs based on schedule filters
        const matchingEventIds = await EventScheduleDetails.find(scheduleFilter).distinct("EVENT_ID");

        if (!matchingEventIds.length) {
            return res.status(200).json({
                code: 200,
                message: "No matching schedules found for given filters.",
                distinctValues: {
                    GENRE_NAMES: [],
                    LANGUAGE_NAMES: [],
                    SUB_CATEGORY_NAME: [],
                    TAGS_NAMES: []
                }
            });
        }

        eventIdFilter = { _id: { $in: matchingEventIds } };


        const filterMatch = {
            ...eventFilter,
            ...eventIdFilter
        };

        // Aggregate distinct values from eventService
        const [genreData, languageData, subCategoryData, tagsData] = await Promise.all([
            eventService.aggregate([
                { $match: { ...filterMatch, GENRE_NAMES: { $ne: null } } },
                { $project: { GENRE_NAMES: { $split: ["$GENRE_NAMES", ","] } } },
                { $unwind: "$GENRE_NAMES" },
                { $group: { _id: { $trim: { input: "$GENRE_NAMES" } } } },
                { $sort: { _id: 1 } }
            ]),
            eventService.aggregate([
                { $match: { ...filterMatch, LANGUAGE_NAMES: { $ne: null } } },
                { $project: { LANGUAGE_NAMES: { $split: ["$LANGUAGE_NAMES", ","] } } },
                { $unwind: "$LANGUAGE_NAMES" },
                { $group: { _id: { $trim: { input: "$LANGUAGE_NAMES" } } } },
                { $sort: { _id: 1 } }
            ]),
            eventService.aggregate([
                { $match: { ...filterMatch, SUB_CATEGORY_NAME: { $ne: null } } },
                { $project: { SUB_CATEGORY_NAME: { $split: ["$SUB_CATEGORY_NAME", ","] } } },
                { $unwind: "$SUB_CATEGORY_NAME" },
                { $group: { _id: { $trim: { input: "$SUB_CATEGORY_NAME" } } } },
                { $sort: { _id: 1 } }
            ]),
            eventService.aggregate([
                { $match: { ...filterMatch, TAGS_NAMES: { $ne: null } } },
                { $project: { TAGS_NAMES: { $split: ["$TAGS_NAMES", ","] } } },
                { $unwind: "$TAGS_NAMES" },
                { $group: { _id: { $trim: { input: "$TAGS_NAMES" } } } },
                { $sort: { _id: 1 } }
            ])
        ]);

        const distinctValues = {
            GENRE_NAMES: genreData.map(item => item._id),
            LANGUAGE_NAMES: languageData.map(item => item._id),
            SUB_CATEGORY_NAME: subCategoryData.map(item => item._id),
            TAGS_NAMES: tagsData.map(item => item._id)
        };

        res.status(200).json({
            code: 200,
            message: "success",
            distinctValues: distinctValues
        });

    } catch (error) {
        console.error("getEventDistinctValues error:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

//sorting and searchField is not wrking
exports.get32 = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10, // Default fallback if not provided
            sortKey = "",
            sortValue = "",
            searchValue = "",
            filter = {},
            searchFields = []
        } = req.body;

        const sortField = sortKey && sortKey.trim() !== "" ? sortKey : "_id";
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let finalFilter = filter;

        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            finalFilter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventService.countDocuments(finalFilter);

        const data = await eventService.find(finalFilter)
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getEventCount = async (req, res) => {
    const ORGANISER_ID = req.body.ORGANISER_ID;

    try {
        const orgnigerFilter = ORGANISER_ID ? { ORGANISER_ID: ORGANISER_ID } : {};

        const totalCount = await eventService.countDocuments(orgnigerFilter);
        const activeCount = await eventService.countDocuments({ ...orgnigerFilter, STATUS: true });
        const inactiveCount = await eventService.countDocuments({ ...orgnigerFilter, STATUS: false });

        res.status(200).json({
            code: 200,
            message: "Event status statistics fetched successfully.",
            total: totalCount,
            ACTIVE: activeCount,
            DISABLED: inactiveCount
        });
    } catch (error) {
        console.error("Error fetching event stats:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

//STATUS and IS_DRAFT added in filter --> 14-08-25
exports.getScheduledEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            filter = {},
            IS_DRAFT,  // New filter for IS_DRAFT
            STATUS     // New filter for STATUS
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // 1. Get EVENT_IDs from eventScheduleDetails where BOOKING_STATUS = "S"
        const scheduleFilter = { BOOKING_STATUS: "S" };

        // Add IS_DRAFT filter if provided
        if (IS_DRAFT !== undefined) {
            scheduleFilter.IS_DRAFT = IS_DRAFT;
        }

        const validEventIds = await eventScheduleDetails.distinct("EVENT_ID", scheduleFilter);

        if (!validEventIds.length) {
            return res.status(200).json({
                code: 200,
                message: "No events found.",
                count: 0,
                data: [],
            });
        }

        // 2. Build main filter for eventService (eventmasters)
        let finalFilter = {
            ...filter,
            _id: { $in: validEventIds }
        };

        // Add STATUS filter if provided
        if (STATUS !== undefined) {
            finalFilter.STATUS = STATUS;
        }

        // 3. Add search support (regex for strings, exact match for ObjectId)
        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchConditions = [];

            searchFields.forEach(field => {
                if (field === "_id") {
                    // Only add _id match if it's a valid ObjectId format
                    if (mongoose.Types.ObjectId.isValid(searchValue)) {
                        searchConditions.push({ _id: new mongoose.Types.ObjectId(searchValue) });
                    }
                } else {
                    // Apply regex only to string-based fields
                    searchConditions.push({
                        [field]: { $regex: searchValue, $options: "i" }
                    });
                }
            });

            if (searchConditions.length > 0) {
                finalFilter = { $and: [finalFilter, { $or: searchConditions }] };
            }
        }

        // 4. Fetch paginated + sorted data
        const totalCount = await eventService.countDocuments(finalFilter);
        const data = await eventService.find(finalFilter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        return res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });

    } catch (error) {
        console.error(" Error in getScheduledEvents:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            Error: error.message,
        });
    }
};

exports.getMappedEventsList = async (req, res) => {
    try {
        const USER_ID = req.body.USER_ID;
        const mysqlQuery = `SELECT DISTINCT EVENT_NAME,EVENT_ID FROM user_event_mapping WHERE USER_ID = ? and status=1`;

        mm.executeQueryData(mysqlQuery, USER_ID, "mapFetch", async (err, result) => {
            if (err) {
                console.log("err", err)
                return res.status(500).json({ code: 500, message: "MySQL query failed", error: err.message });
            }

            return res.status(200).json({ code: 200, message: "Sucess", data: result });

        });

    } catch (error) {
        console.error("Error in getMappedScheduledEvents (hybrid):", error);
        return res.status(500).json({
            code: 500,
            message: "Internal server error",
            error: error.message
        });
    }
};

exports.getAllEventList = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            cityId,
            excludeEventIds = [],
            CATEGORY_ID,
            filter = {},
            searchFields = [],
            //PUBLISH_FOR_GUEST = false
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let eventFilter = { ...filter };
        let scheduleFilter = {};

        if (filter.SHOW_DATE_FROM && filter.SHOW_DATE_TO) {
            const from = new Date(filter.SHOW_DATE_FROM);
            const to = new Date(filter.SHOW_DATE_TO);
            scheduleFilter.SHOW_DATE = {
                $gte: from.toISOString().split("T")[0],
                $lte: to.toISOString().split("T")[0]
            };
            delete eventFilter.SHOW_DATE_FROM;
            delete eventFilter.SHOW_DATE_TO;
        } else {
            //  Exclude past events by default
            const today = new Date();
            const todayStr = today.toISOString().split("T")[0];
            scheduleFilter.SHOW_DATE = { $gte: todayStr };
        }

        if (cityId && cityId !== 0 && cityId !== "0") {
            scheduleFilter.VENUE_CITY_ID = cityId;
        }

        if (eventFilter.BOOKING_STATUS) {
            scheduleFilter.BOOKING_STATUS = eventFilter.BOOKING_STATUS;
            delete eventFilter.BOOKING_STATUS;
        }

        const applyRegexFilter = (key) => {
            if (eventFilter[key]) {
                const values = eventFilter[key].split(",").map(v => v.trim());
                eventFilter[key] = {
                    $in: values.map(v => new RegExp(v, "i"))
                };
            }
        };

        ["LANGUAGE_NAMES", "TAGS_NAMES", "SUB_CATEGORY_NAME", "GENRE_NAMES"].forEach(applyRegexFilter);

        if (searchValue && searchFields.length) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            eventFilter = { $and: [eventFilter, searchFilter] };
        }

        if (excludeEventIds.length > 0) {
            eventFilter._id = {
                ...(eventFilter._id || {}),
                $nin: excludeEventIds.map(id => new mongoose.Types.ObjectId(id))
            };
        }

        if (CATEGORY_ID) {
            eventFilter.CATEGORY_ID = CATEGORY_ID.toString();
        }

        let scheduleFilterForCount = { ...scheduleFilter, PUBLISH_FOR_GUEST: false };

        // filter out expired booking by BOOKING_DATE_END
        const now = moment();
        scheduleFilterForCount.BOOKING_DATE_END = { $gte: now.format("YYYY-MM-DD hh:mm A") };

        const matchingEventIds = await EventScheduleDetails.find(scheduleFilterForCount).distinct("EVENT_ID");

        if (!matchingEventIds.length) {
            return res.status(200).json({
                code: 200,
                message: "success",
                count: 0,
                data: []
            });
        }

        eventFilter._id = {
            ...(eventFilter._id || {}),
            $in: matchingEventIds
        };

        const totalCount = await eventService.countDocuments(eventFilter);

        // Step 3: Fetch events without duplicates (aggregation + group)
        const events = await eventService.aggregate([
            { $match: eventFilter },
            { $group: { _id: "$_id", doc: { $first: "$$ROOT" } } }, // unique
            { $replaceRoot: { newRoot: "$doc" } },

            // Lookup earliest schedule date per event
            {
                $lookup: {
                    from: "eventscheduledetails", // your collection name
                    let: { eventId: "$_id" },
                    pipeline: [
                        { $match: { $expr: { $eq: ["$EVENT_ID", "$$eventId"] } } },
                        { $sort: { SHOW_DATE: 1, SHOW_TIME: 1 } },
                        { $limit: 1 } // earliest schedule
                    ],
                    as: "firstSchedule"
                }
            },
            {
                $addFields: {
                    firstSchedule: { $arrayElemAt: ["$firstSchedule", 0] }
                }
            },

            // sort: promoted first, then earliest schedule
            {
                $sort: {
                    IS_PROMOTED: -1,                        // promoted first
                    "firstSchedule.SHOW_DATE": 1,           // earliest date
                    "firstSchedule.SHOW_TIME": 1,           // earliest time
                    _id: 1
                }
            },

            // { $skip: skip },
            // { $limit: parseInt(pageSize) }
        ]);

        const pagedEventIds = events.map(event => event._id);

        const scheduleQuery = {
            EVENT_ID: { $in: pagedEventIds },
            ...scheduleFilter
        };

        scheduleQuery.PUBLISH_FOR_GUEST = false;

        //  filter expired booking here too
        scheduleQuery.BOOKING_DATE_END = { $gte: now.format("YYYY-MM-DD hh:mm A") };
        const allSchedules = await EventScheduleDetails.find(scheduleQuery)
            .sort({ SHOW_DATE: 1, SHOW_TIME: 1 })
            .lean();

        const latestSchedulesMap = {};
        const scheduleDateRangeMap = {};

        for (const sched of allSchedules) {
            const eid = sched.EVENT_ID.toString();
            const showDate = new Date(sched.SHOW_DATE);

            if (!latestSchedulesMap[eid]) {
                latestSchedulesMap[eid] = {
                    _id: sched._id,
                    SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                    BOOKING_STATUS: sched.BOOKING_STATUS,
                    SHOW_DATE: sched.SHOW_DATE,
                    SHOW_TIME: sched.SHOW_TIME,
                    VENUE_CITY_ID: sched.VENUE_CITY_ID,
                    PUBLISH_FOR_GUEST: sched.PUBLISH_FOR_GUEST
                };
            }

            if (!scheduleDateRangeMap[eid]) {
                scheduleDateRangeMap[eid] = {
                    startDate: showDate,
                    endDate: showDate
                };
            } else {
                if (showDate < scheduleDateRangeMap[eid].startDate) {
                    scheduleDateRangeMap[eid].startDate = showDate;
                }
                if (showDate > scheduleDateRangeMap[eid].endDate) {
                    scheduleDateRangeMap[eid].endDate = showDate;
                }
            }
        }

        const formattedData = events.map(event => {
            const eid = event._id.toString();
            const latestSchedule = latestSchedulesMap[eid];
            const dateRange = scheduleDateRangeMap[eid] || {};

            if (!latestSchedule) return null;

            return {
                _id: event._id,
                CATEGORY_NAME: event.CATEGORY_NAME,
                CATEGORY_ID: event.CATEGORY_ID,
                EVENT_IMAGE: event.EVENT_IMAGE,
                EVENT_NAME: event.EVENT_NAME,
                EVENT_SLUG: event.EVENT_SLUG,
                GENRE_NAMES: event.GENRE_NAMES,
                LANGUAGE_NAMES: event.LANGUAGE_NAMES,
                SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
                TAGS_NAMES: event.TAGS_NAMES,
                ORGANISER_NAME: event.ORGANISER_NAME,
                ORGANISER_ID: event.ORGANISER_ID,
                IS_PROMOTED: event.IS_PROMOTED,
                schedules: [latestSchedule],
                startDate: dateRange.startDate?.toISOString().split('T')[0],
                endDate: dateRange.endDate?.toISOString().split('T')[0]
            };
        }).filter(Boolean);

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data: formattedData
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function addTOGlobalData(GLOBAL_ID, GLOBAL_TYPE, GLOBAL_SEARCH, GLOBAL_TITLE, isScheduled) {
    const systemDate = mm.getSystemDate();

    mm.executeQueryData("SELECT * from global_search_data WHERE GLOBAL_ID = ?", [GLOBAL_ID], "123456789", (error, results) => {
        if (error) {
            console.log(error);
        }
        else {

            if (results.length > 0) {
                let visiblity = 0;
                if (isScheduled) {
                    visiblity = 1;
                }
               
                let query = `UPDATE global_search_data SET GLOBAL_SEARCH = ?,GLOBAL_TITLE=?,IS_VISIBLE = ?,GLOBAL_TYPE = ?, CREATED_MODIFIED_DATETIME = ?,IS_VISIBLE = ${visiblity} WHERE GLOBAL_ID = ? `;
                mm.executeQueryData(query, [GLOBAL_SEARCH, GLOBAL_TITLE, 0, GLOBAL_TYPE, systemDate, GLOBAL_ID], "123456789", (error, results) => {
                    if (error) {
                        console.log(error);
                    }
                    else {
                        console.log("added to global search data");
                    }
                })
            } else {
                mm.executeQueryData("INSERT INTO global_search_data (GLOBAL_ID,GLOBAL_TYPE,IS_VISIBLE,GLOBAL_SEARCH,CREATED_MODIFIED_DATETIME,GLOBAL_TITLE) VALUES (?,?,?,?,?,?)", [GLOBAL_ID, GLOBAL_TYPE, 0, GLOBAL_SEARCH, systemDate, GLOBAL_TITLE], "123456789", (error, results) => {
                    if (error) {
                        console.log(error);
                    }
                    else {
                        console.log("added to global search data");
                    }
                });
            }
        }
    });
}

exports.getEventList = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            cityId = "",
            excludeEventIds = [],
            CATEGORY_ID,
            filter = {},
            searchFields = []
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let eventFilter = { ...filter };
        let scheduleFilter = {};
        const currentDate = new Date();
        const currentDateStr = currentDate.toISOString().split("T")[0];
        
        if (filter.SHOW_DATE_FROM && filter.SHOW_DATE_TO) {
            const from = new Date(filter.SHOW_DATE_FROM);
            const to = new Date(filter.SHOW_DATE_TO);
            scheduleFilter.SHOW_DATE = {
                $gte: from.toISOString().split("T")[0],
                $lte: to.toISOString().split("T")[0]
            };
            delete eventFilter.SHOW_DATE_FROM;
            delete eventFilter.SHOW_DATE_TO;
        }else{
             scheduleFilter.SHOW_DATE = { $gte: currentDateStr };
        }


        if (cityId) {
            scheduleFilter.VENUE_CITY_ID = cityId;
        }

        if (eventFilter.BOOKING_STATUS) {
            scheduleFilter.BOOKING_STATUS = eventFilter.BOOKING_STATUS;
            delete eventFilter.BOOKING_STATUS;
        }

        scheduleFilter.PUBLISH_FOR_GUEST = { $ne: true };
        scheduleFilter.BOOKING_STATUS = 'S';

        const applyRegexFilter = (key) => {
            if (eventFilter[key]) {
                const values = eventFilter[key].split(",").map(v => v.trim());
                eventFilter[key] = {
                    $in: values.map(v => new RegExp(v, "i"))
                };
            }
        };

        ["LANGUAGE_NAMES", "TAGS_NAMES", "SUB_CATEGORY_NAME", "GENRE_NAMES"].forEach(applyRegexFilter);

        if (searchValue && searchFields.length) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            eventFilter = { $and: [eventFilter, searchFilter] };
        }

        if (excludeEventIds.length > 0) {
            eventFilter._id = {
                ...(eventFilter._id || {}),
                $nin: excludeEventIds.map(id => new mongoose.Types.ObjectId(id))
            };
        }

        if (CATEGORY_ID) {
            eventFilter.CATEGORY_ID = CATEGORY_ID.toString();
        }

         const now = moment(); 
        scheduleFilter.BOOKING_DATE_END = { $gte: now.format("YYYY-MM-DD hh:mm A") };
      

        const matchingEventIds = await EventScheduleDetails.distinct("EVENT_ID", scheduleFilter);
        if (!matchingEventIds.length) {
            return res.status(200).json({
                code: 200,
                message: "success",
                count: 0,
                data: []
            });
        }

        eventFilter._id = {
            ...(eventFilter._id || {}),
            $in: matchingEventIds
        };
        
        const events = await eventService.find(eventFilter)
            .sort({ [sortKey]: sortOrder })
            .lean();
      
        const pagedEventIds = events.map(event => event._id);

        const scheduleQuery = {
            EVENT_ID: { $in: pagedEventIds },
            ...scheduleFilter
        };

        const allSchedules = await EventScheduleDetails.find(scheduleQuery)
            .sort({ SHOW_DATE: 1, SHOW_TIME: 1 })
            .lean();

        const latestSchedulesMap = {};
        const scheduleDateRangeMap = {};

        for (const sched of allSchedules) {
            const eid = sched.EVENT_ID.toString();
            const showDate = new Date(sched.SHOW_DATE);

            if (!latestSchedulesMap[eid]) {
                latestSchedulesMap[eid] = {
                    _id: sched._id,
                    SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                    BOOKING_STATUS: sched.BOOKING_STATUS,
                    SHOW_DATE: sched.SHOW_DATE,
                    SHOW_TIME: sched.SHOW_TIME,
                    VENUE_CITY_ID: sched.VENUE_CITY_ID,
                    PUBLISH_FOR_GUEST: sched.PUBLISH_FOR_GUEST
                };
            }

            if (!scheduleDateRangeMap[eid]) {
                scheduleDateRangeMap[eid] = {
                    startDate: showDate,
                    endDate: showDate
                };
            } else {
                if (showDate < scheduleDateRangeMap[eid].startDate) {
                    scheduleDateRangeMap[eid].startDate = showDate;
                }
                if (showDate > scheduleDateRangeMap[eid].endDate) {
                    scheduleDateRangeMap[eid].endDate = showDate;
                }
            }
        }


        const formattedData = events.map(event => {
            const eid = event._id.toString();
            const latestSchedule = latestSchedulesMap[eid];
            const dateRange = scheduleDateRangeMap[eid] || {};

            if (!latestSchedule) return null;

            return {
                _id: event._id,
                CATEGORY_NAME: event.CATEGORY_NAME,
                CATEGORY_ID: event.CATEGORY_ID,
                EVENT_IMAGE: event.EVENT_IMAGE,
                EVENT_NAME: event.EVENT_NAME,
                EVENT_SLUG: event.EVENT_SLUG,
                GENRE_NAMES: event.GENRE_NAMES,
                LANGUAGE_NAMES: event.LANGUAGE_NAMES,
                SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
                TAGS_NAMES: event.TAGS_NAMES,
                ORGANISER_NAME: event.ORGANISER_NAME,
                ORGANISER_ID: event.ORGANISER_ID,
                IS_PROMOTED: event.IS_PROMOTED,
                schedules: [latestSchedule],
                startDate: dateRange.startDate ? dateRange.startDate.toISOString().split('T')[0] : undefined,
                endDate: dateRange.endDate ? dateRange.endDate.toISOString().split('T')[0] : undefined
            };
        }).filter(Boolean);

        let pagedFormattedData = [];
        if (parseInt(pageIndex) === 0 && parseInt(pageSize) === 0) {
            pagedFormattedData = formattedData;
        } else {
            const startIndex = (pageIndex - 1) * pageSize;
            const endIndex = startIndex + parseInt(pageSize);
            pagedFormattedData = formattedData.slice(startIndex, endIndex);
        }


        res.status(200).json({
            code: 200,
            message: "success",
            count: formattedData.length,
            data: pagedFormattedData
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};
  
exports.getEventDetails = async (req, res) => {
    try {
        const { EVENT_ID, CITY_ID = 0, MEMBER_ID, PUBLISH_FOR_GUEST } = req.body;
        var supportKey = req.headers['supportkey'];

        if (!EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "EVENT_ID is required"
            });
        }

        const averageRating = await getAverageRating(EVENT_ID);
        const interested = await getInterested(EVENT_ID);
        let liked = 0;
        if (MEMBER_ID) {
            const likeDoc = await require("../../models/eventLikeMapping").findOne({
                EVENT_ID,
                MEMBER_ID,
                STATUS: 1
            });
            liked = likeDoc ? 1 : 0;
        }
		
		let baseMatchExpr = {};
		
		if(PUBLISH_FOR_GUEST == true){
			baseMatchExpr = {
            $expr: {
                $and: [
                    { $eq: ['$EVENT_ID', '$$eventId'] },
                    { $eq: [{ $trim: { input: '$BOOKING_STATUS' } }, 'S'] },
                    { $eq: ['$PUBLISH_FOR_GUEST', true] }
                ]
            }
        };
		}else{
		baseMatchExpr = {
            $expr: {
                $and: [
                    { $eq: ['$EVENT_ID', '$$eventId'] },
                    { $eq: [{ $trim: { input: '$BOOKING_STATUS' } }, 'S'] },
                    { $eq: ['$PUBLISH_FOR_GUEST', false] }
                ]
            }
        };
		}

        const result = await eventService.aggregate([
            {
                $match: {
                    _id: new mongoose.Types.ObjectId(EVENT_ID)
                }
            },
            {
                $lookup: {
                    from: 'eventcastmappings',
                    localField: '_id',
                    foreignField: 'EVENT_ID',
                    as: 'eventCastData'
                }
            },
            {
                $lookup: {
                    from: 'eventscheduledetails',
                    let: { eventId: '$_id' },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: baseMatchExpr
                                }
                            }
                        },
                        {
                            $addFields: {
                                venueObjectId: { $toObjectId: '$VENUE_ID' }
                            }
                        },
                        {
                            $lookup: {
                                from: 'venuemasters',
                                localField: 'venueObjectId',
                                foreignField: '_id',
                                as: 'venueDetails'
                            }
                        },
                        {
                            $unwind: {
                                path: '$venueDetails',
                                preserveNullAndEmptyArrays: true
                            }
                        },
                        {
                            $addFields: {
                                VENUE_NAME: '$venueDetails.VENUE_NAME',
                                DISPLAY_NAME: '$venueDetails.DISPLAY_NAME',
                                ADDRESS_DETAILS: '$venueDetails.ADDRESS_DETAILS',
                                LONGITUDE: '$venueDetails.LONGITUDE',
                                LATITUDE: '$venueDetails.LATITUDE',
                                VENUE_HOSTING_TYPE: '$venueDetails.HOSTING_TYPE',
                            }
                        },
                        {
                            $project: {
                                venueDetails: 0,
                                venueObjectId: 0,
                                SEAT_LAYOUT_JSON: 0
                            }
                        }
                    ],
                    as: 'eventScheduleData'
                }
            },
            {
                $match: {
                    eventScheduleData: { $ne: [] }
                }
            },
            {
                $lookup: {
                    from: 'eventscheduledetails',
                    let: { eventId: '$_id' },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ['$EVENT_ID', '$$eventId'] },
                                        { $eq: [{ $trim: { input: '$BOOKING_STATUS' } }, 'C'] }
                                    ]
                                }
                            }
                        },
                        { $limit: 1 }
                    ],
                    as: 'bookingCompletedData'
                }
            },
            {
                $addFields: {
                    IS_BOOKING_COMPLETED: {
                        $cond: {
                            if: { $gt: [{ $size: '$bookingCompletedData' }, 0] },
                            then: 1,
                            else: 0
                        }
                    }
                }
            },
            {
                $lookup: {
                    from: 'eventextrainfos',
                    let: { eventId: '$_id' },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ['$EVENT_ID', '$$eventId'] },
                                        { $or: [{ $eq: ['$STATUS', true] }, { $eq: ['$STATUS', 1] }] }
                                    ]
                                }
                            }
                        }
                    ],
                    as: 'eventExtraInfo'
                }
            },
            {
                $project: {
                    _id: 1,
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
                    TAGS_NAMES: 1,
                    EVENT_SLUG: 1,
                    DURATION: 1,
                    RELEASE_DATE: 1,
                    CERTIFICATES: 1,
                    DESCRIPTION: 1,
                    AWARDS: 1,
                    STATUS: 1,
                    EVENT_IMAGE: 1,
                    BANNER_IMAGE: 1,
                    LIKE_COUNT: 1,
                    TRAILER_URL: 1,
                    TERMS_CONDITIONS: 1,
                    SOCIAL_FEED: 1,
                    PHOTO_GALLERY: 1,
                    HAVE_INTERVAL: 1,
                    AGE_GROUP: 1,
                    eventCastData: 1,
                    eventScheduleData: 1,
                    eventExtraInfo: 1,
                    averageRating: { $literal: averageRating },
                    interested: { $literal: interested },
                    liked: { $literal: liked },
                    IS_BOOKING_COMPLETED: 1
                }
            }
        ]);

        /*if (result.length > 0) {
            const uniqueSchedules = {};
            result[0].eventScheduleData.forEach(schedule => {
                const key = `${schedule.VENUE_ID}`;
                if (!uniqueSchedules[key]) {
                    uniqueSchedules[key] = schedule;
                }
            });
            result[0].eventScheduleData = Object.values(uniqueSchedules);
        }
*/

        if (result.length > 0) {
            const uniqueSchedules = {};
            result[0].eventScheduleData.forEach(schedule => {
                const key = `${schedule.VENUE_ID}_${schedule.SHOW_DATE}`; // 👈 include date to preserve uniqueness
                if (!uniqueSchedules[key]) {
                    uniqueSchedules[key] = schedule;
                }
            });
            result[0].eventScheduleData = Object.values(uniqueSchedules);
        }

        res.status(200).json({
            code: 200,
            message: "Event details fetched successfully",
            data: result
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong"
        });
    }
};  

exports.updateEvent1309 = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const data = req.body;
        

        if (data.EVENT_ID) {
            if (data.STAGE == 0) {
                const existingVenue = await eventService.findOne({ SEQUENCE_NO: data.SEQUENCE_NO, _id: { $ne: data.EVENT_ID } });
                if (existingVenue) {
                    return res.status(300).json({
                        code: 300,
                        message: "Sequence number already exists.",
                    });
                }

                const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID, data)
                    .then(async (result) => {
                        const newEventData = await eventService.findById(data.EVENT_ID).lean()
                        const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
						
                        const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                        const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = newEventData
                        var searchData = JSON.stringify(data1);
                        const ID = data.EVENT_ID;
                        addTOGlobalData(ID, data.CATEGORY_NAME, searchData, data.EVENT_NAME, isAvailableSchedule);
                        addTOGlobalData(ID, data.CATEGORY_NAME, searchData, data.EVENT_NAME, 0);
                        const activityData = {
                            EVENT_ID: req.body.EVENT_ID,
                            EVENT_NAME: req.body.EVENT_NAME,
                            VENUE_ID: req.body.VENUE_ID,
                            VENUE_NAME: req.body.VENUE_NAME,
                            SHOW_DATE: req.body.SHOW_DATE,
                            SHOW_TIME: req.body.SHOW_TIME,
                            ORGANISER_ID: req.body.USER_ID,
                            ORGANISER_NAME: req.body.USER_NAME,
                            CREATED_DATE: mm.getSystemDate(),
                            LOG_TEXT: `Details of event ${req.body.EVENT_NAME} were modified by ${req.body.USER_NAME}.`
                        };

                        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                        await neweventOrganiserMapping.save();
                        res.status(200).json({
                            code: 200,
                            message: "event information updated successfully."
                        });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event information failed to update.",
                        });
                    })
            } else if (data.STAGE == 1) {
                const deleteCast = await eventCastMapping.deleteMany({ EVENT_ID: data.EVENT_ID })
                    .then(async (result) => {
                        // const newCastData = new eventCastMapping(data);
                        const savedCastData = await eventCastMapping.insertMany(data.EVEN_CAST_MAPPING)
                            .then((result) => {
                                const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID, { STAGE: data.STAGE }, { new: true })
                                    .then((result) => {
                                        
                                        res.status(200).json({
                                            code: 200,
                                            message: "eventCastMapping information saved successfully."
                                        });
                                    }
                                    )
                                    .catch((error) => {
                                        console.log("error", error);
                                        return res.status(400).json({
                                            code: 400,
                                            message: "failed to update event cast.",
                                        });
                                    });
                            }).catch((error) => {
                                console.log("error", error);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to update event cast.",
                                });
                            });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: " failed to update event cast.",
                        });
                    })
            } else if (data.STAGE == 2) {

                const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID,
                    {
                        STAGE: data.STAGE,
                        EVENT_IMAGE: data.EVENT_IMAGE,
                        BANNER_IMAGE: data.BANNER_IMAGE,
                        TRAILER_URL: JSON.stringify(data.TRAILER_URL),
                        PHOTO_GALLERY: data.PHOTO_GALLERY
                    })

                    .then((result) => {
                        const eventData = eventService.findById(data.EVENT_ID)
                            .lean()
                            .then(async (result) => {
                                const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = result
                                const serachData = JSON.stringify(data1);
                                const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
                                const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                                addTOGlobalData(data.EVENT_ID, data.CATEGORY_NAME, serachData, result.EVENT_NAME, isAvailableSchedule);

                                res.status(200).json({
                                    code: 200,
                                    message: "event information updated successfully."
                                });
                            })
                            .catch((error) => {
                                console.log("error", error);
                            });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event information failed to update.",
                        });
                    })

            } else if (data.STAGE == 3) {
                const deletMeta = await eventMetaInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                    .then(async (result) => {
                        
                        const newMetaData = new eventMetaInfo(data);
                        const savedMetaData = await newMetaData.save()

                            .then((result) => {
                                
                                const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID,
                                    { STAGE: data.STAGE },
                                    { new: true }
                                )
                                    .then((result) => {
                                        
                                        res.status(200).json({
                                            code: 200,
                                            message: "eventMetaInfo information saved successfully."
                                        });
                                    })
                                    .catch((error) => {
                                        console.log("error", error);
                                        return res.status(400).json({
                                            code: 400,
                                            message: "failed to save eventMetaInfo.",
                                        });
                                    });
                            })
                            .catch((error) => {
                                console.log("error", error);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to save eventMetaInfo.",
                                });
                            })
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event meta information failed to update.",
                        });
                    })

            } else if (data.STAGE == 4) {
                if (data.TERMS_CONDITIONS) {
                    const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            TERMS_CONDITIONS: data.TERMS_CONDITIONS,
                            IS_DRAFT: data.IS_DRAFT,
                            SOCIAL_FEED: data.SOCIAL_FEED
                        }
                        , { new: true })
                        .then(async (result) => {
                            await eventExtraInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                                .then(async (result) => {
                                    await eventExtraInfo.insertMany(data.EVENT_EXTRA_INFO)
                                        .then((result) => {
                                            mm.executeQueryData(`SELECT * FROM  event_master_details WHERE EVENT_ID=?`, [data.EVENT_ID], supportKey, (error, result) => {
                                                if (error) {
                                                    console.log("error", error)
                                                    res.status(400).json({
                                                        code: 400,
                                                        message: "Failed to updated information."
                                                    });
                                                }
                                                else {
                                                    if (data.IS_DRAFT == false && data.ROLE_ID == 11) {
                                                        if (result.length > 0) {
                                                            res.status(200).json({
                                                                code: 200,
                                                                message: "event information updated successfully."
                                                            });
                                                        }
                                                        else {
                                                            mm.executeQueryData(`INSERT INTO event_master_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, EVENT_CREATED_DATE, EMAIL_ID, IS_DRFAT, CLIENT_ID) VALUES (?,?,?,?,?,?,?,?)`, [data.ORGANISER_ID, data.ORGANISER_NAME, data.EVENT_ID, data.EVENT_NAME, mm.getSystemDate(), 'pranalisuvare0406@gmail.com,pankajvaidya4521@gmail.com', data.IS_DRFAT, 1], supportKey, (error, result) => {
                                                                if (error) {
                                                                    console.log("error", error)
                                                                    res.status(400).json({
                                                                        code: 400,
                                                                        message: "Failed to updated information."
                                                                    });
                                                                }
                                                                else {
                                                                    // mm.sendDynamicEmail(4, result.insertId, supportKey)
                                                                    res.status(200).json({
                                                                        code: 200,
                                                                        message: "event information updated successfully."
                                                                    });
                                                                }
                                                            })
                                                        }
                                                    }
                                                    else {
                                                        res.status(200).json({
                                                            code: 200,
                                                            message: "event information updated successfully."
                                                        });
                                                    }
                                                }
                                            })

                                        })
                                        .catch((error) => {
                                            res.status(400).json({
                                                code: 400,
                                                message: "event extra information failed to update.",
                                            })
                                        })
                                })
                        })
                        .catch((error) => {
                            console.log("error", error);
                            return res.status(400).json({
                                code: 400,
                                message: "event information failed to update.",
                            });
                        })
                }
                else {
                    res.status(400).json({
                        code: 400,
                        message: "Parameters are missing"
                    })
                }
            } else if (data.STAGE == 5) {
                if (data.EXTRA_INFO_ID !== undefined && data.IS_EXTRA_INFO !== undefined) {
                    const eventData = data;
                    // const { DESCRIPTION, TERMS_CONDITIONS, authData, ...rest } = eventData;
                    // const serachData = JSON.stringify(rest);
                    // addTOGlobalData(rest.EVENT_ID, rest.CATEGORY_NAME, serachData, rest.EVENT_NAME);
                    const newEventData = await eventService.findById(data.EVENT_ID).lean()
                    const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
                    
                    const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                    const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = newEventData
                    const searchData = JSON.stringify(data1);
                    const ID = data.EVENT_ID;
                    addTOGlobalData(ID, data.CATEGORY_NAME, searchData, data.EVENT_NAME, isAvailableSchedule);

                    const updatedEvent = await eventService.findByIdAndUpdate(
                        data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            EXTRA_INFO_ID: data.EXTRA_INFO_ID,
                            IS_EXTRA_INFO: data.IS_EXTRA_INFO,
                            IS_DRAFT: data.IS_DRAFT
                        },
                        { new: true }
                    )
                        .then((result) => {

                            res.status(200).json({
                                code: 200,
                                message: "Event information updated successfully."
                            });
                        })
                        .catch((error) => {
                            console.log("error", error);
                            res.status(400).json({
                                code: 400,
                                message: "Event information failed to update."
                            });
                        });
                } else {

                    res.status(400).json({
                        code: 400,
                        message: "EXTRA_INFO_ID and IS_EXTRA_INFO parameters are required for stage 5"
                    });
                }
            } else {
                res.status(400).json({
                    code: 400,
                    message: "Invalid stage.",
                });
            }
        } else {
            res.status(400).json({
                code: 400,
                message: "parameter is missing.",
            });
        }

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.updateEventStatus = async (req, res) => {
    try {
        const { EVENT_ID, EVENT_STATUS, ACTION_DATETIME, REQUESTED_DATETIME, REQUESTED_ID, REMARK, EVENT_NAME, MESSAGE,USER_NAME } = req.body;

        if (!EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "EVENT_ID is required for updating.",
            });
        } else {

            const updatedeventService = await eventService.findByIdAndUpdate(EVENT_ID, { EVENT_STATUS, ACTION_DATETIME, REQUESTED_DATETIME, REQUESTED_ID, REMARK }, { new: true });

            if (!updatedeventService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventService not found.",
                });
            }
            else {
                const activityData = {
                    EVENT_ID: EVENT_ID,
                    EVENT_NAME: EVENT_NAME,
                    VENUE_ID: null,
                    VENUE_NAME: null,
                    SHOW_DATE: null,
                    SHOW_TIME: null,
                    ORGANISER_ID: REQUESTED_ID,
                    ORGANISER_NAME: USER_NAME,
                    CREATED_DATE: mm.getSystemDate(),
                    LOG_TEXT: MESSAGE
                };

                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                await neweventOrganiserMapping.save();
                res.status(200).json({
                    code: 200,
                    message: "eventService information updated successfully.",
                });
            }
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getStatusWiseCount = async (req, res) => {
    try {
        let finalFilter = {}; // default = no filter

        if (req.body.ORGANISER_ID != null) {
            const EVENT_IDs = await eventOrganiserMapping.find(
                { ORGANISER_ID: req.body.ORGANISER_ID, STATUS: true }
            ).distinct("EVENT_ID");

            finalFilter = { _id: { $in: EVENT_IDs } };
        }

        // count by EVENT_STATUS in pivot style
        const statusCounts = await eventService.aggregate([
            { $match: finalFilter },
            {
                $group: {
                    _id: null,
                    APPROVED: { $sum: { $cond: [{ $eq: ["$EVENT_STATUS", "A"] }, 1, 0] } },
                    REJECTED: { $sum: { $cond: [{ $eq: ["$EVENT_STATUS", "R"] }, 1, 0] } },
                    INITIATED: { $sum: { $cond: [{ $eq: ["$EVENT_STATUS", "I"] }, 1, 0] } },
                    PENDING: { $sum: { $cond: [{ $eq: ["$EVENT_STATUS", "P"] }, 1, 0] } },
                    total: { $sum: 1 }
                }
            },
            {
                $project: {
                    _id: 0,
                    total: 1,
                    APPROVED: 1,
                    REJECTED: 1,
                    INITIATED: 1,
                    PENDING: 1
                }
            }
        ]);

        res.status(200).json({
            code: 200,
            message: "Event status statistics fetched successfully.",
            ...statusCounts[0]   // flatten object
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.addEvent = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    try {

        const data = req.body;

        if (data) {
            if (data.STAGE == 0) {

                const existingVenue = await eventService.findOne({ SEQUENCE_NO: data.SEQUENCE_NO });
                if (existingVenue) {
                    return res.status(300).json({
                        code: 300,
                        message: "Sequence number already exists.",
                    });
                }


                data.STAGE = 0;
                const neweventService = new eventService(data);
                const savedeventService = await neweventService.save()

                    .then(async (savedeventService) => {
                        const ID = savedeventService._id.toString();
                        const { DESCRIPTION, ...data1 } = data
                        const serachData = JSON.stringify(data1);
                        addTOGlobalData(ID, data.CATEGORY_NAME, serachData, data.EVENT_NAME, 0);
                        const activityData = {
                            EVENT_ID: savedeventService._id,
                            EVENT_NAME: req.body.EVENT_NAME,
                            VENUE_ID: req.body.VENUE_ID,
                            VENUE_NAME: req.body.VENUE_NAME,
                            SHOW_DATE: req.body.SHOW_DATE,
                            SHOW_TIME: req.body.SHOW_TIME,
                            ORGANISER_ID: req.body.USER_ID,
                            ORGANISER_NAME: req.body.USER_NAME,
                            CREATED_DATE: mm.getSystemDate(),
                            LOG_TEXT: `New event ${req.body.EVENT_NAME} was created by ${req.body.USER_NAME}`
                        };

                        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                        await neweventOrganiserMapping.save();
                        res.status(200).json({
                            code: 200,
                            ID: savedeventService._id,
                            message: "eventService information saved successfully.",
                            CATEGORY_ID: savedeventService.CATEGORY_ID
                        });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        res.status(400).json({
                            code: 400,
                            message: "Failed to save eventService.",
                        });
                    });

            } else if (data.STAGE == 1) {
                if (data.EVENT_ID) {
                    const deleteCast = await eventCastMapping.deleteMany({ EVENT_ID: data.EVENT_ID })
                        .then(async (result) => {
                            const savedCastData = await eventCastMapping.insertMany(data.EVEN_CAST_MAPPING)
                                .then((result) => {
                                    const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID, { STAGE: data.STAGE }, { new: true })
                                        .then((result) => {
                                            
                                            res.status(200).json({
                                                code: 200,
                                                message: "eventCastMapping information saved successfully."
                                            });
                                        }
                                        )
                                        .catch((error) => {
                                            console.log("error", error);
                                            return res.status(400).json({
                                                code: 400,
                                                message: "failed to update event.",
                                            });
                                        });
                                })
                                .catch((error) => {
                                    console.log("error", error);
                                    res.status(400).json({
                                        code: 400,
                                        message: "Failed to save eventCastMapping.",
                                    });
                                });
                        })
                        .catch((error) => {
                            console.log("error", error);
                            return res.status(400).json({
                                code: 400,
                                message: "Failed to delete event cast.",
                            });
                        });


                } else {
                    res.status(400).json({
                        code: 400,
                        message: "EVENT_ID is missing"
                    })
                }

            } else if (data.STAGE == 2) {
                if (data.EVENT_ID) {
                    const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            EVENT_IMAGE: data.EVENT_IMAGE,
                            BANNER_IMAGE: data.BANNER_IMAGE,
                            TRAILER_URL: JSON.stringify(data.TRAILER_URL),
                            PHOTO_GALLERY: data.PHOTO_GALLERY
                        }, { new: true })
                        .then((result) => {
                            const EVENTSDATA = eventService.findById(data.EVENT_ID)
                                .lean()
                                .then((result) => {
                                    const Rid = result._id.toString();
                                    const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = result
                                    const serachData = JSON.stringify(data1);
                                    addTOGlobalData(Rid, data.CATEGORY_NAME, serachData, result.EVENT_NAME, 0);
                                })
                                .catch((error) => {
                                    console.log("error", error);
                                    return res.status(400).json({
                                        code: 400,
                                        message: "failed to update event.",
                                    });
                                });
                            res.status(200).json({
                                code: 200,
                                message: "eventCastMapping information saved successfully."
                            });
                        })
                        .catch((error) => {
                            console.log("error", error);
                            return res.status(400).json({
                                code: 400,
                                message: "failed to update event.",
                            });
                        });
                } else {
                    res.status(400).json({
                        code: 400,
                        message: "EVENT_ID is missing"
                    })
                }
            } else if (data.STAGE == 3) {
                if (data.EVENT_ID) {
                    const deletMeta = await eventMetaInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                        .then(async (result) => {
                            
                            const newMetaData = new eventMetaInfo(data);
                            const savedMetaData = await newMetaData.save()
                                .then((result) => {
                                    
                                    const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID,
                                        { STAGE: data.STAGE },
                                        { new: true }
                                    )
                                        .then((result) => {
                                            
                                            res.status(200).json({
                                                code: 200,
                                                message: "eventMetaInfo information saved successfully.",
                                                CATEGORY_ID: result.CATEGORY_ID
                                            });
                                        })
                                        .catch((error) => {
                                            console.log("error", error);
                                            return res.status(400).json({
                                                code: 400,
                                                message: "failed to update event.",
                                            });
                                        });
                                })
                                .catch((error) => {
                                    console.log("error", error);
                                    res.status(400).json({
                                        code: 400,
                                        message: "Failed to save eventMetaInfo.",
                                    });
                                });
                        }).catch((error) => {
                            console.log("error", error);
                            res.status(400).json({
                                code: 400,
                                message: "event meta information failed to update.",
                            });
                        }
                        )
                } else {
                    res.status(400).json({
                        code: 400,
                        message: "EVENT_ID is missing"
                    })
                }
            } else if (data.STAGE == 4) {
                if (data.EVENT_ID) {

                    const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            IS_DRAFT: data.IS_DRAFT,
                            TERMS_CONDITIONS: data.TERMS_CONDITIONS,
                            SOCIAL_FEED: data.SOCIAL_FEED,
                        }
                        , { new: true })
                        .then(async (result) => {
                            if (data.EVENT_EXTRA_INFO) {
                                await eventExtraInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                                    .then(async (result) => {
                                        await eventExtraInfo.insertMany(data.EVENT_EXTRA_INFO)
                                            .then((result) => {
                                                if (data.IS_DRAFT == false && data.ROLE_ID == 11) {
                                                    mm.executeQueryData(`INSERT INTO event_master_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, EVENT_CREATED_DATE, EMAIL_ID, IS_DRFAT, CLIENT_ID) VALUES (?,?,?,?,?,?,?,?)`, [data.ORGANISER_ID, data.ORGANISER_NAME, data.EVENT_ID, data.EVENT_NAME, mm.getSystemDate(), 'digambar.patil@gttdata.ai,amit.shinde@gttdata.ai', data.IS_DRFAT, 1], supportKey, (error, result) => {
                                                        if (error) {
                                                            console.log("error", error)
                                                            res.status(400).json({
                                                                code: 400,
                                                                message: "Failed to updated information."
                                                            });
                                                        }
                                                        else {
                                                            // mm.sendDynamicEmail(4, result.insertId, supportKey)
                                                            res.status(200).json({
                                                                code: 200,
                                                                message: "event information updated successfully."
                                                            });
                                                        }
                                                    })
                                                }
                                                else {
                                                    res.status(200).json({
                                                        code: 200,
                                                        message: "event information saved successfully."
                                                    });
                                                }

                                            })
                                            .catch((error) => {
                                                console.log("error", error);
                                                return res.status(400).json({
                                                    code: 400,
                                                    message: "fail to save event information.",
                                                });
                                            })
                                    })
                                    .catch((error) => {
                                        console.log("error", error);
                                        return res.status(400).json({
                                            code: 400,
                                            message: "fail to save event informations.",
                                        });
                                    })
                            } else {
                                res.status(200).json({
                                    code: 200,
                                    message: "event information saved successfully."
                                });
                            }
                        })
                        .catch((error) => {
                            console.log("error", error);
                            return res.status(400).json({
                                code: 400,
                                message: "eventService not found.",
                            });
                        });
                } else {
                    res.status(400).json({
                        code: 400,
                        message: "EVENT_ID is missing"
                    })
                }
            } else if (data.STAGE == 5) {

                if (data.EXTRA_INFO_ID !== undefined && data.IS_EXTRA_INFO !== undefined) {
                    const eventData = await eventService.findById(data.EVENT_ID)
                        .lean();

                    const { DESCRIPTION, TERMS_CONDITIONS, authData, ...rest } = eventData;
                    const serachData = JSON.stringify(rest);
                    addTOGlobalData(data.EVENT_ID, rest.CATEGORY_NAME, serachData, rest.EVENT_NAME, 0);

                    const updatedEvent = await eventService.findByIdAndUpdate(
                        data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            EXTRA_INFO_ID: data.EXTRA_INFO_ID,
                            IS_EXTRA_INFO: data.IS_EXTRA_INFO,
                            IS_DRAFT: data.IS_DRAFT
                        },
                        { new: true }
                    )
                        .then((result) => {

                            res.status(200).json({
                                code: 200,
                                message: "Event information updated successfully."
                            });
                        })
                        .catch((error) => {
                            console.log("error", error);
                            res.status(400).json({
                                code: 400,
                                message: "Event information failed to update."
                            });
                        });
                } else {

                    res.status(400).json({
                        code: 400,
                        message: "EXTRA_INFO_ID and IS_EXTRA_INFO parameters are required for stage 5"
                    });
                }
            }
        } else {
            res.status(400).json({
                code: 400,
                message: "Invalid data.",
            });
        }

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.copyEvent = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    const { EVENT_ID, ROLE_ID } = req.body;
    try {
        if (!EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "Event ID is required."
            });
        }

        const event = await eventService.findById(EVENT_ID);
        if (!event) {
            return res.status(400).json({
                code: 400,
                message: "Event not found."
            });
        }
        const eventObj = event.toObject();
        delete eventObj._id;
        const lastEventWithSeq = await eventService.findOne({}).sort({ SEQUENCE_NO: -1 }).lean();
        const lastSequenceNo = lastEventWithSeq?.SEQUENCE_NO || 0;

        eventObj.SEQUENCE_NO = lastSequenceNo + 1;
        eventObj.EVENT_STATUS = 'I';
        eventObj.createdAt = new Date();
        eventObj.updatedAt = new Date();
        const newEvent = new eventService(eventObj);
        const savedEvent = await newEvent.save();
        if (!savedEvent) {
            console.log("Failed to save event");
            return res.status(400).json({
                code: 400,
                message: "Failed to save event."
            });
        }

        const metaInfo = await eventMetaInfo.findOne({ EVENT_ID: EVENT_ID });
        
        if (metaInfo) {
            try {
                const metaObj = metaInfo.toObject();
                delete metaObj._id;
                metaObj.EVENT_ID = savedEvent._id;
                metaObj.CREATED_MODIFIED_DATETIME = mm.getSystemDate();
                metaObj.createdAt = new Date();
                metaObj.updatedAt = new Date();
                
                const newMetaInfo = new eventMetaInfo(metaObj);
                await newMetaInfo.save();
            } catch (error) {
                console.log("Error saving metaInfo:", error);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to save metaInfo.",
                })
            }
        }

        const castInfo = await eventCastMapping.findOne({ EVENT_ID: EVENT_ID });
        if (castInfo) {
            try {
                const castObj = castInfo.toObject();
                delete castObj._id;
                castObj.createdAt = new Date();
                castObj.updatedAt = new Date();
                castObj.EVENT_ID = savedEvent._id;
                const newCastInfo = new eventCastMapping(castObj);
                await newCastInfo.save();
            } catch (error) {
                console.log("Error saving castInfo:", error);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to save castInfo.",
                })
            }
        }

        const extraInfo = await eventExtraInfo.findOne({ EVENT_ID: EVENT_ID });
        if (extraInfo) {
            try {
                const extraObj = extraInfo.toObject();
                delete extraObj._id;
                extraObj.EVENT_ID = savedEvent._id;
                extraObj.CREATED_MODIFIED_DATETIME = mm.getSystemDate();
                extraObj.createdAt = new Date();
                extraObj.updatedAt = new Date();
                const newExtraInfo = new eventExtraInfo(extraObj);
                await newExtraInfo.save();
            } catch (error) {
                console.log("Error saving extraInfo:", error);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to save extraInfo.",
                })
            }
        }
        const activityData = {
            EVENT_ID: event._id,
            EVENT_NAME: event.EVENT_NAME,
            ORGANISER_ID: req.body.USER_ID,
            ORGANISER_NAME: req.body.USER_NAME,
            CREATED_DATE: mm.getSystemDate(),
            LOG_TEXT: `Event ${event.EVENT_NAME} was copied by ${req.body.USER_NAME}`
        };

        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
        await neweventOrganiserMapping.save();
        if (ROLE_ID == 11) {
            mm.executeQueryData(`INSERT INTO event_master_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, EVENT_CREATED_DATE, EMAIL_ID, CLIENT_ID) VALUES (?,?,?,?,?,?,?)`, [eventObj.ORGANISER_ID, eventObj.ORGANISER_NAME, savedEvent._id.toString(), eventObj.EVENT_NAME, mm.getSystemDate(), 'digambar.patil@gttdata.ai,amit.shinde@gttdata.ai', 1], supportKey, (error, result) => {
                if (error) {
                    console.log("error", error)
                    res.status(400).json({
                        code: 400,
                        message: "Failed to updated information."
                    });
                }
                else {
                    // mm.sendDynamicEmail(4, result.insertId, supportKey)
                    return res.status(200).json({
                        code: 200,
                        message: "Event copied successfully.",
                        NEW_EVENT_ID: savedEvent._id
                    });
                }
            })
        }
        else {
            return res.status(200).json({
                code: 200,
                message: "Event copied successfully.",
                NEW_EVENT_ID: savedEvent._id
            });
        }



    } catch (error) {
        console.log("Main catch error:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message,
        });
    }
};

exports.getNewEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "",
            sortValue = "",
            searchValue = "",
            filter = {},
            searchFields = [],
            ROLE_ID = null
        } = req.body;

        const sortField = sortKey && sortKey.trim() !== "" ? sortKey : "_id";
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        const safePageSize = parseInt(pageSize) > 0 ? parseInt(pageSize) : 0;
        const safePageIndex = pageIndex < 1 ? 1 : pageIndex;
        const skip = (safePageIndex - 1) * safePageSize;

        let finalFilter = filter;

        if (req.body.ORGANISER_ID != null) {
            const EVENT_IDs = await eventOrganiserMapping.find(
                { ORGANISER_ID: req.body.ORGANISER_ID, STATUS: true }
            ).distinct("EVENT_ID");

            finalFilter = { _id: { $in: EVENT_IDs } };
        }
        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            finalFilter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventService.countDocuments(finalFilter);

        const data = await eventService.find(finalFilter)
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(safePageSize);

        const eventIds = data.map(event => event._id);

        const schedulerFilter = {
            EVENT_ID: { $in: eventIds },
            IS_DRAFT: true
        };

        if (ROLE_ID === 11) {
            schedulerFilter.USER_TYPE = req.body.USER_TYPE;
            schedulerFilter.USER_ID = req.body.USER_ID;
            //schedulerFilter.ORGANISER_ID = req.body.ORGANISER_ID;
        }

        const schedulers = await eventSchedule.find(schedulerFilter, { EVENT_ID: 1 });

        const eventIdWithSchedulerSet = new Set(
            schedulers.map(s => s.EVENT_ID.toString())
        );

        // Add IS_DRAFT_EVENT_FOUND field to each event
        const enrichedData = data.map(event => ({
            ...event._doc,
            IS_DRAFT_EVENT_FOUND: eventIdWithSchedulerSet.has(event._id.toString()) ? 1 : 0
        }));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data: enrichedData,
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "",
            sortValue = "",
            searchValue = "",
            filter = {},
            searchFields = [],
            ORGANISER_ID = null
        } = req.body;

        const sortField = sortKey && sortKey.trim() !== "" ? sortKey : "_id";
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        // ✅ fallback if pageIndex or pageSize <= 0
        const safePageIndex = pageIndex > 0 ? pageIndex : 1;
        const safePageSize = pageSize > 0 ? pageSize : 10;
        const skip = (safePageIndex - 1) * safePageSize;

        let finalFilter = { ...filter };

        if (ORGANISER_ID) {
            const events = await eventOrganiserMapping
                .find({ ORGANISER_ID: parseInt(ORGANISER_ID), STATUS: true })
                .lean()
                .select("EVENT_ID");

            if (events.length > 0) {
                const eventIds = events.map(e => e.EVENT_ID.toString());

                finalFilter = {
                    ...finalFilter,
                    _id: { $in: eventIds }
                };
            } else {
                return res.status(200).json({
                    code: 200,
                    message: "success",
                    count: 0,
                    data: [],
                });
            }
        }

        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            finalFilter = { $and: [finalFilter, searchFilter] };
        }

        const totalCount = await eventService.countDocuments(finalFilter);

        const data = await eventService.find(finalFilter)
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(parseInt(safePageSize));

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};


exports.updateEvent = async (req, res) => {
    try {
        var supportKey = req.headers['supportkey'];
        const data = req.body;
        

        if (data.EVENT_ID) {
            if (data.STAGE == 0) {
                const existingVenue = await eventService.findOne({ SEQUENCE_NO: data.SEQUENCE_NO, _id: { $ne: data.EVENT_ID } });
                if (existingVenue) {
                    return res.status(300).json({
                        code: 300,
                        message: "Sequence number already exists.",
                    });
                }

                const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID, data)
                    .then(async (result) => {
                        const newEventData = await eventService.findById(data.EVENT_ID).lean()
                        const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
						
                        const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                        const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = newEventData
                        var searchData = JSON.stringify(data1);
                        const ID = data.EVENT_ID;
                        addTOGlobalData(ID, data.CATEGORY_NAME, searchData, data.EVENT_NAME, isAvailableSchedule);
                        const activityData = {
                            EVENT_ID: req.body.EVENT_ID,
                            EVENT_NAME: req.body.EVENT_NAME,
                            VENUE_ID: req.body.VENUE_ID,
                            VENUE_NAME: req.body.VENUE_NAME,
                            SHOW_DATE: req.body.SHOW_DATE,
                            SHOW_TIME: req.body.SHOW_TIME,
                            ORGANISER_ID: req.body.USER_ID,
                            ORGANISER_NAME: req.body.USER_NAME,
                            CREATED_DATE: mm.getSystemDate(),
                            LOG_TEXT: `Details of event ${req.body.EVENT_NAME} were modified by ${req.body.USER_NAME}.`
                        };

                        const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                        await neweventOrganiserMapping.save();
                        res.status(200).json({
                            code: 200,
                            message: "event information updated successfully."
                        });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event information failed to update.",
                        });
                    })
            } else if (data.STAGE == 1) {
                const deleteCast = await eventCastMapping.deleteMany({ EVENT_ID: data.EVENT_ID })
                    .then(async (result) => {
                        // const newCastData = new eventCastMapping(data);
                        const savedCastData = await eventCastMapping.insertMany(data.EVEN_CAST_MAPPING)
                            .then((result) => {
                                const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID, { STAGE: data.STAGE }, { new: true })
                                    .then((result) => {
                                        
                                        res.status(200).json({
                                            code: 200,
                                            message: "eventCastMapping information saved successfully."
                                        });
                                    }
                                    )
                                    .catch((error) => {
                                        console.log("error", error);
                                        return res.status(400).json({
                                            code: 400,
                                            message: "failed to update event cast.",
                                        });
                                    });
                            }).catch((error) => {
                                console.log("error", error);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to update event cast.",
                                });
                            });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: " failed to update event cast.",
                        });
                    })
            } else if (data.STAGE == 2) {

                const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID,
                    {
                        STAGE: data.STAGE,
                        EVENT_IMAGE: data.EVENT_IMAGE,
                        BANNER_IMAGE: data.BANNER_IMAGE,
                        TRAILER_URL: JSON.stringify(data.TRAILER_URL),
                        PHOTO_GALLERY: data.PHOTO_GALLERY
                    })

                    .then((result) => {
                        const eventData = eventService.findById(data.EVENT_ID)
                            .lean()
                            .then(async (result) => {
                                const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = result
                                const serachData = JSON.stringify(data1);
                                const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
                                const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                                
                                addTOGlobalData(data.EVENT_ID, data.CATEGORY_NAME, serachData, result.EVENT_NAME, isAvailableSchedule);

                                res.status(200).json({
                                    code: 200,
                                    message: "event information updated successfully."
                                });
                            })
                            .catch((error) => {
                                console.log("error", error);
                            });
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event information failed to update.",
                        });
                    })

            } else if (data.STAGE == 3) {
                const deletMeta = await eventMetaInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                    .then(async (result) => {
                        
                        const newMetaData = new eventMetaInfo(data);
                        const savedMetaData = await newMetaData.save()

                            .then((result) => {
                                
                                const updatedEvent = eventService.findByIdAndUpdate(data.EVENT_ID,
                                    { STAGE: data.STAGE },
                                    { new: true }
                                )
                                    .then((result) => {
                                        
                                        res.status(200).json({
                                            code: 200,
                                            message: "eventMetaInfo information saved successfully."
                                        });
                                    })
                                    .catch((error) => {
                                        console.log("error", error);
                                        return res.status(400).json({
                                            code: 400,
                                            message: "failed to save eventMetaInfo.",
                                        });
                                    });
                            })
                            .catch((error) => {
                                console.log("error", error);
                                return res.status(400).json({
                                    code: 400,
                                    message: "Failed to save eventMetaInfo.",
                                });
                            })
                    })
                    .catch((error) => {
                        console.log("error", error);
                        return res.status(400).json({
                            code: 400,
                            message: "event meta information failed to update.",
                        });
                    })

            } else if (data.STAGE == 4) {
                if (data.TERMS_CONDITIONS) {
                    const updatedEvent = await eventService.findByIdAndUpdate(data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            TERMS_CONDITIONS: data.TERMS_CONDITIONS,
                            IS_DRAFT: data.IS_DRAFT,
                            SOCIAL_FEED: data.SOCIAL_FEED
                        }
                        , { new: true })
                        .then(async (result) => {
                            await eventExtraInfo.deleteMany({ EVENT_ID: data.EVENT_ID })
                                .then(async (result) => {
                                    await eventExtraInfo.insertMany(data.EVENT_EXTRA_INFO)
                                        .then((result) => {
                                            mm.executeQueryData(`SELECT * FROM  event_master_details WHERE EVENT_ID=?`, [data.EVENT_ID], supportKey, (error, result) => {
                                                if (error) {
                                                    console.log("error", error)
                                                    res.status(400).json({
                                                        code: 400,
                                                        message: "Failed to updated information."
                                                    });
                                                }
                                                else {
                                                    if (data.IS_DRAFT == false && data.ROLE_ID == 11) {
                                                        if (result.length > 0) {
                                                            res.status(200).json({
                                                                code: 200,
                                                                message: "event information updated successfully."
                                                            });
                                                        }
                                                        else {
                                                            mm.executeQueryData(`INSERT INTO event_master_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, EVENT_CREATED_DATE, EMAIL_ID, IS_DRFAT, CLIENT_ID) VALUES (?,?,?,?,?,?,?,?)`, [data.ORGANISER_ID, data.ORGANISER_NAME, data.EVENT_ID, data.EVENT_NAME, mm.getSystemDate(), 'pranalisuvare0406@gmail.com,pankajvaidya4521@gmail.com', data.IS_DRFAT, 1], supportKey, (error, result) => {
                                                                if (error) {
                                                                    console.log("error", error)
                                                                    res.status(400).json({
                                                                        code: 400,
                                                                        message: "Failed to updated information."
                                                                    });
                                                                }
                                                                else {
                                                                    // mm.sendDynamicEmail(4, result.insertId, supportKey)
                                                                    res.status(200).json({
                                                                        code: 200,
                                                                        message: "event information updated successfully."
                                                                    });
                                                                }
                                                            })
                                                        }
                                                    }
                                                    else {
                                                        res.status(200).json({
                                                            code: 200,
                                                            message: "event information updated successfully."
                                                        });
                                                    }
                                                }
                                            })

                                        })
                                        .catch((error) => {
                                            res.status(400).json({
                                                code: 400,
                                                message: "event extra information failed to update.",
                                            })
                                        })
                                })
                        })
                        .catch((error) => {
                            console.log("error", error);
                            return res.status(400).json({
                                code: 400,
                                message: "event information failed to update.",
                            });
                        })
                }
                else {
                    res.status(400).json({
                        code: 400,
                        message: "Parameters are missing"
                    })
                }
            } else if (data.STAGE == 5) {
                if (data.EXTRA_INFO_ID !== undefined && data.IS_EXTRA_INFO !== undefined) {
                    const eventData = data;
                    // const { DESCRIPTION, TERMS_CONDITIONS, authData, ...rest } = eventData;
                    // const serachData = JSON.stringify(rest);
                    // addTOGlobalData(rest.EVENT_ID, rest.CATEGORY_NAME, serachData, rest.EVENT_NAME);
                    const newEventData = await eventService.findById(data.EVENT_ID).lean()
                    const ScheduledEvent = await eventScheduleDetails.find({ EVENT_ID: new mongoose.Types.ObjectId(data.EVENT_ID), BOOKING_STATUS: "S" });
                    
                    const isAvailableSchedule = (ScheduledEvent.length === 1 && ScheduledEvent[0].PUBLISH_FOR_GUEST === true) ? 0 : (ScheduledEvent.length > 1 ? 1 : 1);
                    const { DESCRIPTION, TERMS_CONDITIONS, ...data1 } = newEventData
                    const searchData = JSON.stringify(data1);
                    const ID = data.EVENT_ID;
                    addTOGlobalData(ID, data.CATEGORY_NAME, searchData, data.EVENT_NAME, isAvailableSchedule);

                    const updatedEvent = await eventService.findByIdAndUpdate(
                        data.EVENT_ID,
                        {
                            STAGE: data.STAGE,
                            EXTRA_INFO_ID: data.EXTRA_INFO_ID,
                            IS_EXTRA_INFO: data.IS_EXTRA_INFO,
                            IS_DRAFT: data.IS_DRAFT
                        },
                        { new: true }
                    )
                        .then((result) => {

                            res.status(200).json({
                                code: 200,
                                message: "Event information updated successfully."
                            });
                        })
                        .catch((error) => {
                            console.log("error", error);
                            res.status(400).json({
                                code: 400,
                                message: "Event information failed to update."
                            });
                        });
                } else {

                    res.status(400).json({
                        code: 400,
                        message: "EXTRA_INFO_ID and IS_EXTRA_INFO parameters are required for stage 5"
                    });
                }
            } else {
                res.status(400).json({
                    code: 400,
                    message: "Invalid stage.",
                });
            }
        } else {
            res.status(400).json({
                code: 400,
                message: "parameter is missing.",
            });
        }

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};
