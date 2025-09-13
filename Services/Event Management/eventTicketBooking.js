const eventSchedule = require("../../models/eventSchedule");
const eventScheduleDetailsService = require("../../models/eventScheduleDetails")
const mm = require('../../utilities/globalModule');
const venueMaster = require("../../models/venue");
const mongoose = require('mongoose');
const eventService = require("../../models/event");
const path = require('path');
const eventScheduleDetails = require("../../models/eventScheduleDetails");
const event = require("../../models/event");
const AWS = require('aws-sdk');
const scheduledEventSubscriptionPlanService = require('../../models/scheduledEventSubscriptionPlan');
const async = require('async');
const eventOrganiserActivityLogService = require('../../models/eventOrganiserActivityLog');
const eventOrganiserMapping = require('../../models/eventOrganiserMapping');

const applicationkey = process.env.APPLICATION_KEY;
const logger = require("../../utilities/logger");
const { log } = require("../../utilities/logger1");

const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION,
});

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventTicketBooking = new eventTicketBooking(data);

        const savedeventTicketBooking = await neweventTicketBooking.save();
        if (!savedeventTicketBooking) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventTicketBooking.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventTicketBooking information saved successfully."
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

            const updatedeventTicketBooking = await eventTicketBooking.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventTicketBooking) {
                return res.status(404).json({
                    code: 404,
                    message: "eventTicketBooking not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventTicketBooking information updated successfully.",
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

function updateGlobalData(EVENT_ID, CITY_NAMES) {
    if (EVENT_ID && CITY_NAMES) {
        mm.executeQueryData("UPDATE global_search_data SET CITY = ? WHERE GLOBAL_ID = ?", [CITY_NAMES, EVENT_ID], "123456789", (error, results) => {
            if (error) {
                console.log(error);
            }
            else {
                console.log("added to global search data");
            }
        })
    }
}

exports.getScheduledEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            PLAN_ID,
            CATEGORY_ID

        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Prepare exclusion filter from subscription_scope_mapping
        mm.executeQueryData(
            "SELECT ENTITY_ID FROM subscription_scope_mapping WHERE PLAN_ID = ? AND ENTITY_TYPE = ?",
            [PLAN_ID, "E"],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching ENTITY_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while fetching ENTITY_ID.",
                        error: err.message
                    });
                }

                const excludedIds = result.map(item => item.ENTITY_ID);
                const baseMatchFilter = excludedIds.length > 0
                    ? {
                        EVENT_DETAILS_ID: {
                            $nin: excludedIds.map(id => new mongoose.Types.ObjectId(id))
                        }
                    }
                    : {};

                // Aggregation pipeline
                const pipeline = [
                    { $match: baseMatchFilter },

                    {
                        $lookup: {
                            from: 'eventscheduledetails',
                            localField: 'EVENT_DETAILS_ID',
                            foreignField: '_id',
                            as: 'eventDetails'
                        }
                    },
                    { $unwind: "$eventDetails" },

                    {
                        $lookup: {
                            from: 'eventmasters',
                            localField: 'eventDetails.EVENT_ID',
                            foreignField: '_id',
                            as: 'eventMaster'
                        }
                    },
                    { $unwind: "$eventMaster" },

                    {
                        $lookup: {
                            from: 'venuemasters',
                            let: { venueIdStr: '$eventDetails.VENUE_ID' },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: [
                                                { $toString: '$_id' },
                                                '$$venueIdStr'
                                            ]
                                        }
                                    }
                                }
                            ],
                            as: 'venueMaster'
                        }
                    },
                    { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },

                    {
                        $project: {
                            _id: 1,
                            EVENT_DETAILS_ID: 1,
                            EVENT_ID: "$eventDetails.EVENT_ID",
                            EVENT_NAME: "$eventMaster.EVENT_NAME",
                            EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                            CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                            CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                            VENUE_ID: "$eventDetails.VENUE_ID",
                            VENUE_NAME: "$venueMaster.VENUE_NAME",
                            VENUE_CITY: "$eventDetails.VENUE_CITY",
                            SHOW_DATE: "$eventDetails.SHOW_DATE",
                            SHOW_TIME: "$eventDetails.SHOW_TIME"
                        }
                    },
                    ...(CATEGORY_ID
                        ? [{
                            $match: {
                                CATEGORY_ID: CATEGORY_ID
                            }
                        }]
                        : []),
                    // ✅ Search applied after projecting search fields
                    ...(searchValue && searchFields.length > 0
                        ? [{
                            $match: {
                                $or: searchFields.map(field => ({
                                    [field]: { $regex: searchValue, $options: "i" }
                                }))
                            }
                        }]
                        : []
                    ),

                    { $sort: { [sortKey]: sortOrder } },
                    { $skip: skip },
                    { $limit: parseInt(pageSize) }
                ];

                // Clone pipeline to compute count without pagination
                const countPipeline = pipeline.filter(stage =>
                    !('$skip' in stage) && !('$limit' in stage) && !('$sort' in stage)
                );

                const [data, countData] = await Promise.all([
                    eventTicketBooking.aggregate(pipeline),
                    eventTicketBooking.aggregate(countPipeline)
                ]);

                res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: countData.length,
                    data: data
                });
            }
        );
    } catch (error) {
        console.error("Error in getScheduledEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.getManagedEventsTOSubscription = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            PLAN_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        mm.executeQueryData(
            "SELECT ENTITY_ID, STATUS FROM subscription_scope_mapping WHERE PLAN_ID = ? AND ENTITY_TYPE = ?",
            [PLAN_ID, "E"],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching ENTITY_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Something went wrong while fetching ENTITY_ID.",
                        error: err.message
                    });
                }

                const includedIds = result.map(item => item.ENTITY_ID);
                const statusMap = {};
                result.forEach(item => {
                    statusMap[item.ENTITY_ID] = item.STATUS;
                });

                // Early return if no includedIds
                if (!includedIds.length) {
                    return res.status(200).json({
                        code: 200,
                        message: "No events found for this plan.",
                        count: 0,
                        data: []
                    });
                }

                const baseMatch = {
                    EVENT_DETAILS_ID: {
                        $in: includedIds.map(id => new mongoose.Types.ObjectId(id))
                    }
                };

                // Aggregation pipeline
                const pipeline = [
                    { $match: baseMatch },

                    {
                        $lookup: {
                            from: 'eventscheduledetails',
                            localField: 'EVENT_DETAILS_ID',
                            foreignField: '_id',
                            as: 'eventDetails'
                        }
                    },
                    { $unwind: "$eventDetails" },

                    {
                        $lookup: {
                            from: 'eventmasters',
                            localField: 'eventDetails.EVENT_ID',
                            foreignField: '_id',
                            as: 'eventMaster'
                        }
                    },
                    { $unwind: "$eventMaster" },

                    {
                        $lookup: {
                            from: 'venuemasters',
                            let: { venueIdStr: '$eventDetails.VENUE_ID' },
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $eq: [
                                                { $toString: '$_id' },
                                                '$$venueIdStr'
                                            ]
                                        }
                                    }
                                }
                            ],
                            as: 'venueMaster'
                        }
                    },
                    { $unwind: { path: "$venueMaster", preserveNullAndEmptyArrays: true } },

                    {
                        $project: {
                            _id: 1,
                            EVENT_DETAILS_ID: 1,
                            EVENT_ID: "$eventDetails.EVENT_ID",
                            EVENT_NAME: "$eventMaster.EVENT_NAME",
                            EVENT_IMAGE: "$eventMaster.EVENT_IMAGE",
                            CATEGORY_ID: "$eventMaster.CATEGORY_ID",
                            CATEGORY_NAME: "$eventMaster.CATEGORY_NAME",
                            VENUE_ID: "$eventDetails.VENUE_ID",
                            VENUE_NAME: "$venueMaster.VENUE_NAME",
                            VENUE_CITY: "$eventDetails.VENUE_CITY",
                            SHOW_DATE: "$eventDetails.SHOW_DATE",
                            SHOW_TIME: "$eventDetails.SHOW_TIME"
                        }
                    },
                    ...(CATEGORY_ID
                        ? [{
                            $match: {
                                CATEGORY_ID: CATEGORY_ID
                            }
                        }]
                        : []),
                    ...(searchValue && searchFields.length
                        ? [
                            {
                                $match: {
                                    $or: searchFields.map(field => ({
                                        [field]: { $regex: searchValue, $options: "i" }
                                    }))
                                }
                            }
                        ]
                        : []),

                    { $sort: { [sortKey]: sortOrder } },
                    { $skip: skip },
                    { $limit: parseInt(pageSize) }
                ];

                // Count pipeline (without pagination stages)
                const countPipeline = pipeline.filter(
                    stage => !('$skip' in stage) && !('$limit' in stage) && !('$sort' in stage)
                );

                const [data, countData] = await Promise.all([
                    eventTicketBooking.aggregate(pipeline),
                    eventTicketBooking.aggregate(countPipeline)
                ]);

                // Enrich with status
                const enrichedData = data.map(event => {
                    const status = statusMap[event.EVENT_DETAILS_ID?.toString()] || null;
                    return {
                        ...event,
                        STATUS: status
                    };
                });

                res.status(200).json({
                    code: 200,
                    message: "Success",
                    count: countData.length,
                    data: enrichedData
                });
            }
        );
    } catch (error) {
        console.error("Error in getManagedEventsTOSubscription:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};

exports.getAdminSchedules = async (req, res) => {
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
        // Handle SHOW_DATE range filtering
        if (filter.SHOW_DATE_FROM && filter.SHOW_DATE_TO) {
            const from = new Date(filter.SHOW_DATE_FROM);
            const to = new Date(filter.SHOW_DATE_TO);
            scheduleFilter.SHOW_DATE = {
                $gte: from.toISOString().split("T")[0],
                $lte: to.toISOString().split("T")[0]
            };
            delete eventFilter.SHOW_DATE_FROM;
            delete eventFilter.SHOW_DATE_TO;
        }


        if (cityId) {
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

        const matchingEventIds = await eventScheduleDetailsService.find(scheduleFilter).distinct("EVENT_ID");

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

        const events = await eventService.find(eventFilter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize))
            .lean();

        const pagedEventIds = events.map(event => event._id);

        const scheduleQuery = {
            EVENT_ID: { $in: pagedEventIds },
            ...scheduleFilter
        };

        const allSchedules = await eventScheduleDetailsService.find(scheduleQuery)
            .sort({ SHOW_DATE: 1, SHOW_TIME: 1 })
            .lean();

        const latestSchedulesMap = {};
        const scheduleDateRangeMap = {};

        for (const sched of allSchedules) {
            const eid = sched.EVENT_ID.toString();
            const showDate = new Date(sched.SHOW_DATE);

            if (!latestSchedulesMap[eid]) {
                // latestSchedulesMap[eid] = {
                //     _id: sched._id,
                //     SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                //     BOOKING_STATUS: sched.BOOKING_STATUS,
                //     SHOW_DATE: sched.SHOW_DATE,
                //     SHOW_TIME: sched.SHOW_TIME,
                //     VENUE_CITY_ID: sched.VENUE_CITY_ID
                // };
                latestSchedulesMap[eid] = {
                    _id: sched._id,
                    SCHEDULE_EVENT_ID: sched.SCHEDULE_EVENT_ID,
                    BOOKING_STATUS: sched.BOOKING_STATUS,
                    SHOW_DATE: sched.SHOW_DATE,
                    SHOW_TIME: sched.SHOW_TIME,
                    VENUE_CITY_ID: sched.VENUE_CITY_ID,
                    BOOKING_DATE_START: sched.BOOKING_DATE_START,
                    BOOKING_DATE_END: sched.BOOKING_DATE_END,
                    CHECK_DATE_START: sched.CHECK_DATE_START,
                    EARLY_ACCESS_DATE: sched.EARLY_ACCESS_DATE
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
                BANNER_IMAGE: event.BANNER_IMAGE,
                CATEGORY_NAME: event.CATEGORY_NAME,
                CATEGORY_ID: event.CATEGORY_ID,
                EVENT_IMAGE: event.EVENT_IMAGE,
                EVENT_NAME: event.EVENT_NAME,
                EVENT_SLUG: event.EVENT_SLUG,
                EVENT_SHORT_CODE: event.SHORT_CODE,
                GENRE_NAMES: event.GENRE_NAMES,
                LANGUAGE_NAMES: event.LANGUAGE_NAMES,
                SUB_CATEGORY_NAME: event.SUB_CATEGORY_NAME,
                TAGS_NAMES: event.TAGS_NAMES,
                AGE_GROUP: event.AGE_GROUP,
                TERMS_CONDITIONS: event.TERMS_CONDITIONS,
                schedules: [latestSchedule],
                startDate: dateRange.startDate ? dateRange.startDate.toISOString().split('T')[0] : undefined,
                endDate: dateRange.endDate ? dateRange.endDate.toISOString().split('T')[0] : undefined,
                // BOOKING_DATE_START: BOOKING_DATE_START,
                // BOOKING_DATE_END: BOOKING_DATE_END,
                // CHECK_DATE_START: CHECK_DATE_START,
                // EARLY_ACCESS_DATE: EARLY_ACCESS_DATE,
            };
        }).filter(Boolean);

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data: formattedData
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getRevenueReport = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "SHOW_DATE",
            sortValue = "DESC",
            filter = {},
            searchFields = [],
            searchValue = ""
        } = req.body;

        const skip = (parseInt(pageIndex) - 1) * parseInt(pageSize);
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        const pipeline = [
            // Type-safe conversion of EVENT_ID and VENUE_ID
            {
                $addFields: {
                    EVENT_OBJ_ID: {
                        $cond: [
                            { $eq: [{ $type: "$EVENT_ID" }, "string"] },
                            { $toObjectId: "$EVENT_ID" },
                            "$EVENT_ID"
                        ]
                    },
                    VENUE_OBJ_ID: {
                        $cond: [
                            { $eq: [{ $type: "$VENUE_ID" }, "string"] },
                            { $toObjectId: "$VENUE_ID" },
                            "$VENUE_ID"
                        ]
                    }
                }
            },

            // Lookup event master
            {
                $lookup: {
                    from: "eventmasters",
                    localField: "EVENT_OBJ_ID",
                    foreignField: "_id",
                    as: "eventData"
                }
            },
            { $unwind: { path: "$eventData", preserveNullAndEmptyArrays: true } },

            // Lookup venue master
            {
                $lookup: {
                    from: "venuemasters",
                    localField: "VENUE_OBJ_ID",
                    foreignField: "_id",
                    as: "venueData"
                }
            },
            { $unwind: { path: "$venueData", preserveNullAndEmptyArrays: true } },

            // Search filter
            ...(searchValue && searchFields.length
                ? [{
                    $match: {
                        $or: searchFields.map(field => {
                            let mongoField = "";
                            if (field === "EVENT_NAME") mongoField = "eventData.EVENT_NAME";
                            if (field === "CATEGORY_NAME") mongoField = "eventData.CATEGORY_NAME";
                            if (field === "VENUE_NAME") mongoField = "venueData.VENUE_NAME";
                            if (field === "CITY_NAME") mongoField = "venueData.CITY_NAME";
                            if (field === "BOOKED_SEATS") mongoField = "BOOKED_SEATS";
                            if (field === "TOTAL_REVENUE" || field === "NET_REVENUE") mongoField = "TOTAL_REVENUE";
                            if (field === "DISCOUNT") return { $expr: { $eq: [0, 0] } }; // static value

                            return { [mongoField]: { $regex: searchValue, $options: "i" } };
                        })
                    }
                }]
                : []),

            // Filters
            {
                $match: {
                    ...(filter.SHOW_DATE_FROM && filter.SHOW_DATE_TO && {
                        SHOW_DATE: {
                            $gte: new Date(filter.SHOW_DATE_FROM),
                            $lte: new Date(filter.SHOW_DATE_TO)
                        }
                    }),
                    ...(filter.EVENT_NAME && {
                        "eventData.EVENT_NAME": { $regex: filter.EVENT_NAME, $options: "i" }
                    }),
                    ...(filter.CATEGORY_NAME && {
                        "eventData.CATEGORY_NAME": { $regex: filter.CATEGORY_NAME, $options: "i" }
                    }),
                    ...(filter.VENUE_NAME && {
                        "venueData.VENUE_NAME": { $regex: filter.VENUE_NAME, $options: "i" }
                    }),
                    ...(filter.CITY_NAME && {
                        "venueData.CITY_NAME": { $regex: filter.CITY_NAME, $options: "i" }
                    }),
                    ...(filter.BOOKED_SEATS && {
                        BOOKED_SEATS: parseInt(filter.BOOKED_SEATS)
                    }),
                    ...(filter.TOTAL_REVENUE && {
                        TOTAL_REVENUE: filter.TOTAL_REVENUE
                    }),
                    ...(filter.NET_REVENUE && {
                        TOTAL_REVENUE: filter.NET_REVENUE
                    }),
                    ...(filter.DISCOUNT && {
                        DISCOUNT: { $eq: 0 } // static value, still matches if explicitly filtered
                    })
                }
            },

            // Projection
            {
                $project: {
                    SHOW_DATE: 1,
                    EVENT_NAME: "$eventData.EVENT_NAME",
                    CATEGORY_NAME: "$eventData.CATEGORY_NAME",
                    VENUE_NAME: "$venueData.VENUE_NAME",
                    CITY_NAME: "$venueData.CITY_NAME",
                    TOTAL_BOOKING: "$BOOKED_SEATS",
                    GROSS_REVENUE: { $toDouble: "$TOTAL_REVENUE" },
                    DISCOUNT: { $literal: 0 },
                    NET_REVENUE: { $toDouble: "$TOTAL_REVENUE" }
                }
            },

            // Sorting
            { $sort: { [sortKey]: sortOrder } },

            // Pagination using facet
            {
                $facet: {
                    data: [
                        ...(pageSize > 0 ? [{ $skip: skip }, { $limit: parseInt(pageSize) }] : [])
                    ],
                    count: [{ $count: "total" }]
                }
            }
        ];

        const result = await eventTicketBooking.aggregate(pipeline);
        const data = result[0]?.data || [];
        const totalCount = result[0]?.count[0]?.total || 0;

        res.status(200).json({
            code: 200,
            message: "Success",
            count: totalCount,
            data: data.map(item => ({
                SHOW_DATE: item.SHOW_DATE?.toISOString().split("T")[0] || "N/A",
                CATEGORY_NAME: item.CATEGORY_NAME || "N/A",
                EVENT_NAME: item.EVENT_NAME || "N/A",
                VENUE_NAME: item.VENUE_NAME || "N/A",
                CITY_NAME: item.CITY_NAME || "N/A",
                BOOKED_SEATS: item.TOTAL_BOOKING || 0,
                TOTAL_REVENUE: item.GROSS_REVENUE?.toFixed(2) || "0.00",
                DISCOUNT: item.DISCOUNT?.toFixed(2) || "0.00",
                NET_REVENUE: item.NET_REVENUE?.toFixed(2) || "0.00"
            }))
        });
    } catch (error) {
        console.error("Revenue Report Error:", error);
        res.status(500).json({
            code: 500,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

exports.getEventWiseReport = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "SHOW_DATE",
            sortValue = "DESC",
            filter = {},
            searchValue = "",
            searchFields = []
        } = req.body;

        const skip = (pageIndex - 1) * pageSize;
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        // Push SHOW_DATE and REMAINING_TICKETS to MongoDB
        const mongoFilter = {};
        if (filter.SHOW_DATE) mongoFilter.SHOW_DATE = filter.SHOW_DATE;
        if (filter.VENUE_ID) mongoFilter.VENUE_ID = filter.VENUE_ID;
        if (filter.REMAINING_TICKETS && typeof filter.REMAINING_TICKETS === "object") {
            const ticketOperators = {};
            for (const op in filter.REMAINING_TICKETS) {
                ticketOperators[op] = parseFloat(filter.REMAINING_TICKETS[op]);
            }
            mongoFilter.AVAILABLE_FOR_BOOKING = ticketOperators;
        }

        const schedules = await eventTicketBooking
            .find(mongoFilter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        const totalCount = await eventTicketBooking.countDocuments(mongoFilter);

        const scheduleDetailIds = schedules.map(s => s.EVENT_DETAILS_ID);
        const scheduleDetails = await eventScheduleDetails.find({
            _id: { $in: scheduleDetailIds }
        });

        const eventIdMap = {};
        scheduleDetails.forEach(d => {
            if (d && d._id && d.EVENT_ID) {
                eventIdMap[d._id.toString()] = d.EVENT_ID;
            }
        });

        const uniqueEventIds = [...new Set(scheduleDetails.map(d => d.EVENT_ID?.toString()).filter(Boolean))];
        const uniqueVenueIds = [...new Set(schedules.map(s => s.VENUE_ID))];

        const [events, venues] = await Promise.all([
            eventService.find({ _id: { $in: uniqueEventIds } }),
            venueMaster.find({ _id: { $in: uniqueVenueIds } })
        ]);

        const eventMap = Object.fromEntries(events.map(e => [e._id.toString(), e.EVENT_NAME]));
        const venueMap = Object.fromEntries(venues.map(v => [v._id.toString(), v.VENUE_NAME]));

        const results = await Promise.all(
            schedules.map(async schedule => {
                const { EVENT_DETAILS_ID, VENUE_ID, SHOW_DATE, SHOW_TIME, BOOKED_SEATS, RESERVED_SEATS, RESERVER_SEAT_BOOKINGS } = schedule;
                const resolvedEventId = eventIdMap[EVENT_DETAILS_ID?.toString()];

                const bookings = await userTicketBooking.find({
                    EVENT_ID: resolvedEventId,
                    VENUE_ID: VENUE_ID,
                    SHOW_DATE: SHOW_DATE.toISOString().split("T")[0],
                    SHOW_TIME: SHOW_TIME
                });

                let ticketCount = 0;
                let basePrice = 0;
                let convFee = 0;
                let cgst = 0, sgst = 0, igst = 0;

                for (const b of bookings) {
                    ticketCount += Number(b.NUMBERS_OF_SEATS || 0);
                    basePrice += parseFloat(b?.AMOUNT?.toString?.() || "0");
                    convFee += parseFloat(b?.TOTAL_BOOKING_FEE?.toString?.() || "0");
                    cgst += parseFloat(b?.CGSTPrice?.toString?.() || "0");
                    sgst += parseFloat(b?.SGSTPrice?.toString?.() || "0");
                    igst += parseFloat(b?.IGSTPrice?.toString?.() || "0");
                }

                return {
                    EVENT_ID: resolvedEventId?.toString() || "N/A",
                    VENUE_ID: VENUE_ID?.toString() || "N/A",
                    EVENT_NAME: eventMap[resolvedEventId?.toString()] || "N/A",
                    VENUE_NAME: venueMap[VENUE_ID?.toString()] || "N/A",
                    SHOW_DATE: SHOW_DATE.toISOString().split("T")[0],
                    SHOW_TIME: SHOW_TIME,
                    TICKET_COUNT: ticketCount,
                    REMAINING_TICKETS: schedule.AVAILABLE_FOR_BOOKING || 0,
                    BASE_PRICE: basePrice.toFixed(2),
                    CONVENIENCE_FEE: convFee.toFixed(2),
                    CGST: cgst.toFixed(2),
                    SGST: sgst.toFixed(2),
                    IGST: igst.toFixed(2),
                    BOOKED_SEATS: BOOKED_SEATS,
                    RESERVED_SEATS: RESERVED_SEATS,
                    RESERVER_SEAT_BOOKINGS: RESERVER_SEAT_BOOKINGS
                };
            })
        );

        // In-memory filters using operators
        const passesNumericFilter = (value, filterOps = {}) => {
            for (const [op, compVal] of Object.entries(filterOps)) {
                const val = parseFloat(value);
                const comp = parseFloat(compVal);
                if (op === "$gt" && !(val > comp)) return false;
                if (op === "$gte" && !(val >= comp)) return false;
                if (op === "$lt" && !(val < comp)) return false;
                if (op === "$lte" && !(val <= comp)) return false;
                if (op === "$eq" && !(val === comp)) return false;
            }
            return true;
        };

        const filteredResults = results.filter(r => {
            return (
                (!filter.EVENT_NAME || r.EVENT_NAME?.toLowerCase()?.includes(filter.EVENT_NAME.toLowerCase())) &&
                (!filter.VENUE_NAME || r.VENUE_NAME?.toLowerCase()?.includes(filter.VENUE_NAME.toLowerCase())) &&
                (!filter.TICKET_COUNT || passesNumericFilter(r.TICKET_COUNT, filter.TICKET_COUNT)) &&
                (!filter.BASE_PRICE || passesNumericFilter(r.BASE_PRICE, filter.BASE_PRICE)) &&
                (!filter.CONVENIENCE_FEE || passesNumericFilter(r.CONVENIENCE_FEE, filter.CONVENIENCE_FEE)) &&
                (!filter.CGST || passesNumericFilter(r.CGST, filter.CGST)) &&
                (!filter.SGST || passesNumericFilter(r.SGST, filter.SGST)) &&
                (!filter.EVENT_ID || r.EVENT_ID === filter.EVENT_ID.toString()) &&
                (!filter.IGST || passesNumericFilter(r.IGST, filter.IGST))
            );
        });

        // Apply searchValue on final filtered results
        const finalResults = filteredResults.filter(row => {
            if (!searchValue || !searchFields.length) return true;

            return searchFields.some(field => {
                const val = row[field];
                if (val === undefined || val === null) return false;
                return val.toString().toLowerCase().includes(searchValue.toLowerCase());
            });
        });

        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: finalResults
        });
    } catch (error) {
        console.error("Error in getEventWiseReport:", error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong"
        });
    }
};

// Helper function to convert 12-hour time to 24-hour format
function convertTo24Hour(time12h) {
    if (!time12h) return '';
    const [time, modifier] = time12h.split(' ');
    let [hours, minutes] = time.split(':').map(Number);

    if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) {
        hours = 0;
    } else if (modifier && modifier.toUpperCase() === 'PM' && hours !== 12) {
        hours += 12;
    }

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

// Function to check for duplicates in the payload itself
function checkPayloadForDuplicates(PUBLISH_EVENT) {
    const timeSlots = new Map();

    for (const detail of PUBLISH_EVENT) {
        const key = `${detail.VENUE_ID}-${detail.SHOW_DATE}-${detail.SHOW_TIME}`;

        if (timeSlots.has(key)) {
            const existingDetail = timeSlots.get(key);
            return {
                hasConflict: true,
                message: `Duplicate scheduling in payload: The venue ${detail.VENUE_NAME} is scheduled multiple times for ${detail.SHOW_DATE} at ${detail.SHOW_TIME}`,
                conflictDetails: {
                    venueId: detail.VENUE_ID,
                    venueName: detail.VENUE_NAME,
                    date: detail.SHOW_DATE,
                    time: detail.SHOW_TIME,
                    firstOccurrence: existingDetail
                }
            };
        }

        timeSlots.set(key, detail);
    }

    return { hasConflict: false };
}

// Function to determine overlap type and reason
function getOverlapTypeAndReason(yourStart, yourEnd, existingStart, existingEnd, bufferMinutes) {
    const existingEndWithBuffer = existingEnd + bufferMinutes;
    const yourEndWithBuffer = yourEnd + bufferMinutes;

    if ((yourStart < existingEnd) && (yourEnd > existingStart)) {
        if (yourStart >= existingStart && yourEnd <= existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "Your event is completely within an existing event's time slot" };
        } else if (yourStart <= existingStart && yourEnd >= existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "An existing event is completely within your event's time slot" };
        } else if (yourStart < existingEnd && yourEnd > existingEnd) {
            return { type: "DIRECT_OVERLAP", reason: "Your event starts before and overlaps into the existing event's end time" };
        } else if (yourStart < existingStart && yourEnd > existingStart) {
            return { type: "DIRECT_OVERLAP", reason: "Your event ends after and overlaps with the start of an existing event" };
        }
        return { type: "DIRECT_OVERLAP", reason: "Direct time overlap" };
    }

    if (yourStart < existingEndWithBuffer && yourEndWithBuffer > existingStart) {
        if (yourStart >= existingEnd && yourStart < existingEndWithBuffer) {
            return { type: "BUFFER_VIOLATION", reason: `Your event starts too soon after the existing event ends (requires ${bufferMinutes} min buffer)` };
        } else if (yourEnd > existingStart && yourEnd < existingStart - bufferMinutes && existingStart - yourEnd < bufferMinutes) {
            return { type: "BUFFER_VIOLATION", reason: `The existing event starts too soon after your event would end (requires ${bufferMinutes} min buffer)` };
        }
        return { type: "BUFFER_VIOLATION", reason: `Requires a ${bufferMinutes} minute gap before or after this event` };
    }

    return { type: "NO_OVERLAP", reason: "No direct or buffer overlap" };
}

// Function to check for venue scheduling conflicts
async function checkSchedulingConflicts(eventId, venueId, showDate, showTime, duration, currentScheduleId = null) {
    const BUFFER_MINUTES = 0;

    if (!showTime || !duration) {
        return { hasConflict: false };
    }

    const time24 = convertTo24Hour(showTime);
    const [hours, minutes] = time24.split(':').map(Number);
    const startTimeMinutes = hours * 60 + minutes;
    const endTimeMinutes = startTimeMinutes + parseInt(duration, 10);

    const existingEvents = await eventScheduleDetailsService.find({
        SHOW_DATE: showDate,
        VENUE_ID: venueId,
        SHOW_TIME: { $exists: true }
    }).populate('SCHEDULE_EVENT_ID', 'EVENT_ID DURATION EVENT_NAME');

    for (const existingEvent of existingEvents) {
        const existingScheduleId = existingEvent.SCHEDULE_EVENT_ID?._id?.toString();
        const existingEventId = existingEvent.SCHEDULE_EVENT_ID?.EVENT_ID?.toString();
        const existingEventDuration = existingEvent.SCHEDULE_EVENT_ID?.DURATION;
        const existingEventName = existingEvent.SCHEDULE_EVENT_ID?.EVENT_NAME;

        if (currentScheduleId && existingScheduleId === currentScheduleId.toString()) {
            continue;
        }

        if (!existingEvent.SHOW_TIME || !existingEventDuration) {
            continue;
        }

        const existingStart = convertTo24Hour(existingEvent.SHOW_TIME);
        const [existingHours, existingMinutes] = existingStart.split(':').map(Number);
        const existingStartMinutes = existingHours * 60 + existingMinutes;
        const existingEndMinutes = existingStartMinutes + parseInt(existingEventDuration, 10);

        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            const { type, reason } = getOverlapTypeAndReason(startTimeMinutes, endTimeMinutes, existingStartMinutes, existingEndMinutes, BUFFER_MINUTES);

            let conflictMessage = "";
            if (type === "DIRECT_OVERLAP") {
                conflictMessage = `Conflict: Your event directly overlaps with "${existingEventName}" scheduled from ${existingEvent.SHOW_TIME} for ${existingEventDuration} mins at the same venue.`;
            } else if (type === "BUFFER_VIOLATION") {
                const suggestedStartTimeMinutes = existingEndMinutes + BUFFER_MINUTES;
                const suggestedHours = Math.floor(suggestedStartTimeMinutes / 60);
                const suggestedMinutes = suggestedStartTimeMinutes % 60;
                var formatedDate = moment(showDate).format('DD-MM-YYYY');
                const suggestedTime = `${String(suggestedHours).padStart(2, '0')}:${String(suggestedMinutes).padStart(2, '0')}`;
                conflictMessage = `Conflict: Scheduling your event would violate the ${BUFFER_MINUTES} minute buffer required between events. Event "${existingEventName}" is scheduled at ${existingEvent.SHOW_TIME} for ${existingEventDuration} minutes at this venue. Consider scheduling your event to start at or after ${suggestedTime}.`;
            } else {
                conflictMessage = `Conflict: An unknown time overlap occurred with event "${existingEventName}" at ${existingEvent.SHOW_TIME} on ${formatedDate} at the same venue.`;
            }

            return {
                hasConflict: true,
                conflictType: type,
                message: conflictMessage,
                conflictDetails: {
                    existingEventId: existingEventId,
                    existingScheduleId: existingScheduleId,
                    existingEventName: existingEventName,
                    venueId: existingEvent.VENUE_ID,
                    date: moment(existingEvent.SHOW_DATE).format('DD-MM-YYYY'),
                    time: existingEvent.SHOW_TIME,
                    existingDuration: existingEventDuration,
                    yourEventTime: showTime,
                    yourDuration: duration,
                    bufferApplied: BUFFER_MINUTES,
                    overlapReason: reason
                }
            };
        }
    }
    return { hasConflict: false };
}

// Function to check for event-wide conflicts
async function checkEventWideConflicts(eventId, showDate, showTime, duration, currentScheduleMasterId = null) {
    const BUFFER_MINUTES = 0;

    if (!showTime || !duration) {
        return { hasConflict: false };
    }

    const time24 = convertTo24Hour(showTime);
    const [hours, minutes] = time24.split(':').map(Number);
    const startTimeMinutes = hours * 60 + minutes;
    const endTimeMinutes = startTimeMinutes + parseInt(duration, 10);

    const query = {
        EVENT_ID: eventId,
        SHOW_DATE: showDate,
        SHOW_TIME: { $exists: true }
    };

    if (currentScheduleMasterId) {
        query.SCHEDULE_EVENT_ID = { $ne: currentScheduleMasterId };
    }

    const existingDetailsForEvent = await eventScheduleDetailsService.find(query)
        .populate('SCHEDULE_EVENT_ID', 'EVENT_ID DURATION EVENT_NAME');

    for (const existingDetail of existingDetailsForEvent) {
        const existingScheduleId = existingDetail.SCHEDULE_EVENT_ID?._id?.toString();
        const existingEventId = existingDetail.SCHEDULE_EVENT_ID?.EVENT_ID?.toString();
        const existingEventDuration = existingDetail.SCHEDULE_EVENT_ID?.DURATION;
        const existingEventName = existingDetail.SCHEDULE_EVENT_ID?.EVENT_NAME;
        const existingVenueId = existingDetail.VENUE_ID;
        const existingVenueName = existingDetail.VENUE_NAME;

        if (!existingDetail.SHOW_TIME || !existingEventDuration) {
            continue;
        }

        const existingStart = convertTo24Hour(existingDetail.SHOW_TIME);
        const [existingHours, existingMinutes] = existingStart.split(':').map(Number);
        const existingStartMinutes = existingHours * 60 + existingMinutes;
        const existingEndMinutes = existingStartMinutes + parseInt(existingEventDuration, 10);

        if ((startTimeMinutes < (existingEndMinutes + BUFFER_MINUTES)) && ((endTimeMinutes + BUFFER_MINUTES) > existingStartMinutes)) {
            const { type, reason } = getOverlapTypeAndReason(startTimeMinutes, endTimeMinutes, existingStartMinutes, existingEndMinutes, BUFFER_MINUTES);

            let conflictMessage = "";
            if (type === "DIRECT_OVERLAP") {
                conflictMessage = `Conflict: Event "${existingEventName}" is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME} for ${existingEventDuration} minutes, which directly overlaps with your proposed time.`;
            } else if (type === "BUFFER_VIOLATION") {
                const suggestedStartTimeMinutes = existingEndMinutes + BUFFER_MINUTES;
                const suggestedHours = Math.floor(suggestedStartTimeMinutes / 60);
                const suggestedMinutes = suggestedStartTimeMinutes % 60;
                const suggestedTime = `${String(suggestedHours).padStart(2, '0')}:${String(suggestedMinutes).padStart(2, '0')}`;
                conflictMessage = `Conflict: Event "${existingEventName}" is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME} for ${existingEventDuration} minutes. Scheduling this new event would violate the ${BUFFER_MINUTES} minute buffer. Consider scheduling this event to start at or after ${suggestedTime} at a different venue.`;
            } else {
                conflictMessage = `Conflict: An unknown overlap occurred for event "${existingEventName}" which is already scheduled at venue "${existingVenueName}" on ${existingDetail.SHOW_DATE} at ${existingDetail.SHOW_TIME}.`;
            }

            return {
                hasConflict: true,
                conflictType: type,
                message: conflictMessage,
                conflictDetails: {
                    existingEventId: existingEventId,
                    existingScheduleId: existingScheduleId,
                    existingEventName: existingEventName,
                    conflictingVenueId: existingVenueId,
                    conflictingVenueName: existingVenueName,
                    conflictingDate: existingDetail.SHOW_DATE,
                    conflictingTime: existingDetail.SHOW_TIME,
                    conflictingDuration: existingEventDuration,
                    yourEventTime: showTime,
                    yourDuration: duration,
                    bufferApplied: BUFFER_MINUTES,
                    overlapReason: reason
                }
            };
        }
    }
    return { hasConflict: false };
}

function uploadFilesTos3(fileBuffer, filename, foldername) {
    const fileName = `${foldername}/${filename}`;
    const params = {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: fileName,
        Body: fileBuffer,
        ContentType: 'image/jpeg'
    };

    s3.upload(params, function (s3Err, data) {
        if (s3Err) {
            console.error('S3 Upload Error:', s3Err);
            return res.status(500).send({
                code: 500,
                message: 'Failed to upload to S3'
            });
        }
    });
};

exports.getCancelledEvents32 = async (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'etb.ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    let detailsFilter = { BOOKING_STATUS: 'SC' };
    const ORGANISER_ID = req.body.ORGANISER_ID;
    const EVENT_ID = req.body.EVENT_ID;
    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            if (ORGANISER_ID) {
                if (!EVENT_ID || EVENT_ID.trim() === "") {
                    try {
                        const events = await event.find(
                            { ORGANISER_ID: parseInt(ORGANISER_ID) },
                            { _id: 1 }
                        );

                        if (events && events.length > 0) {
                            const eventIds = events.map(event => new mongoose.Types.ObjectId(event._id));
                            detailsFilter.EVENT_ID = { $in: eventIds };
                        } else {
                            return res.send({
                                "code": 200,
                                "message": "success",
                                "count": 0,
                                "data": []
                            });
                        }
                    } catch (dbError) {
                        console.log(dbError);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                } else {
                    detailsFilter.EVENT_ID = new mongoose.Types.ObjectId(EVENT_ID);
                }
            }

            const result = await eventScheduleDetails.find(
                detailsFilter,
                { _id: 1 }
            );

            const scheduleIds = result.map(doc => `"${doc._id.toString()}"`);
            if (!scheduleIds.length) {
                return res.send({
                    code: 200,
                    message: "No cancelled schedules found.",
                    count: 0,
                    data: []
                });
            }

            mm.executeQuery(`select count(*) as cnt from event_ticket_booking etb where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${countCriteria}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get events count.",
                    });
                }
                else {
                    mm.executeQuery(`select etb.EVENT_ID,etb.SHOW_DATE,etb.SHOW_TIME,etb.BOOKED_SEATS,IFNULL(SUM(utb.AMOUNT),0)TOTAL_BASE_PRICE,IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0)TOTAL_BOOKING_FEE,IFNULL(SUM(utb.CGSTPrice),0)TOTAL_CGST,IFNULL(SUM(utb.SGSTPrice),0)TOTAL_SGST,IFNULL(SUM(utb.IGSTPrice),0)TOTAL_IGST, IFNULL(SUM(utb.DISCOUNT),0)COUPON_DISCOUNT,IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)MEMBERSHIP_DISCOUNT,IFNULL(SUM(utb.TOTAL_AMOUNT),0)TOTAL_REVENUE,IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS, etb.TOTAL_SEATS AS AVAILABLE_FOR_BOOKING from event_ticket_booking etb left join user_ticket_booking utb on etb.ID=utb.EVENT_TICKET_BOOKING_ID  where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${criteria}`, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get event information."
                            });
                        }
                        else {
                            const eventIds = results.map(r => r.EVENT_ID?.toString());

                            const eventMasterData = await event.find(
                                { _id: { $in: eventIds } },
                                { _id: 1, EVENT_NAME: 1 }
                            );

                            const eventNameMap = {};
                            eventMasterData.forEach(event => {
                                eventNameMap[event._id.toString()] = event.EVENT_NAME;
                            });

                            const enrichedResults = results.map(r => ({
                                ...r,
                                EVENT_NAME: eventNameMap[r.EVENT_ID?.toString()] || ''
                            }));

                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults
                            });
                        }
                    });
                }
            });
        }
        else {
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
}
  
exports.getSectionWiseReport21 = async (req, res) => {
    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : 1;
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : 10;

    var start = (pageIndex - 1) * pageSize;
    var end = start + pageSize;

    let filter = req.body.filter ? req.body.filter : '';
    let EVENT_ID = req.body.EVENT_ID;
    let SHOW_DATE = req.body.SHOW_DATE;
    let SHOW_TIME = req.body.SHOW_TIME;
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var supportKey = req.headers['supportkey'];
    const connection = mm.openConnection();
    try {
        if (IS_FILTER_WRONG == "0") {

            mm.executeDML("SET SESSION group_concat_max_len = 1000000", "", supportKey, connection, (err) => {
                if (err) {
                    mm.rollbackConnection(connection);
                    console.log("Failed to set group_concat_max_len", err);
                    return res.send({ code: 500, message: "Internal error" });
                }
                mm.executeDML(
                    `SELECT eusd.SEAT_TYPE_NAME,
                        eusd.CAPACITY AS TOTAL_SEATS,
                        MAX(eusd.SEAT_PRICE) AS BASE_PRICE,
                        IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0) BOOKING_FEE,
                        IFNULL(SUM(utb.CGSTPrice),0) CGST,
                        IFNULL(SUM(utb.SGSTPrice),0) SGST,
                        IFNULL(SUM(utb.IGSTPrice),0) IGST,
                        IFNULL(SUM(utb.DISCOUNT),0) COUPON_DISCOUNT,
                        IFNULL(SUM(utb.DISCOUNT_AMOUNT),0) MEMBERSHIP_DISCOUNT,
                        (IFNULL(SUM(utb.AMOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)) AS TOTAL_REVENUE,
                        GROUP_CONCAT(utb.BOOKING_DATA) AS BOOKING_DATA_JSON
                 FROM event_uncharted_seatlayout_details eusd
                 LEFT JOIN event_ticket_booking etb 
                   ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID
                 LEFT JOIN user_ticket_booking utb 
                   ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                 WHERE etb.EVENT_ID = ?
                   AND etb.SHOW_DATE = ?
                   AND etb.SHOW_TIME = ?
                 GROUP BY eusd.SEAT_TYPE_NAME, eusd.CAPACITY`, [EVENT_ID,SHOW_DATE,SHOW_TIME],
                    supportKey, connection,
                    (error, results1) => {
                        if (error) {
                            
							log("SQL Error:", error);
                            mm.rollbackConnection(connection);
                            return res.send({
                                code: 400,
                                message: "Failed to get events count."
                            });
                        }

                        results1.forEach(r => {
                            r.BOOKED_SEATS = 0;
                            if (r.BOOKING_DATA_JSON) {
                                let all = r.BOOKING_DATA_JSON.split("],").map(s => {
                                    try { return JSON.parse(s.endsWith("]") ? s : s + "]"); }
                                    catch { return []; }
                                });

                                all.flat().forEach(b => {
                                    if (b.SECTION_NAME === r.SEAT_TYPE_NAME) {
                                        r.BOOKED_SEATS += parseInt(b.NO_OF_TICKETS || 0);
                                    }
                                });
                            }
                            delete r.BOOKING_DATA_JSON;
                        });

                        let pagedData = results1.slice(start, end);
                        mm.commitConnection(connection);
                        res.send({
                            code: 200,
                            message: "success",
                            count: results1.length,
                            data: pagedData
                        });
                    }
                );
            });
        } else {
            mm.rollbackConnection(connection);
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        log("Outer Exception:", error);
        mm.rollbackConnection(connection);
        res.send({ code: 500, message: "Something went wrong." });
    }
};

exports.getTicketBookings = async (req, res) => {
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'etb.ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];

    const ORGANISER_ID = req.body.ORGANISER_ID;
    const EVENT_ID = req.body.EVENT_ID;

    try {
        if (IS_FILTER_WRONG == "0") {
            // --- build Mongo filter for schedules ---
            // let scheduleFilter = { BOOKING_STATUS: { $ne: 'SC' } }; // exclude cancelled schedules by default
            let scheduleFilter = {};
            if (ORGANISER_ID) {
                if (!EVENT_ID) {
                    try {
                        // const events = await event.find(
                        //     { ORGANISER_ID: parseInt(ORGANISER_ID) },
                        //     { _id: 1 }
                        // );
                        const events = await eventOrganiserMapping.find({ ORGANISER_ID: ORGANISER_ID, STATUS: true }).select("EVENT_ID");
						
                        if (events && events.length > 0) {
                            const eventIds = events.map(event => event.EVENT_ID);

                            scheduleFilter.EVENT_ID = { $in: eventIds };
                        } else {
                            return res.send({
                                "code": 200,
                                "message": "success",
                                "count": 0,
                                "data": []
                            });
                        }
                    } catch (dbError) {
                        console.log(dbError);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                } else {
                    scheduleFilter.EVENT_ID = new mongoose.Types.ObjectId(EVENT_ID);
                }
            }
			
            const result = await eventScheduleDetails.find(
                scheduleFilter,
                { _id: 1 }
            );

            if (!result.length) {
                return res.send({
                    code: 200,
                    message: "No active schedules found.",
                    count: 0,
                    data: []
                });
            }

            const scheduleIds = result.map(doc => `"${doc._id.toString()}"`).join(",");

            mm.executeQuery(`select count(distinct etb.ID) as cnt  from event_ticket_booking etb  where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${countCriteria}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get event count.",
                    });
                } else {
                    const queryold = `select etb.EVENT_ID,
                                    etb.EVENT_NAME,
                                    etb.SHOW_DATE,
                                    etb.SHOW_TIME,
                                    etb.BOOKED_SEATS,
                                    IFNULL(SUM(utb.AMOUNT),0) TOTAL_BASE_PRICE,
                                    IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0) TOTAL_BOOKING_FEE,
                                    IFNULL(SUM(utb.CGSTPrice),0) TOTAL_CGST,
                                    IFNULL(SUM(utb.SGSTPrice),0) TOTAL_SGST,
                                    IFNULL(SUM(utb.IGSTPrice),0) TOTAL_IGST,
                                    IFNULL(SUM(utb.DISCOUNT),0) COUPON_DISCOUNT,
                                    IFNULL(SUM(utb.DISCOUNT_AMOUNT),0) MEMBERSHIP_DISCOUNT,
                                    IFNULL(SUM(utb.TOTAL_AMOUNT),0) TOTAL_REVENUE,
                                    IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS,
                                    etb.TOTAL_SEATS AS TOTAL_SEATS,
                                    etb.TOTAL_SEATS AS AVAILABLE_FOR_BOOKING
                                    from event_ticket_booking etb
                             left join user_ticket_booking utb 
                                   on etb.ID=utb.EVENT_TICKET_BOOKING_ID
                             where 1 AND EVENT_DETAILS_ID IN (${scheduleIds})
                             ${criteria}`

                    const query = `SELECT
                                    etb.EVENT_ID,
                                    etb.EVENT_NAME,
                                    etb.SHOW_DATE,
                                    etb.SHOW_TIME,
                                    IFNULL(SUM(utb.AMOUNT), 0) TOTAL_BASE_PRICE,
                                    IFNULL(SUM(utb.TOTAL_BOOKING_FEE), 0) TOTAL_BOOKING_FEE,
                                    IFNULL(SUM(utb.CGSTPrice), 0) TOTAL_CGST,
                                    IFNULL(SUM(utb.SGSTPrice), 0) TOTAL_SGST,
                                    IFNULL(SUM(utb.IGSTPrice), 0) TOTAL_IGST,
                                    IFNULL(SUM(utb.DISCOUNT), 0) COUPON_DISCOUNT,
                                    IFNULL(SUM(utb.DISCOUNT_AMOUNT), 0) MEMBERSHIP_DISCOUNT,
                                    IFNULL(SUM(utb.TOTAL_AMOUNT), 0) TOTAL_REVENUE,
                                    IFNULL(SUM(utb.NUMBERS_OF_SEATS), 0) BOOKED_SEATS,
                                    etb.TOTAL_SEATS AS TOTAL_SEATS,
                                    (etb.TOTAL_SEATS - IFNULL(SUM(utb.NUMBERS_OF_SEATS), 0)) AS AVAILABLE_FOR_BOOKING
                                    FROM
                                    event_ticket_booking etb
                                    LEFT JOIN user_ticket_booking utb ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                                    WHERE
                                    1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${criteria}`
                    mm.executeQuery(query, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get event information."
                            });
                        } else {
                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": results
                            });
                        }
                    }
                    );
                }
            }
            );
        } else {
            res.send({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        console.log(error);
        res.send({
            message: "Something went wrong."
        });
    }
}

exports.getVenueJson = async (req, res) => {
    try {
        const { sortKey = "ID", sortValue = "DESC", filter, USER_ID, HOSTING_TYPE } = req.body;
        const supportKey = req.headers.supportkey;
        // Step 1: Build filter clause for MySQL
        var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
        if (IS_FILTER_WRONG == 0) {
            const match = filter.match(/HOSTING_TYPE='([^']+)'/);
            const hostingType = match ? match[1] : null;


            let tableName = "";
            if (hostingType === "U") {
                tableName = "view_event_ticket_booking";
            } else {
                tableName = "view_event_ticket_booking_charted";
            }
            const bookingQuery = `SELECT * FROM ${tableName} where 1   ${filter} ORDER BY ${sortKey} ${sortValue}`;
            mm.executeQueryData(bookingQuery, [], supportKey, async (err, bookings) => {
                if (err) {
                    console.error("Error fetching bookings:", err);
                    return res.send({ code: 300, message: "Error fetching bookings." });
                }
                if (!bookings || bookings.length === 0) {
                    return res.send({ code: 200, message: "No bookings found", count: 0, data: [] });
                }
                const venueIds = [...new Set(bookings.map(b => b.VENUE_ID).filter(Boolean))];

                // Step 2: Get SCREEN_TYPE from MongoDB (venue_master)
                const venueData = await venueMaster.find(
                    { _id: { $in: venueIds.map(id => new mongoose.Types.ObjectId(id)) } },
                    { SCREEN_TYPE: 1 }
                ).lean();

                const screenTypeMap = {};
                venueData.forEach(v => {
                    screenTypeMap[v._id.toString()] = v.SCREEN_TYPE;
                });

                const enrichedData = [];
                const item = bookings[0];
                const enrichedItem = {
                    ...item,
                    SCREEN_TYPE: screenTypeMap[item.VENUE_ID?.toString()] || null
                };
                let reservedCount = 0;
                if (USER_ID) {
                    const userQuery = `SELECT COUNT(ID) AS count FROM user_ticket_booking WHERE USER_ID = ? AND EVENT_ID = ? AND VENUE_ID = ? AND SHOW_DATE = ? AND SHOW_TIME = ? AND TICKET_TYPE = 'M'                    `;
                    const userParams = [USER_ID, item.EVENT_ID, item.VENUE_ID, item.SHOW_DATE, item.SHOW_TIME];

                    const userResult = await new Promise((resolve, reject) => {
                        mm.executeQueryData(userQuery, userParams, supportKey, (err, rows) => {
                            if (err) return reject(err);
                            resolve(rows[0]?.count || 0);
                        });
                    });

                    reservedCount = userResult;
                }
                enrichedItem.USER_RESERVED_TICKET_COUNT = reservedCount;
                if (item.HOSTING_TYPE == 'U') {
                    const layoutQuery = `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ? `;

                    const layoutData = await new Promise((resolve, reject) => {
                        mm.executeQueryData(layoutQuery, [item.ID], supportKey, (err, rows) => {
                            if (err) return reject(err);
                            resolve(rows || []);
                        });
                    });
                    enrichedItem.SEAT_LAYOUT_JSON = JSON.stringify(layoutData);
                    enrichedData.push(enrichedItem);
                }
                // getting seat layout json from mysql
                else if (item.HOSTING_TYPE == 'C') {
                    try {
                        const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [item.ID], supportKey)
                        // const numToBool = (val) => val === 1;
                        // let layoutsMap = new Map();

                        // for (const row of rows) {
                        //     const layoutKeyObj = {};
                        //     const rowKeyObj = {};
                        //     const seatKeyObj = {};

                        //     // Split columns into groups
                        //     for (const [col, value] of Object.entries(row)) {
                        //         if (col.startsWith("R_")) {
                        //             rowKeyObj[col.slice(2)] = value;
                        //         } else if (col.startsWith("S_")) {
                        //             seatKeyObj[col.slice(2)] = value;
                        //         } else if (col !== "EVENT_TICKET_BOOKING_ID") {
                        //             layoutKeyObj[col] = value;
                        //         }
                        //     }

                        //     // Boolean conversions (layout level)
                        //     if ("IA" in layoutKeyObj) layoutKeyObj.IA = numToBool(layoutKeyObj.IA);
                        //     if ("ISSWN" in layoutKeyObj) layoutKeyObj.ISSWN = numToBool(layoutKeyObj.ISSWN);

                        //     // Use a JSON string key for grouping
                        //     const { id, ...layoutKeyObjForGrouping } = layoutKeyObj;
                        //     const layoutKey = JSON.stringify(layoutKeyObjForGrouping);

                        //     if (!layoutsMap.has(layoutKey)) {
                        //         layoutsMap.set(layoutKey, { ...layoutKeyObj, R: [] });
                        //     }
                        //     const layoutObj = layoutsMap.get(layoutKey);

                        //     // Boolean conversions (row level)
                        //     if ("IRG" in rowKeyObj) rowKeyObj.IRG = numToBool(rowKeyObj.IRG);
                        //     if ("IRH" in rowKeyObj) rowKeyObj.IRH = numToBool(rowKeyObj.IRH);
                        //     if ("IRHS" in rowKeyObj) rowKeyObj.IRHS = numToBool(rowKeyObj.IRHS);

                        //     // Find row by comparing keys (excluding ST)
                        //     let rowFound = layoutObj.R.find((r) =>
                        //         Object.keys(rowKeyObj).every((k) => r[k] === rowKeyObj[k])
                        //     );

                        //     if (!rowFound) {
                        //         rowFound = { ...rowKeyObj, ST: [] };
                        //         layoutObj.R.push(rowFound);
                        //     }

                        //     // Boolean conversions (seat level)
                        //     ["IH", "IHS", "IS", "IN", "ICG", "ID", "M"].forEach((k) => {
                        //         if (k in seatKeyObj) seatKeyObj[k] = numToBool(seatKeyObj[k]);
                        //     });

                        //     if (seatKeyObj.U === null || seatKeyObj.U === undefined) {
                        //         delete seatKeyObj.U;
                        //     }
                        //     // Attach unique seat id
                        //     seatKeyObj.id = row.id;
                        //     rowFound.ST.push(seatKeyObj);
                        // }
                        // let finalLayouts = Array.from(layoutsMap.values());
                        // // Sort seats in each row by N ascending
                        // finalLayouts.forEach(layout => {
                        //     layout.R.forEach(row => {
                        //         row.ST.sort((a, b) => (a.N || 0) - (b.N || 0));
                        //     });
                        // });
                        // enrichedItem.SEAT_LAYOUT_JSON = finalLayouts.length > 0 ? JSON.stringify(finalLayouts) : null;
                        enrichedItem.SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                        enrichedData.push(enrichedItem);
                    } catch (error) {
                        console.error("Error in getChartedSeatLayout API:", error);
                        return res.send({ code: 400, message: "Internal server error" });
                    }
                }

                return res.send({
                    code: 200,
                    message: "success",
                    data: enrichedData
                });
            });
        } else {
            return res.send({ code: 400, message: "Invalid filter" });
        }
    } catch (error) {
        console.error("Error in getVenueJson:", error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.get = async (req, res) => {
    const supportKey = req.headers['supportkey'];
    const connection = await mm.openConnectionAwait();

    try {
        let {
            pageIndex,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;
        pageSize == '0' ? pageSize = 10 : pageSize;
        pageIndex == '0' ? pageIndex = 1 : pageIndex;
        // Updated handling for raw SQL filter string
        const rawFilterClause = typeof req.body.filter === 'string' ? req.body.filter.trim() : '';
        const searchFields = req.body.searchFields || [];
        let layoutJson = {}
        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";
        const skip = (pageIndex - 1) * pageSize;
        const limit = parseInt(pageSize);

        // === WHERE clause
        let whereSQL = `1=1 ${rawFilterClause}`;
        let values = [];

        // Search support
        if (searchValue && searchFields.length) {
            const searchClause = searchFields.map(field => `${field} LIKE ?`).join(' OR ');
            const searchValues = searchFields.map(() => `%${searchValue}%`);
            whereSQL += ` AND (${searchClause})`;
            values.push(...searchValues);
        }
        const countQuery = `SELECT COUNT(*) AS total FROM event_ticket_booking WHERE ${whereSQL}`;
        const countResult = await mm.executeDMLPromise(countQuery, values, supportKey, connection);
        const totalCount = countResult[0]?.total || 0;
        if (totalCount === 0) {
            return res.send({
                code: 200,
                message: "No bookings found",
                count: 0,
                data: [],
                sectionSummary: []
            });
        }
        const paginatedValues = [...values, skip, limit];
        const HostingQuery = ` SELECT HOSTING_TYPE FROM view_event_ticket_booking WHERE ${whereSQL} ORDER BY ${sortKey} ${sortOrder} LIMIT ?, ?`;
        const [HostingDatadata] = await mm.executeDMLPromise(HostingQuery, paginatedValues, supportKey, connection);
        let tableName = ""
        if (HostingDatadata.HOSTING_TYPE == "U") {
            tableName = "view_event_ticket_booking"
        } else {
            tableName = "view_event_ticket_booking_charted"
        }

        const dataQuery = ` SELECT ID, EVENT_DETAILS_ID, EVENT_ID, TOTAL_SEATS, SHOW_DATE, SHOW_TIME, VENUE_ID, VENUE_CITY_ID, VENUE_CITY, CREATED_MODIFIED_DATETIME, BOOKING_FEE, BOOKING_FEE_TYPE, PUBLISH_FOR_GUEST, PUBLISHED_QR_CODE, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, IS_EARLY_ACCESS_REQUIRED, DURATION, RESERVATION_MODE, TOTAL_BOOKING_FEE, TOTAL_CGST, TOTAL_SGST, TOTAL_IGST, TOTAL_BASE_PRICE, USER_ID, USER_TYPE, LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID, COUPON_DISCOUNT, MEMBERSHIP_DISCOUNT, CREATED_MODIFIED_DATE, READ_ONLY, ARCHIVE_FLAG, CLIENT_ID, EVENT_NAME,BOOKED_SEATS,RESERVER_SEAT_BOOKINGS,AVAILABLE_FOR_BOOKING,HOSTING_TYPE FROM ${tableName} WHERE ${whereSQL} ORDER BY ${sortKey} ${sortOrder} LIMIT ?, ?`;

        const [data] = await mm.executeDMLPromise(dataQuery, paginatedValues, supportKey, connection);
        if (data.HOSTING_TYPE == "U") {
            const seatLayoutQuery = `SELECT  ID as _id,  SEAT_TYPE,  CAPACITY,  SEAT_PRICE,  SEAT_TYPE_NAME,  MAX_TICKETS, AVAILABLE_SEATS,  RESERVED_SEATS,  PLAN_SEATS,  REGULAR_SEATS, REGULAR_BOOKED, TOTAL_BOOKED AS TOTAL_BOOKED,  PLAN_BOOKED AS PLAN_BOOKED, CREATED_MODIFIED_DATE as CREATED_MODIFIED_DATETIME, BOOKING_FEE as BOOKING_FEE, BOOKING_FEE_TYPE as BOOKING_FEE_TYPE FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?`;
            const seatLayoutData = await mm.executeDMLPromise(seatLayoutQuery, [data.ID], supportKey, connection);
            data.SEAT_LAYOUT_JSON = JSON.stringify(seatLayoutData || []);
        }
        if (data.HOSTING_TYPE == "C") {
            try {
                const rows = await mm.executeQueryAsync(`SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`, [data.ID], supportKey)
                data.SEAT_LAYOUT_JSON = rows
            } catch (error) {
                console.error("Error in getChartedSeatLayout API:", error);
                return res.send({ code: 400, message: "Internal server error" });
            }
        }
        const usedQuotaData = await scheduledEventSubscriptionPlanService.find({
            EVENT_SCHEDULE_DETAILS_ID: data.EVENT_DETAILS_ID
        });
        const quotaMap = {};
        usedQuotaData.forEach(record => {
            const key = record.EVENT_SCHEDULE_DETAILS_ID;
            if (!quotaMap[key]) {
                quotaMap[key] = 0;
            }
            quotaMap[key] += Number(record.USED_QUOTA || 0);
        });
        data.USED_BOOKING_SEATS = quotaMap[data.EVENT_DETAILS_ID] || 0;
        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: [data]
        });

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    } finally {
        if (connection && typeof connection.end === 'function') {
            connection.end(err => {
                if (err) console.error('Error ending connection:', err);
            });
        }
    }
};

exports.getGroupedByVenue = async (req, res) => {
    try {
        const { EVENT_ID, CITY_ID, SHOW_DATE, ORGANISER_ID } = req.body;

        if (!EVENT_ID /*|| !CITY_ID*/) {
            return res.send({ code: 400, message: "EVENT_ID and CITY_ID are required" });
        }

        // Step 1: Fetch all schedules for this event and city
        const query = {
            EVENT_ID,
            BOOKING_STATUS: "S",
            SHOW_DATE
        };

        // if (ORGANISER_ID) {
        //     query.USER_ID = ORGANISER_ID;
        // }
       // const eventData = await event

        const schedules = await eventScheduleDetailsService.find(query).lean();

        // Step 2: Get unique venue IDs
        const venueIds = [...new Set(schedules.map(s => s.VENUE_ID).filter(Boolean))];

        // Step 3: Fetch venue details
        const venues = await venueMaster.find({ _id: { $in: venueIds } })
            .select('VENUE_NAME ADDRESS_DETAILS SCREEN_TYPE HOSTING_TYPE STATE_ID SHORT_CODE');

        // Step 4: Build a venue map
        const venueMap = {};
        venues.forEach(venue => {
            venueMap[venue._id.toString()] = {
                VENUE_NAME: venue.VENUE_NAME,
                VENUE_DETAILED_ADDRESS: venue.ADDRESS_DETAILS,
                VENUE_SCREEN_TYPE: venue.SCREEN_TYPE,
                VENUE_HOSTING_TYPE: venue.HOSTING_TYPE,
                VENUE_SHORT_CODE: venue.SHORT_CODE,
                VENUE_STATE_ID: venue.STATE_ID
            };
        });

        // Step 5: Group schedules by venue
        const grouped = {};
        schedules.forEach(schedule => {
            const vId = schedule.VENUE_ID;
            if (!grouped[vId]) {
                grouped[vId] = {
                    VENUE_ID: vId,
                    VENUE_NAME: venueMap[vId]?.VENUE_NAME || null,
                    VENUE_DETAILED_ADDRESS: venueMap[vId]?.VENUE_DETAILED_ADDRESS || null,
                    VENUE_SCREEN_TYPE: venueMap[vId]?.VENUE_SCREEN_TYPE || null,
                    VENUE_HOSTING_TYPE: venueMap[vId]?.VENUE_HOSTING_TYPE || null,
                    VENUE_SHORT_CODE: venueMap[vId]?.VENUE_SHORT_CODE || null,
                    VENUE_STATE_ID: venueMap[vId]?.VENUE_STATE_ID || null,
                    SCHEDULES: []
                };
            }

            grouped[vId].SCHEDULES.push({
                _id: schedule._id,
                SHOW_DATE: schedule.SHOW_DATE,
                SHOW_TIME: schedule.SHOW_TIME,
               // SEAT_LAYOUT_JSON: schedule.SEAT_LAYOUT_JSON,
                BOOKING_STATUS: schedule.BOOKING_STATUS,
                FREQUENCY: schedule.FREQUENCY,
                RECURRING: schedule.RECURRING,
                IS_DRAFT: schedule.IS_DRAFT,
                TAX_AMOUNT: schedule.TAX_AMOUNT,
                AMOUNT: schedule.AMOUNT,
                PUBLISH_FOR_GUEST : schedule.PUBLISH_FOR_GUEST
            });
        });

        // Step 6: Send grouped array
        res.send({
            code: 200,
            message: "Success",
            data: Object.values(grouped)
        });

    } catch (err) {
        console.error("Error in getGroupedByVenue:", err);
        res.send({
            code: 500,
            message: "Internal server error"
        });
    }
};

exports.publishBulkEvent = async (req, res) => {
    try {
        const { PUBLISH_EVENT, IS_PUBLISHED } = req.body;

        if (!PUBLISH_EVENT || !Array.isArray(PUBLISH_EVENT) || PUBLISH_EVENT.length === 0 || typeof IS_PUBLISHED === 'undefined') {
            return res.status(400).send({
                code: 400,
                message: "PUBLISH_EVENT (an array of events) and IS_PUBLISHED are required."
            });
        }

        const scheduleUpdateOps = [];
        const detailUpdateOps = [];
        const ticketBookings = [];
        const eventIdCityMap = new Map();
        const eventIdsToUpdateVisibility = []; // Array to collect EVENT_IDs for bulk update

        for (const event of PUBLISH_EVENT) {
            const {
                SCHEDULE_EVENT_ID,
                EVENT_DETAILS_ID,
                BOOKING_STATUS,
                VENUE_CITY,
                EVENT_ID
            } = event;

            // Collect EVENT_IDs for bulk IS_VISIBLE update
            if (EVENT_ID) {
                eventIdsToUpdateVisibility.push(EVENT_ID);
            }

            // For bulk schedule update
            if (SCHEDULE_EVENT_ID) {
                scheduleUpdateOps.push({
                    updateOne: {
                        filter: { _id: SCHEDULE_EVENT_ID },
                        update: { $set: { IS_PUBLISHED } }
                    }
                });
            }

            // For bulk detail update
            if (EVENT_DETAILS_ID && BOOKING_STATUS) {
                detailUpdateOps.push({
                    updateOne: {
                        filter: { _id: EVENT_DETAILS_ID },
                        update: { $set: { BOOKING_STATUS } }
                    }
                });
            }

            // For bulk insert into ticket booking
            // Note: Ensure `eventTicketBooking.insertMany` expects the full event object,
            // or adapt this to push only relevant booking data if needed.
            ticketBookings.push(event);

            // Track cities per EVENT_ID for global update
            if (EVENT_ID && VENUE_CITY) {
                const existingCities = eventIdCityMap.get(EVENT_ID) || new Set();
                existingCities.add(VENUE_CITY.trim());
                eventIdCityMap.set(EVENT_ID, existingCities);
            }
        }

        // --- Execute all database operations ---

        // 1. Bulk update IS_VISIBLE for global_search_data
        if (eventIdsToUpdateVisibility.length > 0) {
            try {
                // Assuming mm.executeQueryData can handle a WHERE IN clause
                const placeholders = eventIdsToUpdateVisibility.map(() => '?').join(',');
                const query = `UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID IN (?) AND GLOBAL_TYPE = ?`;
                const params = [1, placeholders, "Events"];

                await new Promise((resolve, reject) => {
                    mm.executeQueryData(query, params, "123456789", (error, results) => {
                        if (error) {
                            console.error("Error updating global search data:", error);
                            // It might be better to resolve with an error or throw to handle it in the catch block
                            reject(error);
                        } else {
                            resolve(results);
                        }
                    });
                });
            } catch (globalSearchError) {
                console.error("Failed to update global search data:", globalSearchError);
                // Decide how critical this failure is. You might want to halt or continue.
                // For now, we'll let the main catch block handle it.
                throw globalSearchError;
            }
        }

        // 2. Execute bulk updates for event schedules
        if (scheduleUpdateOps.length > 0) {
            await eventSchedule.bulkWrite(scheduleUpdateOps);
        }

        // 3. Execute bulk updates for event details
        if (detailUpdateOps.length > 0) {
            await eventScheduleDetailsService.bulkWrite(detailUpdateOps);
        }

        // 4. Bulk insert ticket bookings
        if (ticketBookings.length > 0) {
            await eventTicketBooking.insertMany(ticketBookings);
        }

        // 5. Update global search (per EVENT_ID) - This is for the city names
        for (const [eventId, citySet] of eventIdCityMap.entries()) {
            const cityNames = Array.from(citySet).join(', ');
            // Assuming updateGlobalData is an asynchronous function
            await updateGlobalData(eventId, cityNames);
        }

        return res.status(200).send({
            code: 200,
            message: "Events published successfully using bulk operations."
        });

    } catch (error) {
        console.error("Publish Error:", error);
        return res.status(500).send({
            code: 500,
            message: "Something went wrong during publishing.",
            error: error.message // Include error message for debugging
        });
    }
};

exports.updatepublishedEvents = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    try {
        const {
            SCHEDULE_MASTER_ID, PUBLISH_EVENT, EVENT_MASTER_ID, VENUE_ID, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION, SHOW_TIME, SHOW_DATE, USER_ID, USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ,
        } = req.body;

        if (!SCHEDULE_MASTER_ID || !PUBLISH_EVENT || !EVENT_MASTER_ID) {
            return res.send({
                code: 400,
                message: "Parameters are required for updating.",
            });
        }

        const connection = await mm.openConnectionAwait();
        // All checks passed, proceed with existing publish logic
        if (PUBLISH_EVENT[0].VENUE_HOSTING_TYPE == "U") {
            if (!PUBLISH_FOR_GUEST) {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection);
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection);

                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );

                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const {
                                    EVENT_DETAILS_ID, EVENT_ID, CATEGORY_NAME, EVENT_NAME
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID, EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: item.RESERVATION_MODE, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE,
                                };
                                // const existingBookingId = checkRows?.[0]?.ID;
                                const updateBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE 
                                    EVENT_DETAILS_ID = VALUES(EVENT_DETAILS_ID),
                                    EVENT_ID = VALUES(EVENT_ID),
                                    TOTAL_SEATS = VALUES(TOTAL_SEATS),
                                    SHOW_TIME = VALUES(SHOW_TIME),
                                    SHOW_DATE = VALUES(SHOW_DATE),
                                    VENUE_ID = VALUES(VENUE_ID),
                                    VENUE_CITY_ID = VALUES(VENUE_CITY_ID),
                                    VENUE_CITY = VALUES(VENUE_CITY),
                                    BOOKING_DATE_START = VALUES(BOOKING_DATE_START),
                                    BOOKING_DATE_END = VALUES(BOOKING_DATE_END),
                                    CHECK_DATE_START = VALUES(CHECK_DATE_START),
                                    EARLY_ACCESS_DATE = VALUES(EARLY_ACCESS_DATE),
                                    PUBLISH_FOR_GUEST = VALUES(PUBLISH_FOR_GUEST),
                                    IS_EARLY_ACCESS_REQUIRED = VALUES(IS_EARLY_ACCESS_REQUIRED),
                                    DURATION = VALUES(DURATION),
                                    VENUE_RESERVED_SEATS = VALUES(VENUE_RESERVED_SEATS) - RESERVER_SEAT_BOOKINGS,
                                    RESERVATION_MODE = VALUES(RESERVATION_MODE),
                                    USER_ID = VALUES(USER_ID),
                                    USER_TYPE = VALUES(USER_TYPE),
                                    TUGOZ_LAYOUT_ID = VALUES(TUGOZ_LAYOUT_ID),
                                    LOAD_FROM_TUGOZ = VALUES(LOAD_FROM_TUGOZ)
                                    `;
                                const result = await mm.executeDMLPromise(updateBookingQuery, [bookingData, bookingData], "insert_update_booking", connection);

                                // const bookingId = existingBookingId || result.insertId;
                                // if (!bookingId) throw new Error(`Unable to determine booking ID for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);


                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null;
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS,
                                            BOOKING_DATE_START: formattedBookingDateStart,
                                            BOOKING_DATE_END: formattedBookingDateEnd,
                                            CHECK_DATE_START: formattedCheckDateStart,
                                            EARLY_ACCESS_DATE: formattedEarlyAccessDate,
                                            PUBLISH_FOR_GUEST,
                                            IS_EARLY_ACCESS_REQUIRED,
                                            SHOW_DATE: item.SHOW_DATE,
                                            SHOW_TIME: formattedShowTime,
                                            USER_ID: item.USER_ID,
                                            USER_TYPE: item.USER_TYPE,
                                            LOAD_FROM_TUGOZ,
                                            TUGOZ_LAYOUT_ID
                                        }
                                    });
                                }

                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) {
                                    qrText += '?guest=true';
                                }

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = require('path').join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');
                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' }
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');


                                const updateQRQuery = `UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`;
                                await mm.executeDMLPromise(updateQRQuery, [qrFileName, EVENT_DETAILS_ID], "update_qr", connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: formattedShowTime,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Published event ${item.EVENT_NAME} updated by  ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (err) {
                                await mm.rollbackConnectionAwait(connection);
                                console.error(`❌ Error in processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, err);
                                throw err;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection)
                    await mm.commitConnectionAwait(connection);
                    // mm.sendDynamicEmail(5, result.insertId, supportKey)
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });

                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }
            } else {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection)
                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );

                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const {
                                    EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, CATEGORY_NAME, EVENT_NAME, SEAT_LAYOUT_JSON, EVENT_ID
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID: item.EVENT_DETAILS_ID, EVENT_ID: item.EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_FEE: item.BOOKING_FEE || 0, BOOKING_FEE_TYPE: item.BOOKING_FEE_TYPE || null, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: item.RESERVATION_MODE, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME: item.EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE
                                };

                                const upsertBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE 
                                    EVENT_DETAILS_ID = VALUES(EVENT_DETAILS_ID),
                                    EVENT_ID = VALUES(EVENT_ID),
                                    TOTAL_SEATS = VALUES(TOTAL_SEATS),
                                    SHOW_TIME = VALUES(SHOW_TIME),
                                    SHOW_DATE = VALUES(SHOW_DATE),
                                    VENUE_ID = VALUES(VENUE_ID),
                                    VENUE_CITY_ID = VALUES(VENUE_CITY_ID),
                                    VENUE_CITY = VALUES(VENUE_CITY),
                                    BOOKING_DATE_START = VALUES(BOOKING_DATE_START),
                                    BOOKING_DATE_END = VALUES(BOOKING_DATE_END),
                                    CHECK_DATE_START = VALUES(CHECK_DATE_START),
                                    EARLY_ACCESS_DATE = VALUES(EARLY_ACCESS_DATE),
                                    PUBLISH_FOR_GUEST = VALUES(PUBLISH_FOR_GUEST),
                                    IS_EARLY_ACCESS_REQUIRED = VALUES(IS_EARLY_ACCESS_REQUIRED),
                                    DURATION = VALUES(DURATION),
                                    VENUE_RESERVED_SEATS = VALUES(VENUE_RESERVED_SEATS) - RESERVER_SEAT_BOOKINGS,
                                    RESERVATION_MODE = VALUES(RESERVATION_MODE),
                                    USER_ID = VALUES(USER_ID),
                                    USER_TYPE = VALUES(USER_TYPE),
                                    TUGOZ_LAYOUT_ID = VALUES(TUGOZ_LAYOUT_ID),
                                    LOAD_FROM_TUGOZ = VALUES(LOAD_FROM_TUGOZ)
                                    `;
                                const bookingResults = await mm.executeDMLPromise(upsertBookingQuery, [bookingData, bookingData], supportKey, connection);
                                const existingPublishedEvent = await mm.executeDMLPromise("SELECT * FROM event_ticket_booking WHERE EVENT_ID = ? AND PUBLISH_FOR_GUEST = 0", [PUBLISH_EVENT[0].EVENT_ID], "123456789", connection);
                                if (!existingPublishedEvent || existingPublishedEvent.length === 0) {
                                    await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [0, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection);
                                }
                                let bookingId = bookingResults.insertId;

                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err;
                                    }
                                }

                                // if (!bookingId) {
                                //     await mm.rollbackConnectionAwait(connection);
                                //     throw new Error(`No booking ID found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                // }
                                // Update schedule details
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS,
                                            BOOKING_DATE_START: formattedBookingDateStart,
                                            BOOKING_DATE_END: formattedBookingDateEnd,
                                            CHECK_DATE_START: formattedCheckDateStart,
                                            EARLY_ACCESS_DATE: formattedEarlyAccessDate,
                                            PUBLISH_FOR_GUEST,
                                            IS_EARLY_ACCESS_REQUIRED,
                                            SHOW_DATE: item.SHOW_DATE,
                                            SHOW_TIME: formattedShowTime,
                                            USER_ID: item.USER_ID,
                                            USER_TYPE: item.USER_TYPE,
                                            LOAD_FROM_TUGOZ,
                                            TUGOZ_LAYOUT_ID,
                                        },
                                    });
                                }

                                // Generate QR code
                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) qrText += '?guest=true';

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = path.join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');

                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' },
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');


                                await mm.executeDMLPromise(`UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`, [qrFileName, EVENT_DETAILS_ID], supportKey, connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: item.SHOW_TIME,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Published event ${item.EVENT_NAME} updated by  ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (error) {

                                await mm.rollbackConnectionAwait(connection)
                                console.error(`Error processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, error);
                                throw error;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection);
                    // mm.sendDynamicEmail(5, result.insertId, supportKey)
                    await mm.commitConnectionAwait(connection);
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });

                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }


            }
        } else if (PUBLISH_EVENT[0].VENUE_HOSTING_TYPE == "C") {
            if (!PUBLISH_FOR_GUEST) {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection)

                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection)


                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );


                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const {
                                    EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, EVENT_ID, SEAT_LAYOUT_JSON, CATEGORY_NAME, EVENT_NAME
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID, EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: null, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE,
                                };



                                const updateBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                const result = await mm.executeDMLPromise(updateBookingQuery, [bookingData, bookingData], "insert_update_booking", connection);

                                let bookingId = updateBookingQuery.insertId;

                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err;
                                    }
                                }


                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null;
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS,
                                            BOOKING_DATE_START: formattedBookingDateStart,
                                            BOOKING_DATE_END: formattedBookingDateEnd,
                                            CHECK_DATE_START: formattedCheckDateStart,
                                            EARLY_ACCESS_DATE: formattedEarlyAccessDate,
                                            PUBLISH_FOR_GUEST,
                                            IS_EARLY_ACCESS_REQUIRED,
                                            SHOW_DATE: item.SHOW_DATE,
                                            SHOW_TIME: formattedShowTime,
                                            USER_ID: item.USER_ID,
                                            USER_TYPE: item.USER_TYPE,
                                            LOAD_FROM_TUGOZ,
                                            TUGOZ_LAYOUT_ID
                                        }
                                    });
                                }

                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) {
                                    qrText += '?guest=true';
                                }

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = require('path').join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');
                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' }
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');


                                const updateQRQuery = `UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`;
                                await mm.executeDMLPromise(updateQRQuery, [qrFileName, EVENT_DETAILS_ID], "update_qr", connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: item.SHOW_TIME,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Published event ${item.EVENT_NAME} updated by  ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (err) {
                                await mm.rollbackConnectionAwait(connection);
                                console.error(`❌ Error in processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, err);
                                throw err;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection)
                    await mm.commitConnectionAwait(connection);

                    // mm.sendDynamicEmail(5, result.insertId, supportKey)
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });
                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }

            } else {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection)

                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );

                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const { EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, CATEGORY_NAME, EVENT_NAME, SEAT_LAYOUT_JSON, EVENT_ID
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID: item.EVENT_DETAILS_ID, EVENT_ID: item.EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_FEE: item.BOOKING_FEE || 0, BOOKING_FEE_TYPE: item.BOOKING_FEE_TYPE || null, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: null, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME: item.EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE
                                };

                                // Upsert booking data
                                // const bookingResults = await new Promise((resolve, reject) => {
                                const upsertBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                // mm.executeDML(upsertBookingQuery, [bookingData, bookingData], supportKey, connection, (err, results) => {
                                //     if (err) {
                                //         mm.rollbackConnection(connection);
                                //         return reject(err);
                                //     } else {
                                //         resolve(results);
                                //     }
                                // });
                                const bookingResults = await mm.executeDMLPromise(upsertBookingQuery, [bookingData, bookingData], supportKey, connection);
                                // });

                                // Get booking ID
                                // let bookingId = bookingResults.insertId;
                                let bookingId = bookingResults.insertId;

                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err;
                                    }
                                }
                                const existingPublishedEvent = await mm.executeDMLPromise("SELECT * FROM event_ticket_booking WHERE EVENT_ID = ? AND PUBLISH_FOR_GUEST = 0", [PUBLISH_EVENT[0].EVENT_ID], "123456789", connection);
                                if (!existingPublishedEvent || existingPublishedEvent.length === 0) {
                                    await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [0, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection);
                                }
                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err; // or handle the error as needed
                                    }
                                }

                                if (!bookingId) {
                                    await mm.rollbackConnectionAwait(connection);
                                    throw new Error(`No booking ID found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                }


                                // Update schedule details
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS,
                                            BOOKING_DATE_START: formattedBookingDateStart,
                                            BOOKING_DATE_END: formattedBookingDateEnd,
                                            CHECK_DATE_START: formattedCheckDateStart,
                                            EARLY_ACCESS_DATE: formattedEarlyAccessDate,
                                            PUBLISH_FOR_GUEST,
                                            IS_EARLY_ACCESS_REQUIRED,
                                            SHOW_DATE: item.SHOW_DATE,
                                            SHOW_TIME: formattedShowTime,
                                            USER_ID: item.USER_ID,
                                            USER_TYPE: item.USER_TYPE,
                                            LOAD_FROM_TUGOZ,
                                            TUGOZ_LAYOUT_ID,
                                        },
                                    });
                                }

                                // Generate QR code
                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) qrText += '?guest=true';

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = path.join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');

                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' },
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');


                                await mm.executeDMLPromise(`UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`, [qrFileName, EVENT_DETAILS_ID], supportKey, connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: item.SHOW_TIME,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Published event ${item.EVENT_NAME} updated by  ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (error) {

                                await mm.rollbackConnectionAwait(connection)
                                console.error(`Error processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, error);
                                throw error;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection);

                    // mm.sendDynamicEmail(5, result.insertId, supportKey)
                    await mm.commitConnectionAwait(connection);
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });
                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }
            }
        }

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.BulkUpdate = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    var data = req.body.data;
    var BOOKING_STATUS = req.body.BOOKING_STATUS;
    const connection = mm.openConnection();

    try {
        for (const element1 of data) {
            const updatedeventScheduleDetails = await eventScheduleDetails.findByIdAndUpdate(
                element1.ID,
                { BOOKING_STATUS },
                { new: true }
            );
            if (!updatedeventScheduleDetails) {
                // stop everything and return immediately
                mm.rollbackConnection(connection);
                return res.status(404).json({
                    code: 404,
                    message: "eventScheduleDetails not found.",
                });
            }

            if (BOOKING_STATUS === 'SC') {
                try {
                    const eventScheduleDetailsData = await eventScheduleDetails.find({
                        EVENT_ID: element1.EVENT_ID,
                        BOOKING_STATUS: { $in: ['S', 'NS'] }
                    });

                    if (eventScheduleDetailsData.length > 0) {
                        mm.executeQueryData('select * from view_user_ticket_booking where EVENT_SCHEDULE_DETAILS_ID=?', element1.ID, supportKey, async (error, userTicketBookingDETAILS) => {
                            if (error) {
                                console.error("Failed to get booking detail:", error);
                            }
                            else {
                                await async.eachSeries(userTicketBookingDETAILS, async (element) => {
                                    const idStr = element.ID;
                                    const USER_ID = element.USER_ID

                                    await new Promise((resolve, reject) => {
                                        mm.executeQueryData('select * from view_event_ticket_bokking_details WHERE BOOKING_ID=?', idStr, supportKey, (error, result) => {
                                            if (error || !result || !result.length) {
                                                console.error("Failed to get booking detail:", error);
                                                return reject(error);
                                            }
                                            else {
                                                mm.executeQueryData('select * from member_email_preferences where EVENT_CANCELLATION_POSTPONE=1 and MEMBER_ID=?;', USER_ID, supportKey, (error, result1) => {
                                                    if (error || !result || !result.length) {
                                                        console.error("Failed to get booking detail:", error);
                                                        return reject(error);
                                                    }
                                                    else {
                                                        mm.executeQueryData('select * from member_whatsapp_preferences WHERE EVENT_CANCELLATION_POSTPONE=1 and MEMBER_ID=?', USER_ID, supportKey, (error, result2) => {
                                                            if (error || !result || !result.length) {
                                                                console.error("Failed to get booking detail:", error);
                                                                return reject(error);
                                                            }

                                                            if (result[0].EMAIL_ID && result[0].EMAIL_ID.trim() !== '' && result1.length > 0) {
                                                                // mm.sendDynamicEmail(8, result[0].ID, supportKey);
                                                            }
                                                            function formatDate(inputDateStr) {
                                                                const date = new Date(inputDateStr);

                                                                const options = {
                                                                    weekday: 'short',
                                                                    day: 'numeric',
                                                                    month: 'short',
                                                                    year: 'numeric',
                                                                    hour: 'numeric',
                                                                    minute: '2-digit',
                                                                    hour12: true,
                                                                };

                                                                return date.toLocaleString('en-US', options).replace(',', '');
                                                            }
                                                            if (result2.length > 0) {
                                                                const CONTENTSID = 'HX510c4b9731c15f6628dfa4040296ec49';
                                                                const BODY = JSON.stringify({
                                                                    '1': result[0].EVENT_NAME,
                                                                    '2': `${formatDate(result[0].SHOW_DATE_TIME)}`,
                                                                    '3': result[0].VENUE_NAME,
                                                                    '4': result[0].BOOKING_CODE
                                                                });

                                                                if (result[0].MOBILE_NUMBER) {
                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, result[0].EVENT_NAME, result[0].VENUE_NAME, element.SHOW_DATE, element.SHOW_TIME, USER_ID, (err, wsmsResult) => {
                                                                        if (err) {
                                                                            console.error("WA send error:", err);
                                                                        } else {
                                                                            console.log("WA sent:", wsmsResult);
                                                                        }
                                                                    });
                                                                }

                                                                resolve();
                                                            }
                                                        }
                                                        );
                                                    }
                                                }
                                                );
                                            }
                                        }
                                        );
                                    });
                                });
                            }
                        }
                        );
                    } else {
                        await new Promise((resolve, reject) => {
                            mm.executeQueryData(
                                'update global_search_data set IS_VISIBLE=0 where GLOBAL_ID=?',
                                element1.EVENT_ID,
                                supportKey,
                                (error) => {
                                    if (error) {
                                        console.log(error)
                                        return reject(error);
                                    }
                                    else {
                                        mm.executeQueryData('select * from view_user_ticket_booking where EVENT_SCHEDULE_DETAILS_ID=?', element1.ID, supportKey, async (error, userTicketBookingDETAILS) => {

                                            if (error) {
                                                console.error("Failed to get booking detail:", error);
                                            }
                                            else {
                                                await async.eachSeries(userTicketBookingDETAILS, async (element) => {
                                                    const idStr = element.ID;
                                                    const USER_ID = element.USER_ID

                                                    await new Promise((resolve, reject) => {
                                                        mm.executeQueryData('select * from view_event_ticket_bokking_details WHERE BOOKING_ID=?', idStr, supportKey, (error, result) => {
                                                            if (error || !result || !result.length) {
                                                                console.error("Failed to get booking detail:", error);
                                                                return reject(error);
                                                            }
                                                            else {
                                                                mm.executeQueryData('select * from member_email_preferences where EVENT_CANCELLATION_POSTPONE=1 and MEMBER_ID=?;', USER_ID, supportKey, (error, result1) => {
                                                                    if (error || !result || !result.length) {
                                                                        console.error("Failed to get booking detail:", error);
                                                                        return reject(error);
                                                                    }
                                                                    else {
                                                                        mm.executeQueryData('select * from member_whatsapp_preferences WHERE EVENT_CANCELLATION_POSTPONE=1 and MEMBER_ID=?', USER_ID, supportKey, (error, result2) => {
                                                                            if (error || !result || !result.length) {
                                                                                console.error("Failed to get booking detail:", error);
                                                                                return reject(error);
                                                                            }

                                                                            if (result[0].EMAIL_ID && result[0].EMAIL_ID.trim() !== '' && result1.length > 0) {
                                                                                // mm.sendDynamicEmail(8, result[0].ID, supportKey);
                                                                            }
                                                                            function formatDate(inputDateStr) {
                                                                                const date = new Date(inputDateStr);

                                                                                const options = {
                                                                                    weekday: 'short',
                                                                                    day: 'numeric',
                                                                                    month: 'short',
                                                                                    year: 'numeric',
                                                                                    hour: 'numeric',
                                                                                    minute: '2-digit',
                                                                                    hour12: true,
                                                                                };

                                                                                return date.toLocaleString('en-US', options).replace(',', '');
                                                                            }
                                                                            if (result2.length > 0) {
                                                                                const CONTENTSID = 'HX510c4b9731c15f6628dfa4040296ec49';
                                                                                const BODY = JSON.stringify({
                                                                                    '1': result[0].EVENT_NAME,
                                                                                    '2': `${formatDate(result[0].SHOW_DATE_TIME)}`,
                                                                                    '3': result[0].VENUE_NAME,
                                                                                    '4': result[0].BOOKING_CODE
                                                                                });

                                                                                if (result[0].MOBILE_NUMBER) {
                                                                                    mm.sendWASMS(element.USER_MOBILE_NUMBER, BODY, CONTENTSID, result[0].EVENT_NAME, result[0].VENUE_NAME, element.SHOW_DATE, element.SHOW_TIME, USER_ID, (err, wsmsResult) => {
                                                                                        if (err) {
                                                                                            console.error("WA send error:", err);
                                                                                        } else {
                                                                                            console.log("WA sent:", wsmsResult);
                                                                                        }
                                                                                    });
                                                                                }

                                                                                resolve();
                                                                            }
                                                                        }
                                                                        );
                                                                    }
                                                                }
                                                                );
                                                            }
                                                        }
                                                        );
                                                    });
                                                });
                                            }
                                        }
                                        );
                                    }
                                }
                            );
                        });

                    }
                    resolve();
                } catch (error) {
                    console.error("Error in cancellation processing:", error);
                    mm.rollbackConnection(connection);
                    return res.status(400).json({
                        code: 400,
                        message: "Failed to send cancellation emails.",
                    });
                }
            } else if (BOOKING_STATUS === 'BS' || BOOKING_STATUS === 'C') {
                const eventScheduleDetailsData = await eventScheduleDetails.find({
                    EVENT_ID: element1.EVENT_ID,
                    BOOKING_STATUS: { $in: ['S'] },
                    PUBLISH_FOR_GUEST: false
                });
                if (eventScheduleDetailsData.length > 0) {
                    await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            'update global_search_data set IS_VISIBLE=0 where GLOBAL_ID=?',
                            element1.EVENT_ID,
                            supportKey,
                            (error) => {
                                if (error) return reject(error);
                                resolve();
                            }
                        );
                    });

                } else {
                    console.log("Updated global_search_data for EVENT_ID:", element1.EVENT_ID);

                }
            } else if (BOOKING_STATUS === 'S') {
                const schedulePublicEvent = await eventScheduleDetails.find({
                    EVENT_ID: updatedeventScheduleDetails.EVENT_ID,
                    BOOKING_STATUS: "S",
                    PUBLISH_FOR_GUEST: false

                })

                let visible = 0;
                if (schedulePublicEvent.length > 0) {
                    visible = 1;
                }
                await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `update global_search_data set IS_VISIBLE=${visible} where GLOBAL_ID=?`,
                        element1.EVENT_ID,
                        supportKey,
                        (error) => {
                            if (error) return reject(error);
                            resolve();
                        }
                    );
                });
            }
            const statusMessages = {
                S: "Booking has started",
                BS: "Booking has been stopped",
                SC: "Event has been cancelled",
                C: "Event has been completed"
            };

            const activityData = {
                EVENT_ID: element1.EVENT_ID,
                EVENT_NAME: element1.EVENT_NAME,
                VENUE_ID: element1.VENUE_ID,
                VENUE_NAME: element1.VENUE_NAME,
                SHOW_DATE: element1.SHOW_DATE,
                SHOW_TIME: element1.SHOW_TIME,
                ORGANISER_ID: element1.USER_ID,
                ORGANISER_NAME: element1.USER_NAME,
                CREATED_DATE: mm.getSystemDate(),
                LOG_TEXT: `The event "${element1.EVENT_NAME}" ${statusMessages[BOOKING_STATUS]} by ${element1.USER_NAME}.`,
                SCHEDULE_EVENT_ID: element1.ID
            };
            const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
            await neweventOrganiserMapping.save();
        }

        // ✅ Only one final response here
        mm.commitConnection(connection);
        return res.status(200).json({
            code: 200,
            message: "Bulk update completed successfully."
        });

    } catch (error) {
        console.error("Error in bulk publish:", error);
        mm.rollbackConnection(connection);
        res.status(500).send({
            code: 500,
            message: "Something went wrong during bulk publishing.",
            error: error.message
        });
    }
};

exports.BulkPublishEvent = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    const connection = await mm.openConnectionAwait();
    try {
        const PUBLISH_EVENT = req.body.PUBLISH_EVENT;

        if (!PUBLISH_EVENT || !Array.isArray(PUBLISH_EVENT)) {
            await mm.rollbackConnectionAwait(connection);
            return res.status(400).send({
                code: 400,
                message: "PUBLISH_EVENT array is required.",
            });
        }
        // Process each event sequentially to avoid connection conflicts
        const results = [];
        for (const data of PUBLISH_EVENT) {
            try {
                // Validate required fields
                if (!data.EVENT_DETAILS_ID || !data.EVENT_ID || !data.CATEGORY_NAME) {
                    throw new Error(`Missing required fields for event: EVENT_DETAILS_ID, EVENT_ID, or CATEGORY_NAME`);
                }
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, data.EVENT_ID, data.CATEGORY_NAME], "123456789", connection);
                if (data.VENUE_ID) {
                    await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, data.VENUE_ID, 'Venues'], "123456789", connection);
                }
                // Update event schedule
                if (data.SCHEDULE_EVENT_ID) {
                    await eventSchedule.findOneAndUpdate(
                        { _id: data.SCHEDULE_EVENT_ID },
                        { $set: { IS_PUBLISHED: data.IS_PUBLISHED } }
                    );
                }
                // Process booking data
                const bookingData = {
                    EVENT_DETAILS_ID: data.EVENT_DETAILS_ID, EVENT_ID: data.EVENT_ID, TOTAL_SEATS: data.TOTAL_SEATS, SHOW_TIME: data.SHOW_TIME, SHOW_DATE: data.SHOW_DATE, VENUE_ID: data.VENUE_ID, VENUE_CITY_ID: data.VENUE_CITY_ID, VENUE_CITY: data.VENUE_CITY, BOOKING_DATE_START: data.BOOKING_DATE_START, BOOKING_DATE_END: data.BOOKING_DATE_END, CHECK_DATE_START: data.CHECK_DATE_START, EARLY_ACCESS_DATE: data.EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST: data.PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED: data.IS_EARLY_ACCESS_REQUIRED, DURATION: data.DURATION, VENUE_RESERVED_SEATS: data.VENUE_RESERVED_SEATS, RESERVATION_MODE: data.VENUE_HOSTING_TYPE == "U" ? data.RESERVATION_MODE : null, USER_ID: data.USER_ID, USER_TYPE: data.USER_TYPE, TUGOZ_LAYOUT_ID: data.TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ: data.LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME: data.EVENT_NAME, HOSTING_TYPE: data.VENUE_HOSTING_TYPE
                };

                const updateBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                const bookingId = await mm.executeDMLPromise(updateBookingQuery, [bookingData, bookingData], "insert_update_booking", connection)

                // Process seat layout
                if (data.SEAT_LAYOUT_JSON) {
                    let seatLayouts = [];
                    try {
                        seatLayouts = typeof data.SEAT_LAYOUT_JSON === 'string'
                            ? JSON.parse(data.SEAT_LAYOUT_JSON)
                            : [];
                    } catch (e) {
                        throw new Error(`Invalid SEAT_LAYOUT_JSON for EVENT_DETAILS_ID ${data.EVENT_DETAILS_ID}`);
                    }
                    if (data.VENUE_HOSTING_TYPE == "U") {
                        const seatInsertData = seatLayouts.map(seat => ([
                            bookingId.insertId,
                            seat.SEAT_PRICE,
                            seat.SEAT_TYPE,
                            seat.SEAT_TYPE_NAME,
                            seat.CAPACITY,
                            seat.MAX_TICKETS,
                            seat.AVAILABLE_SEATS,
                            seat.RESERVED_SEATS,
                            seat.PLAN_SEATS,
                            seat.REGULAR_SEATS,
                            seat.EDIT_ON ? 1 : 0,
                            seat.BOOKING_FEE_TYPE,
                            seat.BOOKING_FEE,
                            seat.TOTAL_BOOKED,
                            seat.REGULAR_BOOKED,
                            seat.PLAN_BOOKED
                        ]));


                        // MySQL bulk insert query
                        const insertQuery = `INSERT INTO event_uncharted_seatlayout_details (EVENT_TICKET_BOOKING_ID,SEAT_PRICE,SEAT_TYPE,SEAT_TYPE_NAME,CAPACITY,MAX_TICKETS,AVAILABLE_SEATS,RESERVED_SEATS,PLAN_SEATS,REGULAR_SEATS,EDIT_ON,BOOKING_FEE_TYPE,BOOKING_FEE,TOTAL_BOOKED,REGULAR_BOOKED,PLAN_BOOKED )VALUES ?`;

                        await mm.executeDMLPromise(insertQuery, [seatInsertData], "insert_seat", connection);
                    }
                    if (data.VENUE_HOSTING_TYPE == "C") {
                        try {
                            const jsonData = JSON.parse(data.SEAT_LAYOUT_JSON);

                            const normalizeValue = (val) => {
                                if (val === true) return 1;
                                if (val === false) return 0;
                                return val;
                            };

                            const flattenSeat = (layout, row, seat) => {
                                let record = {};
                                record["EVENT_TICKET_BOOKING_ID"] = bookingId.insertId;

                                Object.keys(layout).forEach(k => {
                                    if (k !== "R") record[k] = normalizeValue(layout[k]);
                                });

                                Object.keys(row).forEach(k => {
                                    if (k !== "ST") record[`R_${k}`] = normalizeValue(row[k]);
                                });

                                Object.keys(seat).forEach(k => {
                                    record[`S_${k}`] = normalizeValue(seat[k]);
                                });

                                return record;
                            };

                            // Collect ALL columns from all seats (fix for S_PR missing issue)
                            let allColumnsSet = new Set();
                            let dataset = [];

                            for (const layout of jsonData) {
                                for (const row of layout.R || []) {
                                    for (const seat of row.ST || []) {
                                        const element = flattenSeat(layout, row, seat);
                                        Object.keys(element).forEach(k => allColumnsSet.add(k));
                                        dataset.push(element);
                                    }
                                }
                            }

                            const allColumns = Array.from(allColumnsSet);

                            if (allColumns.length === 0) {
                                throw new Error(`No seat data found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                            }

                            const valuesDataset = dataset.map(element =>
                                allColumns.map(col => {
                                    if (col.startsWith("S_") || col.startsWith("R_")) {
                                        // force missing boolean-like fields to 0 instead of null
                                        return element[col] ?? 0;
                                    }
                                    return element[col] ?? null;
                                })
                            );

                            const sql = `INSERT INTO charted_seat_layout (${allColumns.join(",")}) VALUES ?`;
                            await mm.executeDMLPromise(sql, [valuesDataset], supportKey, connection);

                        } catch (err) {
                            console.error("Error processing seat layout:", err);
                            throw err;
                        }
                    }
                }
                // Update schedule details
                if (data.EVENT_DETAILS_ID && data.BOOKING_STATUS) {
                    const moment = require('moment');

                    const formattedBookingDateStart = moment(data.BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                    const formattedBookingDateEnd = moment(data.BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                    const formattedCheckDateStart = moment(data.CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                    const formattedEarlyAccessDate = data.EARLY_ACCESS_DATE ? moment(data.EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null;
                    const formattedShowTime = moment(data.SHOW_TIME, "HH:mm:ss").format("hh:mm A");
                    await eventScheduleDetailsService.findByIdAndUpdate(
                        data.EVENT_DETAILS_ID,
                        {
                            $set: {
                                BOOKING_STATUS: data.BOOKING_STATUS, BOOKING_DATE_START: formattedBookingDateStart, BOOKING_DATE_END: formattedBookingDateEnd, CHECK_DATE_START: formattedCheckDateStart, EARLY_ACCESS_DATE: formattedEarlyAccessDate, PUBLISH_FOR_GUEST: data.PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED: data.IS_EARLY_ACCESS_REQUIRED, SHOW_DATE: data.SHOW_DATE, SHOW_TIME: formattedShowTime, USER_ID: data.USER_ID, USER_TYPE: data.USER_TYPE, LOAD_FROM_TUGOZ: data.LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID: data.TUGOZ_LAYOUT_ID
                            }
                        }
                    );
                }

                // Generate QR code
                const categorySlug = data.CATEGORY_NAME.replace(/\s+/g, '-');
                const eventSlug = data.EVENT_NAME.replace(/\s+/g, '-');
                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${data.EVENT_ID}`;
                if (data.PUBLISH_FOR_GUEST === true) {
                    qrText += '?guest=true';
                }

                const qrFileName = `publishedQR_${data.EVENT_DETAILS_ID}.jpg`;
                const qrFilePath = require('path').join(__dirname, '../../uploads/publishQR', qrFileName);
                const QRCode = require('qrcode');

                await QRCode.toFile(qrFilePath, qrText, {
                    color: { dark: '#000', light: '#FFF' }
                });
                // const qrBuffer = await QRCode.toBuffer(qrText, {
                //     color: { dark: '#000', light: '#FFF' }
                // });

                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');
                await new Promise((resolve, reject) => {
                    mm.executeDML("UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?", [qrFileName, data.EVENT_DETAILS_ID], "update_qr", connection, (err) => err ? reject(err) : resolve());
                });

                const moment = require('moment');
                const formattedShowTime = moment(data.SHOW_TIME, "HH:mm:ss").format("hh:mm A");
                const activityData = {
                    EVENT_ID: data.EVENT_ID,
                    EVENT_NAME: data.EVENT_NAME,
                    VENUE_ID: data.VENUE_ID,
                    VENUE_NAME: data.VENUE_NAME,
                    SHOW_DATE: data.SHOW_DATE,
                    SHOW_TIME: formattedShowTime,
                    ORGANISER_ID: req.body.USER_ID,
                    ORGANISER_NAME: req.body.USER_NAME,
                    CREATED_DATE: mm.getSystemDate(),
                    LOG_TEXT: `Scheduled event ${data.EVENT_NAME} was published by ${req.body.USER_NAME}`,
                    SCHEDULE_EVENT_ID: data.EVENT_DETAILS_ID
                };
                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                await neweventOrganiserMapping.save();
                results.push({
                    EVENT_DETAILS_ID: data.EVENT_DETAILS_ID,
                    qrFileName: qrFileName,
                    success: true
                });

            } catch (error) {
                await mm.rollbackConnectionAwait(connection);
                console.error(`Error processing event ${data.EVENT_DETAILS_ID}:`, error);
                results.push({
                    EVENT_DETAILS_ID: data.EVENT_DETAILS_ID,
                    error: error.message,
                    success: false
                });
            }
        }

        const EVENT_MASTER_ID = [...new Set(PUBLISH_EVENT.map(e => e.EVENT_ID))];

        // Update cities for all events
        const eventDetailsList = await eventScheduleDetailsService.find({
            EVENT_ID: { $in: EVENT_MASTER_ID },
            BOOKING_STATUS: 'S'
        });

        const citySet = new Set();
        for (const detail of eventDetailsList) {
            if (detail.VENUE_CITY) {
                citySet.add(detail.VENUE_CITY.trim());
            }
        }

        if (citySet.size > 0) {
            const cityNames = Array.from(citySet).join(', ');
            updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
        }

        // Insert schedule details for the first event (if needed)
        if (PUBLISH_EVENT.length > 0) {
            const firstEvent = PUBLISH_EVENT[0];
            const eventMaster = await event.find({ _id: firstEvent.EVENT_ID });

            if (eventMaster.length > 0) {
                await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, firstEvent.EVENT_ID, firstEvent.EVENT_NAME, firstEvent.VENUE_ID, firstEvent.VENUE_NAME, firstEvent.SHOW_DATE, firstEvent.SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection);
            }
        }
        await mm.commitConnectionAwait(connection);
        // Check if all were successful
        res.status(200).send({
            code: 200,
            message: "All events published successfully."
        });

    } catch (error) {
        await mm.rollbackConnectionAwait(connection);
        console.error("Error in bulk publish:", error);
        res.status(500).send({
            code: 500,
            message: "Something went wrong during bulk publishing.",
            error: error.message
        });
    }
};

exports.publishEvent = async (req, res) => {
    var supportKey = req.headers['supportkey'];
    try {
        const { SCHEDULE_MASTER_ID, PUBLISH_EVENT, EVENT_MASTER_ID, VENUE_ID, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION, SHOW_TIME, SHOW_DATE, USER_ID, USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ,
        } = req.body;

        if (!SCHEDULE_MASTER_ID || !PUBLISH_EVENT || !EVENT_MASTER_ID) {
            return res.send({
                code: 400,
                message: "Parameters are required for updating.",
            });
        }

        const connection = await mm.openConnectionAwait();
        // All checks passed, proceed with existing publish logic
        if (PUBLISH_EVENT[0].VENUE_HOSTING_TYPE == "U") {
            if (!PUBLISH_FOR_GUEST) {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection);
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection);

                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );
                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const { EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, EVENT_ID, SEAT_LAYOUT_JSON, CATEGORY_NAME, EVENT_NAME
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID, EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: item.RESERVATION_MODE, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE,
                                };

                                const updateBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                const result = await mm.executeDMLPromise(updateBookingQuery, [bookingData, bookingData], "insert_update_booking", connection);

                                const bookingId = result.insertId;
                                if (!bookingId) throw new Error(`Unable to determine booking ID for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);

                                // Parse SEAT_LAYOUT_JSON
                                let seatLayouts = [];
                                try {
                                    seatLayouts = typeof SEAT_LAYOUT_JSON === 'string' ? JSON.parse(SEAT_LAYOUT_JSON) : [];
                                } catch (e) {
                                    throw new Error(`Invalid SEAT_LAYOUT_JSON for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                }

                                if (LOAD_FROM_TUGOZ == false) {
                                    const insertSeatQuery = `INSERT INTO event_uncharted_seatlayout_details (EVENT_TICKET_BOOKING_ID, SEAT_PRICE, SEAT_TYPE, SEAT_TYPE_NAME, CAPACITY,MAX_TICKETS, AVAILABLE_SEATS, RESERVED_SEATS, PLAN_SEATS, REGULAR_SEATS,EDIT_ON, BOOKING_FEE_TYPE, BOOKING_FEE, TOTAL_BOOKED, REGULAR_BOOKED, PLAN_BOOKED) VALUES ?    `;

                                    const seatValues = seatLayouts.map(seat => [bookingId, seat.SEAT_PRICE, seat.SEAT_TYPE, seat.SEAT_TYPE_NAME, seat.CAPACITY, seat.MAX_TICKETS, seat.AVAILABLE_SEATS, seat.RESERVED_SEATS, seat.PLAN_SEATS, seat.REGULAR_SEATS, seat.EDIT_ON ? 1 : 0, seat.BOOKING_FEE_TYPE, seat.BOOKING_FEE, seat.TOTAL_BOOKED, seat.REGULAR_BOOKED, seat.PLAN_BOOKED
                                    ]);
                                    await mm.executeDMLPromise(insertSeatQuery, [seatValues], "1212432134", connection);
                                }
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null;
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS, BOOKING_DATE_START: formattedBookingDateStart, BOOKING_DATE_END: formattedBookingDateEnd, CHECK_DATE_START: formattedCheckDateStart, EARLY_ACCESS_DATE: formattedEarlyAccessDate, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, SHOW_DATE: item.SHOW_DATE, SHOW_TIME: formattedShowTime, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID
                                        }
                                    });
                                }

                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) {
                                    qrText += '?guest=true';
                                }

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = require('path').join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');
                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' }
                                });
                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');
                                const updateQRQuery = `UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`;
                                await mm.executeDMLPromise(updateQRQuery, [qrFileName, EVENT_DETAILS_ID], "update_qr", connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: formattedShowTime,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Scheduled event ${item.EVENT_NAME} was published by ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (err) {
                                await mm.rollbackConnectionAwait(connection);
                                console.error(`❌ Error in processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, err);
                                throw err;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection)
                    await mm.commitConnectionAwait(connection);

                    //mm.sendDynamicEmail(5, result.insertId, supportKey)
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });

                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }
            }
            else {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection)

                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );

                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const { EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, CATEGORY_NAME, EVENT_NAME, SEAT_LAYOUT_JSON, EVENT_ID
                                } = item;

                                const bookingData = {
                                    EVENT_DETAILS_ID: item.EVENT_DETAILS_ID, EVENT_ID: item.EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_FEE: item.BOOKING_FEE || 0, BOOKING_FEE_TYPE: item.BOOKING_FEE_TYPE || null, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: item.RESERVATION_MODE, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME: item.EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE
                                };

                                // Upsert booking data
                                const upsertBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                const bookingResults = await mm.executeDMLPromise(upsertBookingQuery, [bookingData, bookingData], supportKey, connection);


                                const existingPublishedEvent = await mm.executeDMLPromise("SELECT * FROM event_ticket_booking WHERE EVENT_ID = ? AND PUBLISH_FOR_GUEST = 0", [PUBLISH_EVENT[0].EVENT_ID], "123456789", connection);
                                if (!existingPublishedEvent || existingPublishedEvent.length === 0) {
                                    await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [0, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME], "123456789", connection);
                                }
                                // Get booking ID
                                let bookingId = bookingResults.insertId;

                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err; // or handle the error as needed
                                    }
                                }

                                if (!bookingId) {
                                    await mm.rollbackConnectionAwait(connection);
                                    throw new Error(`No booking ID found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                }

                                // Parse and insert seat layout
                                let seatLayouts = [];
                                try {
                                    seatLayouts = JSON.parse(SEAT_LAYOUT_JSON || '[]');
                                } catch (e) {
                                    throw new Error(`Invalid SEAT_LAYOUT_JSON for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                }
                                if (LOAD_FROM_TUGOZ == false) {
                                    const insertSeatQuery = `INSERT INTO event_uncharted_seatlayout_details (EVENT_TICKET_BOOKING_ID, SEAT_PRICE, SEAT_TYPE, SEAT_TYPE_NAME, CAPACITY,MAX_TICKETS, AVAILABLE_SEATS, RESERVED_SEATS, PLAN_SEATS, REGULAR_SEATS,EDIT_ON, BOOKING_FEE_TYPE, BOOKING_FEE, TOTAL_BOOKED, REGULAR_BOOKED, PLAN_BOOKED) VALUES ?    `;

                                    const seatValues = seatLayouts.map(seat => [bookingId, seat.SEAT_PRICE, seat.SEAT_TYPE, seat.SEAT_TYPE_NAME, seat.CAPACITY, seat.MAX_TICKETS, seat.AVAILABLE_SEATS, seat.RESERVED_SEATS, seat.PLAN_SEATS, seat.REGULAR_SEATS, seat.EDIT_ON ? 1 : 0, seat.BOOKING_FEE_TYPE, seat.BOOKING_FEE, seat.TOTAL_BOOKED, seat.REGULAR_BOOKED, seat.PLAN_BOOKED
                                    ]);
                                    await mm.executeDMLPromise(insertSeatQuery, [seatValues], "1212432134", connection);

                                }
                                // Update schedule details
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: {
                                            BOOKING_STATUS: item.BOOKING_STATUS, BOOKING_DATE_START: formattedBookingDateStart, BOOKING_DATE_END: formattedBookingDateEnd, CHECK_DATE_START: formattedCheckDateStart, EARLY_ACCESS_DATE: formattedEarlyAccessDate, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, SHOW_DATE: item.SHOW_DATE, SHOW_TIME: formattedShowTime, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID,
                                        },
                                    });
                                }

                                // Generate QR code
                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) qrText += '?guest=true';

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = path.join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');

                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' },
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');
                                // Update QR code in database
                                // await new Promise((resolve, reject) => {
                                //     mm.executeDML(`UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`, [qrFileName, EVENT_DETAILS_ID], supportKey, connection,
                                //         (err, result) => {
                                //             if (err) {
                                //                 mm.rollbackConnection(connection);
                                //                 return reject(err);
                                //             } else {
                                //                 resolve();
                                //             }
                                //         }
                                //     );
                                // });
                                await mm.executeDMLPromise(`UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`, [qrFileName, EVENT_DETAILS_ID], supportKey, connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: formattedShowTime,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Scheduled event ${item.EVENT_NAME} was published by ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (error) {

                                await mm.rollbackConnectionAwait(connection)
                                console.error(`Error processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, error);
                                throw error;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection);
                    //mm.sendDynamicEmail(5, result.insertId, supportKey)
                    await mm.commitConnectionAwait(connection);
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });

                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }


            }
        } else if (PUBLISH_EVENT[0].VENUE_HOSTING_TYPE == "C") {
            let bookingId = 0;
            if (!PUBLISH_FOR_GUEST) {
                await mm.executeDMLPromise(
                    "UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?",
                    [1, EVENT_MASTER_ID, PUBLISH_EVENT[0]?.CATEGORY_NAME],
                    "123456789",
                    connection
                );
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection);
                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );
                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const { EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, EVENT_ID, SEAT_LAYOUT_JSON, CATEGORY_NAME, EVENT_NAME } = item;

                                const bookingData = { EVENT_DETAILS_ID, EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: null, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE, };
                                const updateBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                const result = await mm.executeDMLPromise(updateBookingQuery, [bookingData, bookingData], "insert_update_booking", connection);
                                bookingId = result.insertId;
                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err; // or handle the error as needed
                                    }
                                }
                                try {
                                    const jsonData = JSON.parse(SEAT_LAYOUT_JSON);

                                    const normalizeValue = (val) => {
                                        if (val === true) return 1;
                                        if (val === false) return 0;
                                        return val;
                                    };

                                    const flattenSeat = (layout, row, seat) => {
                                        let record = {};
                                        record["EVENT_TICKET_BOOKING_ID"] = bookingId;

                                        Object.keys(layout).forEach(k => {
                                            if (k !== "R") record[k] = normalizeValue(layout[k]);
                                        });

                                        Object.keys(row).forEach(k => {
                                            if (k !== "ST") record[`R_${k}`] = normalizeValue(row[k]);
                                        });

                                        Object.keys(seat).forEach(k => {
                                            record[`S_${k}`] = normalizeValue(seat[k]);
                                        });

                                        return record;
                                    };

                                    // Collect ALL columns from all seats (fix for S_PR missing issue)
                                    let allColumnsSet = new Set();
                                    let dataset = [];

                                    for (const layout of jsonData) {
                                        for (const row of layout.R || []) {
                                            for (const seat of row.ST || []) {
                                                const element = flattenSeat(layout, row, seat);
                                                Object.keys(element).forEach(k => allColumnsSet.add(k));
                                                dataset.push(element);
                                            }
                                        }
                                    }

                                    const allColumns = Array.from(allColumnsSet);

                                    if (allColumns.length === 0) {
                                        throw new Error(`No seat data found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                    }

                                    const valuesDataset = dataset.map(element =>
                                        allColumns.map(col => {
                                            if (col.startsWith("S_") || col.startsWith("R_")) {
                                                // force missing boolean-like fields to 0 instead of null
                                                return element[col] ?? 0;
                                            }
                                            return element[col] ?? null;
                                        })
                                    );

                                    const sql = `INSERT INTO charted_seat_layout (${allColumns.join(",")}) VALUES ?`;
                                    await mm.executeDMLPromise(sql, [valuesDataset], supportKey, connection);

                                } catch (err) {
                                    console.error("Error processing seat layout:", err);
                                    throw err;
                                }
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null;
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: { BOOKING_STATUS: item.BOOKING_STATUS, BOOKING_DATE_START: formattedBookingDateStart, BOOKING_DATE_END: formattedBookingDateEnd, CHECK_DATE_START: formattedCheckDateStart, EARLY_ACCESS_DATE: formattedEarlyAccessDate, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, SHOW_DATE: item.SHOW_DATE, SHOW_TIME: formattedShowTime, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID }
                                    });
                                }

                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) { qrText += '?guest=true'; }

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = require('path').join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');
                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' }
                                });
                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');
                                const updateQRQuery = `UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`;
                                await mm.executeDMLPromise(updateQRQuery, [qrFileName, EVENT_DETAILS_ID], "update_qr", connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: formattedShowTime,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Scheduled event ${item.EVENT_NAME} was published by ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (err) {
                                await mm.rollbackConnectionAwait(connection);
                                console.error(`❌ Error in processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, err);
                                throw err;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }
                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }
                    const eventMaster = await event.find({ _id: { $in: EVENT_MASTER_ID } });
                    const result = await mm.executeDMLPromise(
                        `INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1],
                        supportKey,
                        connection
                    );
                    await mm.commitConnectionAwait(connection);
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });
                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }
            } else {
                await mm.executeDMLPromise("UPDATE global_search_data SET IS_VISIBLE = ? WHERE GLOBAL_ID = ? AND GLOBAL_TYPE = ?", [1, PUBLISH_EVENT[0]?.VENUE_ID, 'Venues'], "123456789", connection)
                try {
                    await eventSchedule.findOneAndUpdate(
                        { _id: SCHEDULE_MASTER_ID },
                        { $set: { IS_PUBLISHED: req.body.IS_PUBLISHED } }
                    );
                    const savePublishEvent = await Promise.all(
                        PUBLISH_EVENT.map(async (item) => {
                            try {
                                const { EVENT_DETAILS_ID, BOOKING_FEE, BOOKING_FEE_TYPE, CATEGORY_NAME, EVENT_NAME, SEAT_LAYOUT_JSON, EVENT_ID } = item;

                                const bookingData = { EVENT_DETAILS_ID: item.EVENT_DETAILS_ID, EVENT_ID: item.EVENT_ID, TOTAL_SEATS: item.TOTAL_SEATS, SHOW_TIME: item.SHOW_TIME, SHOW_DATE: item.SHOW_DATE, VENUE_ID: item.VENUE_ID, VENUE_CITY_ID: item.VENUE_CITY_ID, VENUE_CITY: item.VENUE_CITY, BOOKING_FEE: item.BOOKING_FEE || 0, BOOKING_FEE_TYPE: item.BOOKING_FEE_TYPE || null, BOOKING_DATE_START, BOOKING_DATE_END, CHECK_DATE_START, EARLY_ACCESS_DATE, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, DURATION: item.DURATION, VENUE_RESERVED_SEATS: item.VENUE_RESERVED_SEATS, RESERVATION_MODE: null, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, TUGOZ_LAYOUT_ID, LOAD_FROM_TUGOZ, CLIENT_ID: 1, EVENT_NAME: item.EVENT_NAME, HOSTING_TYPE: item.VENUE_HOSTING_TYPE };
                                // Upsert booking data
                                const upsertBookingQuery = `INSERT INTO event_ticket_booking SET ? ON DUPLICATE KEY UPDATE ?`;
                                const bookingResults = await mm.executeDMLPromise(upsertBookingQuery, [bookingData, bookingData], supportKey, connection);
                                // Get booking ID
                                let bookingId = bookingResults.insertId;
                                if (!bookingId) {
                                    try {
                                        const rows = await mm.executeDMLPromise(`SELECT ID FROM event_ticket_booking WHERE EVENT_DETAILS_ID = ?`, [EVENT_DETAILS_ID], supportKey, connection);
                                        bookingId = rows[0]?.ID;
                                    } catch (err) {
                                        await mm.rollbackConnectionAwait(connection);
                                        throw err; // or handle the error as needed
                                    }
                                }
                                try {
                                    const jsonData = JSON.parse(SEAT_LAYOUT_JSON);
                                    const flattenSeat = (layout, row, seat) => {
                                        let record = {};
                                        record["EVENT_TICKET_BOOKING_ID"] = bookingId;

                                        Object.keys(layout).forEach(k => {
                                            if (k !== "R") record[k] = layout[k];
                                        });

                                        Object.keys(row).forEach(k => {
                                            if (k !== "ST") record[`R_${k}`] = row[k];
                                        });

                                        Object.keys(seat).forEach(k => {
                                            record[`S_${k}`] = seat[k];
                                        });

                                        return record;
                                    };
                                    let firstSeatRecord = null;
                                    outerLoop:
                                    for (const layout of jsonData) {
                                        for (const row of layout.R || []) {
                                            for (const seat of row.ST || []) {
                                                firstSeatRecord = flattenSeat(layout, row, seat);
                                                break outerLoop;
                                            }
                                        }
                                    }
                                    if (!firstSeatRecord) {
                                        throw new Error(`No seat data found for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}`);
                                    }
                                    const allColumns = Object.keys(firstSeatRecord);
                                    let dataset = []
                                    for (const layout of jsonData) {
                                        for (const row of layout.R || []) {
                                            for (const seat of row.ST || []) {
                                                const element = flattenSeat(layout, row, seat);
                                                const values = allColumns.map(col => element[col] ?? null);
                                                dataset.push(values)
                                            }
                                        }
                                    }
                                    const sql = `insert into charted_seat_layout (${allColumns.join(",")}) values ?`;
                                    await mm.executeDMLPromise(sql, [dataset], supportKey, connection);

                                } catch (err) {
                                    mm.rollbackConnectionAwait(connection)
                                    console.error(`Error saving seat layout for EVENT_DETAILS_ID ${EVENT_DETAILS_ID}:`, err);
                                    throw err;
                                }
                                // Update schedule details
                                const moment = require('moment');
                                const formattedBookingDateStart = moment(BOOKING_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedBookingDateEnd = moment(BOOKING_DATE_END).format("YYYY-MM-DD hh:mm A");
                                const formattedCheckDateStart = moment(CHECK_DATE_START).format("YYYY-MM-DD hh:mm A");
                                const formattedEarlyAccessDate = EARLY_ACCESS_DATE ? moment(EARLY_ACCESS_DATE).format("YYYY-MM-DD hh:mm A") : null
                                const formattedShowTime = moment(item.SHOW_TIME, "HH:mm:ss").format("hh:mm A");

                                if (item.EVENT_DETAILS_ID && item.BOOKING_STATUS) {
                                    await eventScheduleDetailsService.findByIdAndUpdate(item.EVENT_DETAILS_ID, {
                                        $set: { BOOKING_STATUS: item.BOOKING_STATUS, BOOKING_DATE_START: formattedBookingDateStart, BOOKING_DATE_END: formattedBookingDateEnd, CHECK_DATE_START: formattedCheckDateStart, EARLY_ACCESS_DATE: formattedEarlyAccessDate, PUBLISH_FOR_GUEST, IS_EARLY_ACCESS_REQUIRED, SHOW_DATE: item.SHOW_DATE, SHOW_TIME: formattedShowTime, USER_ID: item.USER_ID, USER_TYPE: item.USER_TYPE, LOAD_FROM_TUGOZ, TUGOZ_LAYOUT_ID },
                                    });
                                }
                                // Generate QR code
                                const categorySlug = CATEGORY_NAME.replace(/\s+/g, '-');
                                const eventSlug = EVENT_NAME.replace(/\s+/g, '-');
                                let qrText = `${process.env.FRONTEND_WEB_URL}/explore/all/${categorySlug}/${eventSlug}/${EVENT_ID}`;
                                if (PUBLISH_FOR_GUEST === true) qrText += '?guest=true';

                                const qrFileName = `publishedQR_${EVENT_DETAILS_ID}.jpg`;
                                const qrFilePath = path.join(__dirname, '../../uploads/publishQR', qrFileName);
                                const QRCode = require('qrcode');

                                await QRCode.toFile(qrFilePath, qrText, {
                                    color: { dark: '#000', light: '#FFF' },
                                });

                                // const qrBuffer = await QRCode.toBuffer(qrText, {
                                //     color: { dark: '#000', light: '#FFF' }
                                // });

                                // uploadFilesTos3(qrBuffer, qrFileName, 'publishQR');
                                await mm.executeDMLPromise(`UPDATE event_ticket_booking SET PUBLISHED_QR_CODE = ? WHERE EVENT_DETAILS_ID = ?`, [qrFileName, EVENT_DETAILS_ID], supportKey, connection);
                                const activityData = {
                                    EVENT_ID: item.EVENT_ID,
                                    EVENT_NAME: item.EVENT_NAME,
                                    VENUE_ID: item.VENUE_ID,
                                    VENUE_NAME: item.VENUE_NAME,
                                    SHOW_DATE: item.SHOW_DATE,
                                    SHOW_TIME: formattedShowTime,
                                    ORGANISER_ID: req.body.USER_ID,
                                    ORGANISER_NAME: req.body.USER_NAME,
                                    CREATED_DATE: mm.getSystemDate(),
                                    LOG_TEXT: `Scheduled event ${item.EVENT_NAME} was published by ${req.body.USER_NAME}`,
                                    SCHEDULE_EVENT_ID: item.EVENT_DETAILS_ID
                                };

                                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                                await neweventOrganiserMapping.save();
                                return { EVENT_DETAILS_ID, qrFileName };
                            } catch (error) {
                                await mm.rollbackConnectionAwait(connection)
                                console.error(`Error processing EVENT_DETAILS_ID ${item.EVENT_DETAILS_ID}:`, error);
                                throw error;
                            }
                        })
                    );

                    const eventDetailsList = await eventScheduleDetailsService.find({
                        EVENT_ID: { $in: EVENT_MASTER_ID },
                        BOOKING_STATUS: 'S'
                    });

                    const citySet = new Set();
                    for (const detail of eventDetailsList) {
                        if (detail.VENUE_CITY) {
                            citySet.add(detail.VENUE_CITY.trim());
                        }
                    }

                    if (citySet.size > 0) {
                        const cityNames = Array.from(citySet).join(', ');
                        updateGlobalData(EVENT_MASTER_ID.toString(), cityNames);
                    }

                    const eventMaster = await event.find({
                        _id: { $in: EVENT_MASTER_ID }
                    });
                    const result = await mm.executeDMLPromise(`INSERT INTO event_schedule_details (ORGANIZER_ID, ORGANIZER_NAME, EVENT_ID, EVENT_NAME, VENUE_ID, VENUE_NAME, SHOW_DATE, SHOW_TIME, EMAIL_ID, CLIENT_ID) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [eventMaster[0].ORGANISER_ID, eventMaster[0].ORGANISER_NAME, req.body.PUBLISH_EVENT[0].EVENT_ID, req.body.PUBLISH_EVENT[0].EVENT_NAME, req.body.PUBLISH_EVENT[0].VENUE_ID, req.body.PUBLISH_EVENT[0].VENUE_NAME, req.body.PUBLISH_EVENT[0].SHOW_DATE, req.body.PUBLISH_EVENT[0].SHOW_TIME, 'digambar.patil@gttdata.ai, amit.shinde@gttdata.ai', 1], supportKey, connection);
                    await mm.commitConnectionAwait(connection);
                    res.send({
                        code: 200,
                        message: "Event published successfully.",
                        qrDetails: savePublishEvent.map(d => ({
                            EVENT_DETAILS_ID: d.EVENT_DETAILS_ID,
                            QR_FILE: d.qrFileName
                        }))
                    });
                } catch (err) {
                    await mm.rollbackConnectionAwait(connection);
                    console.log("Error in publishing event:", err);
                    res.send({
                        code: 400,
                        message: "Event update not successful.",
                    });
                }
            }
        }

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getSectionWiseReport32 = async (req, res) => {
    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : 1;
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : 10;

    var start = (pageIndex - 1) * pageSize;
    var end = start + pageSize;

    let filter = req.body.filter ? req.body.filter : '';
    let EVENT_ID = req.body.EVENT_ID;
    let SHOW_DATE = req.body.SHOW_DATE;
    let SHOW_TIME = req.body.SHOW_TIME;
    let HOSTING_TYPE = req.body.HOSTING_TYPE;
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var supportKey = req.headers['supportkey'];
    const connection = mm.openConnection();
    try {
        if (IS_FILTER_WRONG == "0") {
            if (HOSTING_TYPE) {
                mm.executeDML("SET SESSION group_concat_max_len = 1000000", "", supportKey, connection, async (err) => {
                    if (err) {
                        mm.rollbackConnection(connection);
                        console.log("Failed to set group_concat_max_len", err);
                        return res.send({ code: 500, message: "Internal error" });
                    }
                    if (HOSTING_TYPE == "U") {
                        mm.executeDML(
                            `SELECT eusd.SEAT_TYPE_NAME,
                        eusd.CAPACITY AS TOTAL_SEATS,
                        MAX(eusd.SEAT_PRICE) AS BASE_PRICE,
                        IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0) BOOKING_FEE,
                        IFNULL(SUM(utb.CGSTPrice),0) CGST,
                        IFNULL(SUM(utb.SGSTPrice),0) SGST,
                        IFNULL(SUM(utb.IGSTPrice),0) IGST,
                        IFNULL(SUM(utb.DISCOUNT),0) COUPON_DISCOUNT,
                        IFNULL(SUM(utb.DISCOUNT_AMOUNT),0) MEMBERSHIP_DISCOUNT,
                        (IFNULL(SUM(utb.AMOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)) AS TOTAL_REVENUE,
                        GROUP_CONCAT(utb.BOOKING_DATA) AS BOOKING_DATA_JSON
                 FROM event_uncharted_seatlayout_details eusd
                 LEFT JOIN event_ticket_booking etb 
                   ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID
                 LEFT JOIN user_ticket_booking utb 
                   ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                 WHERE etb.EVENT_ID = ?
                   AND etb.SHOW_DATE = ?
                   AND etb.SHOW_TIME = ?
                 GROUP BY eusd.SEAT_TYPE_NAME, eusd.CAPACITY`, [EVENT_ID, SHOW_DATE, SHOW_TIME],
                            supportKey, connection,
                            (error, results1) => {
                                if (error) {

                                    log("SQL Error:", error);
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: "Failed to get events count."
                                    });
                                }

                                results1.forEach(r => {
                                    r.BOOKED_SEATS = 0;
                                    if (r.BOOKING_DATA_JSON) {
                                        let all = r.BOOKING_DATA_JSON.split("],").map(s => {
                                            try { return JSON.parse(s.endsWith("]") ? s : s + "]"); }
                                            catch { return []; }
                                        });

                                        all.flat().forEach(b => {
                                            if (b.SECTION_NAME === r.SEAT_TYPE_NAME) {
                                                r.BOOKED_SEATS += parseInt(b.NO_OF_TICKETS || 0);
                                            }
                                        });
                                    }
                                    delete r.BOOKING_DATA_JSON;
                                });

                                let pagedData = results1.slice(start, end);
                                mm.commitConnection(connection);
                                res.send({
                                    code: 200,
                                    message: "success",
                                    count: results1.length,
                                    data: pagedData
                                });
                            }
                        );
                    } else if (HOSTING_TYPE == "C") {
                        const getDataQuery = `SELECT eusd.SN, COUNT(eusd.id) AS TOTAL_SEATS, eusd.S_SP AS BASE_PRICE, IFNULL(SUM(utb.DISCOUNT), 0) COUPON_DISCOUNT, IFNULL(SUM(utb.DISCOUNT_AMOUNT), 0) MEMBERSHIP_DISCOUNT FROM charted_seat_layout eusd LEFT JOIN event_ticket_booking etb ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID LEFT JOIN user_ticket_booking utb ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                                        WHERE etb.EVENT_ID = ? AND etb.SHOW_DATE = ? AND etb.SHOW_TIME = ? GROUP BY eusd.SN,eusd.S_SP`;
                        const QueryResult = await mm.executeDMLPromise(getDataQuery, [EVENT_ID, SHOW_DATE, SHOW_TIME], supportKey, connection);

                        if (QueryResult.length > 0) {
                            mm.commitConnection(connection);
                            res.send({
                                code: 200,
                                message: "success",
                                count: QueryResult.length,
                                data: QueryResult
                            });
                        } else {
                            mm.rollbackConnection(connection);
                            res.send({
                                code: 400,
                                message: "Failed to get events data."
                            });
                        }
                    }
                });
            }else{
                mm.rollbackConnection(connection);
                return res.send({ code: 400, message: "Provided hosting type is invalid" });
            }
        } else {
            mm.rollbackConnection(connection);
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        log("Outer Exception:", error);
        mm.rollbackConnection(connection);
        res.send({ code: 500, message: "Something went wrong." });
    }
};

exports.getCancelledEvents = async (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'etb.ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " GROUP BY etb.ID order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    let detailsFilter = { BOOKING_STATUS: 'SC' };
    const ORGANISER_ID = req.body.ORGANISER_ID;
    const EVENT_ID = req.body.EVENT_ID;
    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            if (ORGANISER_ID) {
                if (!EVENT_ID || EVENT_ID.trim() === "") {
                    try {
                        // const events = await event.find(
                        //     { ORGANISER_ID: parseInt(ORGANISER_ID) },
                        //     { _id: 1 }
                        // );
                        const events = await eventOrganiserMapping.find({ ORGANISER_ID: parseInt(ORGANISER_ID), STATUS: true }).lean().select("EVENT_ID");

                        if (events && events.length > 0) {
                            const eventIds = events.map(event => new mongoose.Types.ObjectId(event.EVENT_ID));
                            detailsFilter.EVENT_ID = { $in: eventIds };
                        } else {
                            return res.send({
                                "code": 200,
                                "message": "success",
                                "count": 0,
                                "data": []
                            });
                        }
                    } catch (dbError) {
                        console.log(dbError);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                } else {
                    detailsFilter.EVENT_ID = new mongoose.Types.ObjectId(EVENT_ID);
                }
            }

            // console.log("detailsFilter.................", detailsFilter)
            const result = await eventScheduleDetails.find(
                detailsFilter,
                { _id: 1 }
            );

            const scheduleIds = result.map(doc => `"${doc._id.toString()}"`);
            if (!scheduleIds.length) {
                return res.send({
                    code: 200,
                    message: "No cancelled schedules found.",
                    count: 0,
                    data: []
                });
            }

            mm.executeQuery(`select count(*) as cnt from event_ticket_booking etb where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${countCriteria}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get events count.",
                    });
                }
                else {
                    mm.executeQuery(`select etb.EVENT_ID,etb.SHOW_DATE,etb.SHOW_TIME,etb.BOOKED_SEATS,IFNULL(SUM(utb.AMOUNT),0)TOTAL_BASE_PRICE,IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0)TOTAL_BOOKING_FEE,IFNULL(SUM(utb.CGSTPrice),0)TOTAL_CGST,IFNULL(SUM(utb.SGSTPrice),0)TOTAL_SGST,IFNULL(SUM(utb.IGSTPrice),0)TOTAL_IGST, IFNULL(SUM(utb.DISCOUNT),0)COUPON_DISCOUNT,IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)MEMBERSHIP_DISCOUNT,IFNULL(SUM(utb.TOTAL_AMOUNT),0)TOTAL_REVENUE,IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS, etb.TOTAL_SEATS AS AVAILABLE_FOR_BOOKING from event_ticket_booking etb left join user_ticket_booking utb on etb.ID=utb.EVENT_TICKET_BOOKING_ID  where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${criteria}`, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get event information."
                            });
                        }
                        else {
                            const eventIds = results.map(r => r.EVENT_ID?.toString());

                            const eventMasterData = await event.find(
                                { _id: { $in: eventIds } },
                                { _id: 1, EVENT_NAME: 1 }
                            );

                            const eventNameMap = {};
                            eventMasterData.forEach(event => {
                                eventNameMap[event._id.toString()] = event.EVENT_NAME;
                            });

                            const enrichedResults = results.map(r => ({
                                ...r,
                                EVENT_NAME: eventNameMap[r.EVENT_ID?.toString()] || ''
                            }));

                            res.send({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": enrichedResults
                            });
                        }
                    });
                }
            });
        }
        else {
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
}


exports.getSectionWiseReport1309 = async (req, res) => {
    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : 1;
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : 10;

    var start = (pageIndex - 1) * pageSize;
    var end = start + pageSize;

    let filter = req.body.filter ? req.body.filter : '';
    let EVENT_ID = req.body.EVENT_ID;
    let SHOW_DATE = req.body.SHOW_DATE;
    let SHOW_TIME = req.body.SHOW_TIME;
    let HOSTING_TYPE = req.body.HOSTING_TYPE;
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var supportKey = req.headers['supportkey'];
    const connection = mm.openConnection();
    try {
        if (IS_FILTER_WRONG == "0") {
            if (HOSTING_TYPE) {
                mm.executeDML("SET SESSION group_concat_max_len = 1000000", "", supportKey, connection, async (err) => {
                    if (err) {
                        mm.rollbackConnection(connection);
                        console.log("Failed to set group_concat_max_len", err);
                        return res.send({ code: 500, message: "Internal error" });
                    }
                    if (HOSTING_TYPE == "U") {
                        mm.executeDML(
                            `SELECT eusd.SEAT_TYPE_NAME,
                        eusd.CAPACITY AS TOTAL_SEATS,
                        MAX(eusd.SEAT_PRICE) AS BASE_PRICE,
                        IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0) BOOKING_FEE,
                        IFNULL(SUM(utb.CGSTPrice),0) CGST,
                        IFNULL(SUM(utb.SGSTPrice),0) SGST,
                        IFNULL(SUM(utb.IGSTPrice),0) IGST,
                        IFNULL(SUM(utb.DISCOUNT),0) COUPON_DISCOUNT,
                        IFNULL(SUM(utb.DISCOUNT_AMOUNT),0) MEMBERSHIP_DISCOUNT,
                        IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS,
                        (IFNULL(SUM(utb.AMOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)) AS TOTAL_REVENUE,
                        GROUP_CONCAT(utb.BOOKING_DATA) AS BOOKING_DATA_JSON
                 FROM event_uncharted_seatlayout_details eusd
                 LEFT JOIN event_ticket_booking etb 
                   ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID
                 LEFT JOIN user_ticket_booking utb 
                   ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                 WHERE etb.EVENT_ID = ?
                   AND etb.SHOW_DATE = ?
                   AND etb.SHOW_TIME = ?
                 GROUP BY eusd.SEAT_TYPE_NAME, eusd.CAPACITY`, [EVENT_ID, SHOW_DATE, SHOW_TIME],
                            supportKey, connection,
                            (error, results1) => {
                                if (error) {

                                    log("SQL Error:", error);
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: "Failed to get events count."
                                    });
                                }

                                results1.forEach(r => {
                                    r.BOOKED_SEATS = 0;
                                    if (r.BOOKING_DATA_JSON) {
                                        let all = r.BOOKING_DATA_JSON.split("],").map(s => {
                                            try { return JSON.parse(s.endsWith("]") ? s : s + "]"); }
                                            catch { return []; }
                                        });

                                        all.flat().forEach(b => {
                                            if (b.SECTION_NAME === r.SEAT_TYPE_NAME) {
                                                r.BOOKED_SEATS += parseInt(b.NO_OF_TICKETS || 0);
                                            }
                                        });
                                    }
                                    delete r.BOOKING_DATA_JSON;
                                });

                                let pagedData = results1.slice(start, end);
                                mm.commitConnection(connection);
                                res.send({
                                    code: 200,
                                    message: "success",
                                    count: results1.length,
                                    data: pagedData
                                });
                            }
                        );
                    } else if (HOSTING_TYPE == "C") {
                        const getDataQuery = `SELECT eusd.SN, COUNT(eusd.id) AS TOTAL_SEATS, eusd.S_SP AS BASE_PRICE, COALESCE(MAX(utb_agg.COUPON_DISCOUNT),0) AS COUPON_DISCOUNT, COALESCE(MAX(utb_agg.MEMBERSHIP_DISCOUNT),0) AS MEMBERSHIP_DISCOUNT, COALESCE(MAX(utb_agg.BOOKED_SEATS),0) AS BOOKED_SEATS FROM charted_seat_layout eusd JOIN event_ticket_booking etb ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID LEFT JOIN (SELECT EVENT_TICKET_BOOKING_ID, SECTION_NAMES, SUM(DISCOUNT) AS COUPON_DISCOUNT, SUM(DISCOUNT_AMOUNT) AS MEMBERSHIP_DISCOUNT, SUM(NUMBERS_OF_SEATS) AS BOOKED_SEATS FROM user_ticket_booking GROUP BY EVENT_TICKET_BOOKING_ID, SECTION_NAMES) utb_agg ON utb_agg.EVENT_TICKET_BOOKING_ID = etb.ID AND utb_agg.SECTION_NAMES = eusd.SN
                                        WHERE etb.EVENT_ID = ? AND etb.SHOW_DATE = ? AND etb.SHOW_TIME = ? GROUP BY eusd.SN,eusd.S_SP`;
                        const QueryResult = await mm.executeDMLPromise(getDataQuery, [EVENT_ID, SHOW_DATE, SHOW_TIME], supportKey, connection);

                        if (QueryResult.length > 0) {
                            mm.commitConnection(connection);
                            res.send({
                                code: 200,
                                message: "success",
                                count: QueryResult.length,
                                data: QueryResult
                            });
                        } else {
                            mm.rollbackConnection(connection);
                            res.send({
                                code: 400,
                                message: "Failed to get events data."
                            });
                        }
                    }
                });
            }else{
                mm.rollbackConnection(connection);
                return res.send({ code: 400, message: "Provided hosting type is invalid" });
            }
        } else {
            mm.rollbackConnection(connection);
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        log("Outer Exception:", error);
        mm.rollbackConnection(connection);
        res.send({ code: 500, message: "Something went wrong." });
    }
};


exports.getSectionWiseReport = async (req, res) => {
    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : 1;
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : 10;

    var start = (pageIndex - 1) * pageSize;
    var end = start + pageSize;

    let filter = req.body.filter ? req.body.filter : '';
    let EVENT_ID = req.body.EVENT_ID;
    let SHOW_DATE = req.body.SHOW_DATE;
    let SHOW_TIME = req.body.SHOW_TIME;
    let HOSTING_TYPE = req.body.HOSTING_TYPE;
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var supportKey = req.headers['supportkey'];
    const connection = mm.openConnection();
    try {
        if (IS_FILTER_WRONG == "0") {
            if (HOSTING_TYPE) {
                mm.executeDML("SET SESSION group_concat_max_len = 1000000", "", supportKey, connection, async (err) => {
                    if (err) {
                        mm.rollbackConnection(connection);
                        console.log("Failed to set group_concat_max_len", err);
                        return res.send({ code: 500, message: "Internal error" });
                    }
                    if (HOSTING_TYPE == "U") {
                        mm.executeDML(
                            `SELECT eusd.SEAT_TYPE_NAME,
                        eusd.CAPACITY AS TOTAL_SEATS,
                        MAX(eusd.SEAT_PRICE) AS BASE_PRICE,
                        IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0) BOOKING_FEE,
                        IFNULL(SUM(utb.CGSTPrice),0) CGST,
                        IFNULL(SUM(utb.SGSTPrice),0) SGST,
                        IFNULL(SUM(utb.IGSTPrice),0) IGST,
                        IFNULL(SUM(utb.DISCOUNT),0) COUPON_DISCOUNT,
                        IFNULL(SUM(utb.DISCOUNT_AMOUNT),0) MEMBERSHIP_DISCOUNT,
                        IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS,
                        (IFNULL(SUM(utb.AMOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT),0) 
                          - IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)) AS TOTAL_REVENUE,
                        GROUP_CONCAT(utb.BOOKING_DATA) AS BOOKING_DATA_JSON
                 FROM event_uncharted_seatlayout_details eusd
                 LEFT JOIN event_ticket_booking etb 
                   ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID
                 LEFT JOIN user_ticket_booking utb 
                   ON etb.ID = utb.EVENT_TICKET_BOOKING_ID
                 WHERE etb.EVENT_ID = ?
                   AND etb.SHOW_DATE = ?
                   AND etb.SHOW_TIME = ?
                 GROUP BY eusd.SEAT_TYPE_NAME, eusd.CAPACITY`, [EVENT_ID, SHOW_DATE, SHOW_TIME],
                            supportKey, connection,
                            (error, results1) => {
                                if (error) {

                                    log("SQL Error:", error);
                                    mm.rollbackConnection(connection);
                                    return res.send({
                                        code: 400,
                                        message: "Failed to get events count."
                                    });
                                }

                                results1.forEach(r => {
                                    r.BOOKED_SEATS = 0;
                                    if (r.BOOKING_DATA_JSON) {
                                        let all = r.BOOKING_DATA_JSON.split("],").map(s => {
                                            try { return JSON.parse(s.endsWith("]") ? s : s + "]"); }
                                            catch { return []; }
                                        });

                                        all.flat().forEach(b => {
                                            if (b.SECTION_NAME === r.SEAT_TYPE_NAME) {
                                                r.BOOKED_SEATS += parseInt(b.NO_OF_TICKETS || 0);
                                            }
                                        });
                                    }
                                    delete r.BOOKING_DATA_JSON;
                                });

                                let pagedData = results1.slice(start, end);
                                mm.commitConnection(connection);
                                res.send({
                                    code: 200,
                                    message: "success",
                                    count: results1.length,
                                    data: pagedData
                                });
                            }
                        );
                    } else if (HOSTING_TYPE == "C") {
                        const getDataQuery = `SELECT eusd.SN, COUNT(eusd.id) AS TOTAL_SEATS, eusd.S_SP AS BASE_PRICE, COALESCE(MAX(utb_agg.COUPON_DISCOUNT),0) AS COUPON_DISCOUNT, COALESCE(MAX(utb_agg.MEMBERSHIP_DISCOUNT),0) AS MEMBERSHIP_DISCOUNT, COALESCE(MAX(utb_agg.BOOKED_SEATS),0) AS BOOKED_SEATS FROM charted_seat_layout eusd JOIN event_ticket_booking etb ON eusd.EVENT_TICKET_BOOKING_ID = etb.ID LEFT JOIN (SELECT EVENT_TICKET_BOOKING_ID, SECTION_NAMES, SUM(DISCOUNT) AS COUPON_DISCOUNT, SUM(DISCOUNT_AMOUNT) AS MEMBERSHIP_DISCOUNT, SUM(NUMBERS_OF_SEATS) AS BOOKED_SEATS FROM user_ticket_booking GROUP BY EVENT_TICKET_BOOKING_ID, SECTION_NAMES) utb_agg ON utb_agg.EVENT_TICKET_BOOKING_ID = etb.ID AND utb_agg.SECTION_NAMES = eusd.SN
                                        WHERE etb.EVENT_ID = ? AND etb.SHOW_DATE = ? AND etb.SHOW_TIME = ? GROUP BY eusd.SN,eusd.S_SP`;
                        const QueryResult = await mm.executeDMLPromise(getDataQuery, [EVENT_ID, SHOW_DATE, SHOW_TIME], supportKey, connection);

                        if (QueryResult.length > 0) {
                            mm.commitConnection(connection);
                            res.send({
                                code: 200,
                                message: "success",
                                count: QueryResult.length,
                                data: QueryResult
                            });
                        } else {
                            mm.rollbackConnection(connection);
                            res.send({
                                code: 400,
                                message: "Failed to get events data."
                            });
                        }
                    }
                });
            }else{
                mm.rollbackConnection(connection);
                return res.send({ code: 400, message: "Provided hosting type is invalid" });
            }
        } else {
            mm.rollbackConnection(connection);
            res.send({ message: "Invalid filter parameter." });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        log("Outer Exception:", error);
        mm.rollbackConnection(connection);
        res.send({ code: 500, message: "Something went wrong." });
    }
};