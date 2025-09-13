const eventScheduleDetails = require("../../models/eventScheduleDetails");
const mm = require('../../utilities/globalModule')
const VenueMaster = require('../../models/venue');
const eventMaster = require('../../models/event');
const mongoose = require('mongoose');
const eventScheduleMaster = require('../../models/eventSchedule');
const eventOrganiserActivityLogService = require('../../models/eventOrganiserActivityLog');
var async = require('async')
const eventOrganiserMapping = require('../../models/eventOrganiserMapping');

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventScheduleDetails = new eventScheduleDetails(data);

        const savedeventScheduleDetails = await neweventScheduleDetails.save();
        if (!savedeventScheduleDetails) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventScheduleDetails.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventScheduleDetails information saved successfully."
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

exports.getWebNowShowingAndUpcomingEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "SHOW_DATE",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            filter = {},
            cityId,
            categoryId
        } = req.body;

        const parsedPageIndex = parseInt(pageIndex);
        const parsedPageSize = parseInt(pageSize);
        const skip = (parsedPageIndex - 1) * parsedPageSize;

        // Build common pipeline function
        const buildPipeline = (bookingStatus) => {
            const matchFilter = {
                ...filter,
                BOOKING_STATUS: bookingStatus
            };

            // Apply full-text search on searchFields
            if (searchValue && searchFields.length > 0) {
                const searchRegex = {
                    $or: searchFields.map(field => ({
                        [field]: { $regex: searchValue, $options: "i" }
                    }))
                };
                matchFilter.$and = matchFilter.$and || [];
                matchFilter.$and.push(searchRegex);
            }

            const pipeline = [
                { $match: matchFilter },

                // Lookup event details
                {
                    $lookup: {
                        from: "eventmasters",
                        let: { eventIdStr: "$EVENT_ID" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: ["$_id", { $toObjectId: "$$eventIdStr" }] }
                                }
                            }
                        ],
                        as: "eventDetails"
                    }
                },

                // Lookup venue details
                {
                    $lookup: {
                        from: "venuemasters",
                        let: { venueIdStr: "$VENUE_ID" },
                        pipeline: [
                            {
                                $match: {
                                    $expr: { $eq: ["$_id", { $toObjectId: "$$venueIdStr" }] }
                                }
                            }
                        ],
                        as: "venueDetails"
                    }
                },

                // Flatten joined data
                { $unwind: { path: "$eventDetails", preserveNullAndEmptyArrays: true } },
                { $unwind: { path: "$venueDetails", preserveNullAndEmptyArrays: true } }
            ];

            // Filter by cityId
            if (cityId) {
                pipeline.push({ $match: { VENUE_CITY_ID: parseInt(cityId) } });
            }

            // Filter by categoryId from eventDetails
            if (categoryId) {
                pipeline.push({ $match: { "eventDetails.CATEGORY_ID": categoryId } });
            }

            pipeline.push(
                {
                    $project: {
                        _id: 1,
                        SCHEDULE_EVENT_ID: 1,
                        VENUE_ID: 1,
                        BOOKING_STATUS: 1,
                        VENUE_CITY: 1,
                        VENUE_CITY_ID: 1,
                        SHOW_DATE: 1,
                        SHOW_TIME: 1,
                        EVENT_ID: 1,
                        eventDetails: {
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
                            TAGS_NAME: 1,
                            EVENT_SLUG: 1,
                            DURATION: 1,
                            CERTIFICATES: 1,
                            EVENT_IMAGE: 1
                        },
                        venueDetails: {
                            _id: 1,
                            VENUE_NAME: 1,
                            VENUE_SLUG: 1,
                            CITY_ID: 1,
                            LONGITUDE: 1,
                            LATITUDE: 1,
                            ADDRESS_DETAILS: 1,
                            BANNER_IMAGE: 1,
                            CITY_NAME: 1
                        }
                    }
                }
            );

            return pipeline;
        };

        // Get both categories in parallel
        const [nowShowing, upcoming] = await Promise.all([
            eventScheduleDetails.aggregate(buildPipeline("S")),
            eventScheduleDetails.aggregate(buildPipeline("NS"))
        ]);

        res.status(200).json({
            code: 200,
            message: "success",
            nowShowing,
            upcoming
        });

    } catch (error) {
        console.error("Aggregation error:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.getWebEventDetailsWithSchedules = async (req, res) => {
    try {
        const { eventId, cityId } = req.body;

        if (!eventId || !cityId) {
            return res.status(400).json({
                code: 400,
                message: "eventId and cityId are required in the request body."
            });
        }

        // Fetch Event Details
        const eventDetails = await eventmasters.findOne(
            { _id: eventId },
            {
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
                EVENT_SLUG: 1,
                DURATION: 1,
                CERTIFICATES: 1,
                EVENT_IMAGE: 1,
                DESCRIPTION: 1,
                CAST_AND_CREW: 1,
                SOCIAL_LINKS: 1
            }
        );

        if (!eventDetails) {
            return res.status(404).json({
                code: 404,
                message: "Event not found."
            });
        }

        // Fetch Schedules for Event in Given City
        const schedules = await eventScheduleDetails.aggregate([
            {
                $match: {
                    EVENT_ID: eventId,
                    VENUE_CITY_ID: parseInt(cityId)
                }
            },
            {
                $lookup: {
                    from: "venuemasters",
                    let: { venueIdStr: "$VENUE_ID" },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $eq: ["$_id", { $toObjectId: "$$venueIdStr" }] }
                            }
                        }
                    ],
                    as: "venueDetails"
                }
            },
            { $unwind: { path: "$venueDetails", preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    _id: 1,
                    SCHEDULE_EVENT_ID: 1,
                    VENUE_ID: 1,
                    VENUE_CITY: 1,
                    VENUE_CITY_ID: 1,
                    SHOW_DATE: 1,
                    SHOW_TIME: 1,
                    BOOKING_STATUS: 1,
                    venueDetails: {
                        _id: 1,
                        VENUE_NAME: 1,
                        VENUE_SLUG: 1,
                        CITY_ID: 1,
                        LONGITUDE: 1,
                        LATITUDE: 1,
                        ADDRESS_DETAILS: 1,
                        BANNER_IMAGE: 1,
                        CITY_NAME: 1
                    }
                }
            },
            { $sort: { SHOW_DATE: 1, SHOW_TIME: 1 } }
        ]);

        return res.status(200).json({
            code: 200,
            message: "Success",
            eventDetails,
            schedules
        });
    } catch (error) {
        console.error("Event details fetch error:", error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.getEvent = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id", // default sort field
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            filter = {},
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Build search filter if searchValue is provided
        let searchFilter = {};
        if (searchValue && searchFields.length > 0) {
            searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: 'i' }
                }))
            };
        }

        // Ensure base filter is an object
        const baseFilter = typeof filter === 'string' ? JSON.parse(filter) : filter;

        // Final $match filter
        const matchStage = {
            $match: {
                $and: [
                    baseFilter,
                    ...(Object.keys(searchFilter).length > 0 ? [searchFilter] : [])
                ]
            }
        };

        // Aggregation pipeline
        const pipeline = [
            {
                $lookup: {
                    from: "eventmasters", // collection name must be lowercase plural
                    localField: "EVENT_ID",
                    foreignField: "_id",
                    as: "event"
                }
            },
            { $unwind: "$event" }, // flatten the event array
            matchStage,
            { $sort: { [sortKey]: sortOrder } },
            { $skip: skip },
            { $limit: parseInt(pageSize) },
            {
                $project: {
                    // Fields from eventScheduleDetails
                    _id: 1,
                    SCHEDULE_EVENT_ID: 1,
                    VENUE_ID: 1,
                    VENUE_CITY: 1,
                    BOOKING_STATUS: 1,
                    SHOW_DATE: 1,
                    SHOW_TIME: 1,
                    EVENT_ID: 1,

                    // Fields from joined eventMaster
                    "event.EVENT_NAME": 1,
                    "event.RELEASE_DATE": 1,
                    "event.CATEGORY_NAME": 1,
                    "event.LANGUAGE_NAMES": 1,
                    "event.GENRE_NAMES": 1,
                    "event.EVENT_IMAGE": 1,
                    "event.BANNER_IMAGE": 1,
                    "event.TRAILER_URL": 1
                }
            }
        ];

        // Count total matching records without pagination
        const [countResult] = await eventScheduleDetails.aggregate([
            {
                $lookup: {
                    from: "eventmasters",
                    localField: "EVENT_ID",
                    foreignField: "_id",
                    as: "event"
                }
            },
            { $unwind: "$event" },
            matchStage,
            { $count: "totalCount" }
        ]);

        const totalCount = countResult?.totalCount || 0;

        // Fetch paginated results
        const data = await eventScheduleDetails.aggregate(pipeline);

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data
        });

    } catch (error) {
        console.error("Error in get():", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

/** getBooking date time( step 2 ) for multiple venues */
exports.getDateTimenew = async (req, res) => {
    try {
        const { VENUE_ID, EVENT_ID } = req.body;

        if (!VENUE_ID || !EVENT_ID) {
            console.log("Validation Error: Missing VENUE_ID or EVENT_ID"); // Added console
            return res.status(400).json({
                code: 400,
                message: "Both VENUE_ID and EVENT_ID are required"
            });
        }

        // Fetch all active schedules for this venue & event
        const schedules = await eventScheduleDetails.find({
            VENUE_ID,
            EVENT_ID,
            BOOKING_STATUS: "S"
        }).lean(); // Add .lean() if using Mongoose

        if (!schedules.length) {
            console.log("No schedules found for VENUE_ID:", VENUE_ID, "EVENT_ID:", EVENT_ID); // Added console
            return res.status(200).json({
                code: 200,
                message: "No schedules found",
                data: []
            });
        }

        // Group by SHOW_DATE
        const grouped = {};

        schedules.forEach(sch => {

            let dateKey;
            if (Object.prototype.toString.call(sch.SHOW_DATE) === '[object Date]') {
                dateKey = sch.SHOW_DATE.toISOString().split("T")[0];
            } else {
                dateKey = new Date(sch.SHOW_DATE).toISOString().split("T")[0];
            }

            if (!grouped[dateKey]) {
                grouped[dateKey] = [];
            }

            const timeEntry = { // Stored in a variable to log before pushing
                SHOW_TIME: sch.SHOW_TIME,
                EVENT_SCHEDULE_ID: sch._id,
                IS_EARLY_ACCESS_REQUIRED: sch.IS_EARLY_ACCESS_REQUIRED ?? false,
                BOOKING_DATE_END: sch.BOOKING_DATE_END ?? null,
                BOOKING_DATE_START: sch.BOOKING_DATE_START ?? null,
                EARLY_ACCESS_DATE: sch.EARLY_ACCESS_DATE ?? null
            };
            grouped[dateKey].push(timeEntry);
        });

        const result = Object.entries(grouped).map(([SHOW_DATE, TIMES]) => ({
            SHOW_DATE,
            TIMES
        }));

        res.status(200).json({
            code: 200,
            message: "success",
            data: result
        });

    } catch (error) {
        console.error("Error in getDateTime:", error); // Modified console log
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getLayoutById = async (req, res) => {
    try {
        const { _id } = req.body;

        if (!_id) {
            return res.status(400).json({
                code: 400,
                message: "_id is required in the request body."
            });
        }

        const data = await eventScheduleDetails.findById(_id).select('SEAT_LAYOUT_JSON');

        if (!data) {
            return res.status(404).json({
                code: 404,
                message: "No schedule found with the provided _id."
            });
        }

        res.status(200).json({
            code: 200,
            message: "success",
            data: data.SEAT_LAYOUT_JSON || null
        });

    } catch (error) {
        console.error("Error fetching SEAT_LAYOUT_JSON:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = []
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        let { VENUE_HOSTING_TYPE, SHOW_DATE_RANGE, ...mongoFilter } = filter;

        // Apply single date or range filter
        if (SHOW_DATE_RANGE && Array.isArray(SHOW_DATE_RANGE)) {
            if (SHOW_DATE_RANGE.length === 1) {
                // Single date match
                mongoFilter.SHOW_DATE = SHOW_DATE_RANGE[0];
            } else if (SHOW_DATE_RANGE.length === 2) {
                // Between two dates
                const [startDate, endDate] = SHOW_DATE_RANGE;
                mongoFilter.SHOW_DATE = { $gte: startDate, $lte: endDate };
            }
        }

        // Step 1: Fetch raw data - exclude SEAT_LAYOUT_JSON in the query itself
        let rawData = await eventScheduleDetails.find(mongoFilter)
            .select('-SEAT_LAYOUT_JSON') // This excludes the field from the query result
            .populate('EVENT_ID', 'EVENT_NAME CATEGORY_NAME');

        // Step 2: Transform raw data (simplified since we're not parsing SEAT_LAYOUT_JSON anymore)
        let schedules = rawData.map(item => {
            const doc = item.toObject();

            // Flatten EVENT_NAME
            if (doc.EVENT_ID && typeof doc.EVENT_ID === 'object') {
                doc.EVENT_NAME = doc.EVENT_ID.EVENT_NAME || null;
                doc.CATEGORY_NAME = doc.EVENT_ID.CATEGORY_NAME || null;
                doc.EVENT_ID = doc.EVENT_ID._id;

            } else {
                doc.EVENT_NAME = null;
            }

            return doc;
        });

        // Step 3: Sort by key
        if (sortKey) {
            schedules.sort((a, b) => {
                const valA = (a[sortKey] || '').toString().toLowerCase();
                const valB = (b[sortKey] || '').toString().toLowerCase();
                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });
        }

        // Step 4: Collect venue IDs
        const venueIds = [...new Set(schedules.map(item => item.VENUE_ID).filter(Boolean))];

        // Step 5: Fetch venue data
        const venues = await VenueMaster.find({ _id: { $in: venueIds } })
            .select('VENUE_NAME ADDRESS_DETAILS HOSTING_TYPE SCREEN_TYPE');

        const venueMap = {};
        venues.forEach(venue => {
            venueMap[venue._id.toString()] = {
                VENUE_NAME: venue.VENUE_NAME,
                VENUE_DETAILED_ADDRESS: venue.ADDRESS_DETAILS,
                VENUE_HOSTING_TYPE: venue.HOSTING_TYPE,
                VENUE_SCREEN_TYPE: venue.SCREEN_TYPE
            };
        });

        // Step 6: Enrich with venue info
        schedules = schedules.map(schedule => {
            const obj = schedule;
            const venueInfo = venueMap[obj.VENUE_ID] || {};
            obj.VENUE_NAME = venueInfo.VENUE_NAME || null;
            obj.VENUE_DETAILED_ADDRESS = venueInfo.VENUE_DETAILED_ADDRESS || null;
            obj.VENUE_HOSTING_TYPE = venueInfo.VENUE_HOSTING_TYPE || null;
            obj.VENUE_SCREEN_TYPE = venueInfo.VENUE_SCREEN_TYPE || null;

            // Ensure SEAT_LAYOUT_JSON is not included (just in case)
            if (obj.SEAT_LAYOUT_JSON) {
                delete obj.SEAT_LAYOUT_JSON;
            }

            return obj;
        });

        // Step 7: Apply VENUE_HOSTING_TYPE filter manually
        if (VENUE_HOSTING_TYPE) {
            schedules = schedules.filter(item => item.VENUE_HOSTING_TYPE === VENUE_HOSTING_TYPE);
        }

        // Step 8: Apply search filter
        if (searchValue && searchFields.length > 0) {
            const lowerSearch = searchValue.toLowerCase();
            schedules = schedules.filter(item =>
                searchFields.some(field =>
                    (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                )
            );
        }

        // Step 9: Paginate
        const totalCount = schedules.length;
        const paginatedData = schedules.slice(skip, skip + parseInt(pageSize));

        // Step 10: Send response
        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: paginatedData,
        });

    } catch (error) {
        console.error("Error in get schedule API:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

function executeQueryAsync(query, params, supportKey) {
    return new Promise((resolve, reject) => {
        mm.executeQueryData(query, params, supportKey, (err, results) => {
            if (err) return reject(err);
            resolve(results);
        });
    });
}

exports.delete = async (req, res) => {
    try {
        const { ID, SCHEDULE_EVENT_ID } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for deletion.",
            });
        }

        const deletedEventSchedule = await eventScheduleDetails.findByIdAndDelete(ID);
        const remainingDetails = await eventScheduleDetails.find({ SCHEDULE_EVENT_ID });

        if (remainingDetails.length === 0 && SCHEDULE_EVENT_ID) {
            await eventScheduleMaster.findByIdAndDelete(SCHEDULE_EVENT_ID);
        }

        return res.status(200).json({
            code: 200,
            message: "eventScheduleDetails deleted successfully.",
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getScheduleDetails = async (req, res) => {
    try {
        const {
            SECTION_ID,
            CATEGORY_ID,
            BOOKING_STATUS,
            filter,
            sortKey,
            sortValue,
            pageIndex = 1,
            pageSize = 10
        } = req.body;

        if (!SECTION_ID) {
            return res.status(400).json({
                code: 400,
                message: "SECTION_ID is required in the payload."
            });
        }

        const getMappedQuery = `SELECT EVENT_ID FROM website_section_mapping WHERE SECTION_ID = ${SECTION_ID}`;
        mm.executeQuery(getMappedQuery, "supportKey", async (error, mappedResults) => {
            if (error) {
                console.error("Error fetching mapped events:", error);
                return res.status(500).json({ code: 500, message: "Failed to fetch mapped events." });
            }

            const mappedEventIds = mappedResults.map(e => new mongoose.Types.ObjectId(e.EVENT_ID));
            const eventIdsWithSchedules = await eventScheduleMaster.distinct("EVENT_ID");
            const validEventIds = eventIdsWithSchedules
                .filter(id => !mappedEventIds.some(mId => mId.toString() === id.toString()))
                .map(id => new mongoose.Types.ObjectId(id));

            const query = { _id: { $in: validEventIds } };
            if (CATEGORY_ID) {
                query.CATEGORY_ID = parseInt(CATEGORY_ID);
            }
            if (filter && typeof filter === 'object') {
                Object.entries(filter).forEach(([key, value]) => {
                    query[key] = value;
                });
            }

            const totalCount = await eventMaster.countDocuments(query);

            const sortDirection = (sortValue === 'DESC' || sortValue === -1) ? -1 : 1;
            const sortField = sortKey || '_id';

            const events = await eventMaster.find(query)
                .sort({ [sortField]: sortDirection })
                .skip((pageIndex - 1) * pageSize)
                .limit(pageSize)
                .select(
                    '_id EVENT_NAME CATEGORY_ID CATEGORY_NAME SUB_CATEGORY_ID SUB_CATEGORY_NAME LANGUAGE_IDS LANGUAGE_NAMES GENRE_IDS GENRE_NAMES TAGS TAGS_NAMES EVENT_SLUG SEQUENCE_NO STATUS EVENT_IMAGE IS_DRAFT'
                );

            const enrichedEvents = await Promise.all(events.map(async (event) => {
                const schedules = await eventScheduleMaster.find({ EVENT_ID: event._id }).select(
                    '_id EVENT_ID EVENT_NAME IS_PUBLISHED'
                );

                const enrichedSchedules = await Promise.all(schedules.map(async (schedule) => {
                    const details = await eventScheduleDetails.find({
                        SCHEDULE_EVENT_ID: schedule._id,
                        ...(BOOKING_STATUS && { BOOKING_STATUS: BOOKING_STATUS })
                    }).select(
                        '_id SCHEDULE_EVENT_ID VENUE_ID BOOKING_STATUS VENUE_CITY VENUE_CITY_ID FREQUENCY SHOW_DATE SHOW_TIME EVENT_ID'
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

            const filtered = enrichedEvents.filter(e => e.eventSchedules.length > 0);
            const transformedEvents = transformEventData(filtered);

            res.status(200).json({
                code: 200,
                message: "success",
                count: totalCount,
                dataCount: transformedEvents.length,
                data: transformedEvents
            });
        });

    } catch (error) {
        console.error("Error in getScheduleDetails:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

function transformEventData(events) {
    return events.map(event => {
        const allDetails = event.eventSchedules.flatMap(schedule => schedule.eventScheduleDetails);

        if (allDetails.length === 0) {
            event.eventSchedules = [];
            return event;
        }

        const uniqueDates = [...new Set(allDetails.map(detail => detail.SHOW_DATE))].sort();
        const uniqueCities = [...new Set(allDetails.map(detail => detail.VENUE_CITY))];

        const formatDate = dateStr => {
            const [year, month, day] = dateStr.split("-");
            return `${day}-${month}-${year}`;
        };

        const startDate = formatDate(uniqueDates[0]);
        const endDate = formatDate(uniqueDates[uniqueDates.length - 1]);

        const firstSchedule = event.eventSchedules[0];

        event.eventSchedules = [{
            ...firstSchedule,
            eventScheduleDetails: [{
                SCHEDULE_EVENT_ID: firstSchedule?._id,
                SHOW_START_DATES: `${startDate} TO ${endDate}`,
                SHOW_CITIES: uniqueCities.join(', '),
                VENUE_ID: allDetails[0]?.VENUE_ID,
                BOOKING_STATUS: allDetails[0]?.BOOKING_STATUS,
                venu_details: allDetails[0]?.venu_details || {},
            }]
        }];

        return event;
    });
}

// modified to added AVAILABLE_FOR_BOOKING and BOOKED_SEATS from view_event_ticket_booking (I) --> 07-08-25
exports.getDateTime = async (req, res) => {
    try {
        const { VENUE_ID, EVENT_ID, PUBLISH_FOR_GUEST } = req.body;
        var supportKey = req.headers['supportkey'];
        if (!VENUE_ID || !EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "Both VENUE_ID and EVENT_ID are required"
            });
        }

        const systemDateStr = mm.getSystemDate();
        const now = new Date(systemDateStr);

        const schedules = await eventScheduleDetails.find({
            VENUE_ID,
            EVENT_ID,
            BOOKING_STATUS: "S",
            PUBLISH_FOR_GUEST
        });

        if (!schedules.length) {
            return res.status(200).json({
                code: 200,
                message: "No schedules found",
                data: []
            });
        }

        const upcomingSchedules = schedules.filter(sch => {
            const showDate = new Date(sch.SHOW_DATE);
            const timeMatch = sch.SHOW_TIME?.match(/(\d+):(\d+)\s?(AM|PM)/i);

            if (!timeMatch) return false;

            let [_, hour, minute, meridian] = timeMatch;
            hour = parseInt(hour, 10);
            minute = parseInt(minute, 10);

            if (meridian.toUpperCase() === 'PM' && hour < 12) hour += 12;
            if (meridian.toUpperCase() === 'AM' && hour === 12) hour = 0;

            showDate.setHours(hour, minute, 0, 0);

            const bookingEnd = sch.BOOKING_DATE_END ? new Date(sch.BOOKING_DATE_END) : null;

            return showDate >= now || (bookingEnd && bookingEnd >= now);
        });

        if (!upcomingSchedules.length) {
            return res.status(200).json({
                code: 200,
                message: "No upcoming schedules",
                data: []
            });
        }

        // Convert MongoDB ObjectId to strings for SQL query
        const scheduleIds = upcomingSchedules.map(sch => sch._id.toString());

        const bookingData = await new Promise((resolve, reject) => {
            mm.executeQueryData(
                `SELECT 
                    TOTAL_SEATS,
                    EVENT_DETAILS_ID,
                    BOOKED_SEATS,
                    AVAILABLE_FOR_BOOKING
                 FROM view_event_ticket_booking
                 WHERE EVENT_DETAILS_ID IN (?)`,
                scheduleIds,
                supportKey,
                (error, results) => error ? reject(error) : resolve(results)
            );
        });
        // Create a map for quick lookup
        const bookingMap = bookingData.reduce((map, item) => {
            map[item.EVENT_DETAILS_ID] = {
                BOOKED_SEATS: item.BOOKED_SEATS || 0,
                RESERVER_SEAT_BOOKINGS: item.RESERVER_SEAT_BOOKINGS || 0,
                AVAILABLE_FOR_BOOKING: item.AVAILABLE_FOR_BOOKING || 0,
                SEAT_LAYOUT_JSON: item.SEAT_LAYOUT_JSON || null,
                TOTAL_SEATS: item.TOTAL_SEATS || 0
            };
            return map;
        }, {});

        const grouped = {};

        upcomingSchedules.forEach(sch => {
            const dateKey = sch.SHOW_DATE;
            if (!grouped[dateKey]) grouped[dateKey] = [];

            const bookingInfo = bookingMap[sch._id.toString()] || {
                BOOKED_SEATS: sch.BOOKED_SEATS || 0, // Fallback to schedule's own BOOKED_SEATS
                RESERVER_SEAT_BOOKINGS: 0,
                AVAILABLE_FOR_BOOKING: sch.AVAILABLE_FOR_BOOKING,//0,
                SEAT_LAYOUT_JSON: sch.SEAT_LAYOUT_JSON || null, // Fallback to schedule's SEAT_LAYOUT_JSON
                TOTAL_SEATS: 0
            };

            grouped[dateKey].push({
                SHOW_TIME: sch.SHOW_TIME,
                EVENT_SCHEDULE_ID: sch._id,
                IS_EARLY_ACCESS_REQUIRED: sch.IS_EARLY_ACCESS_REQUIRED ?? false,
                BOOKING_DATE_END: sch.BOOKING_DATE_END ?? null,
                BOOKING_DATE_START: sch.BOOKING_DATE_START ?? null,
                EARLY_ACCESS_DATE: sch.EARLY_ACCESS_DATE ?? null,
                BOOKED_SEATS: bookingInfo.BOOKED_SEATS,
                RESERVER_SEAT_BOOKINGS: bookingInfo.RESERVER_SEAT_BOOKINGS,
                AVAILABLE_FOR_BOOKING: bookingInfo.AVAILABLE_FOR_BOOKING,
                SEAT_LAYOUT_JSON: bookingInfo.SEAT_LAYOUT_JSON,
                TOTAL_SEATS: bookingInfo.TOTAL_SEATS,
                TUGOZ_LAYOUT_ID: upcomingSchedules[0]?.TUGOZ_LAYOUT_ID || null,
                LOAD_FROM_TUGOZ: upcomingSchedules[0]?.LOAD_FROM_TUGOZ || null,

            });
        });

        const result = Object.entries(grouped).map(([SHOW_DATE, TIMES]) => ({
            SHOW_DATE,
            TIMES
        }));

        res.status(200).json({
            code: 200,
            message: "success",
            data: result
        });

    } catch (error) {
        console.error("Error in getDateTime:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getVenuesForEvent = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
        let filter = req.body.filter || {};

        if (searchValue) {
            searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] }
        }

        const totalCount = await eventScheduleDetails.countDocuments(filter);
        const data = await eventScheduleDetails.find(filter, {
            EVENT_ID: 1,
            VENUE_ID: 1,
            IS_DRAFT: 1,
            VENUE_NAME: 1
        })
            .sort({ [sortKey]: sortOrder })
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

exports.getStatusWiseCount = async (req, res) => {
    try {
        let finalFilter = {}; 
        const statusCounts = await eventScheduleDetails.aggregate([
            { $match: finalFilter },
            {
                $group: {
                    _id: null,
                    APPROVED: { $sum: { $cond: [{ $eq: ["$SCHEDULE_STATUS", "A"] }, 1, 0] } },
                    REJECTED: { $sum: { $cond: [{ $eq: ["$SCHEDULE_STATUS", "R"] }, 1, 0] } },
                    INITIATED: { $sum: { $cond: [{ $eq: ["$SCHEDULE_STATUS", "I"] }, 1, 0] } },
                    PENDING: { $sum: { $cond: [{ $eq: ["$SCHEDULE_STATUS", "P"] }, 1, 0] } },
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

exports.getBooking = async (req, res) => {
    try {
        const { EVENT_ID, CATEGORY_ID, PUBLISH_FOR_GUEST, USER_ID } = req.body;
        const systemDate = new Date(mm.getSystemDate());
        var supportKey = req.headers['supportkey'];
        if (!EVENT_ID) {
            return res.send({
                code: 400,
                message: "parameters are required"
            });
        }
 
        const event = await eventMaster.findById(EVENT_ID);
        const eventDuration = event?.DURATION || 0; // Assuming duration is in minutes
 
        const schedules = await eventScheduleDetails.find({
            EVENT_ID,
            BOOKING_STATUS: "S",
            PUBLISH_FOR_GUEST
        });
 
        const upcomingSchedules = schedules.filter(sch => {
            const showDate = new Date(sch.SHOW_DATE);
            const timeParts = sch.SHOW_TIME?.match(/(\d+):(\d+)\s?(AM|PM)/i);
            if (!timeParts) return false;
 
            let hours = parseInt(timeParts[1], 10);
            const minutes = parseInt(timeParts[2], 10);
            const meridian = timeParts[3].toUpperCase();
 
            if (meridian === "PM" && hours < 12) hours += 12;
            if (meridian === "AM" && hours === 12) hours = 0;
 
            showDate.setHours(hours, minutes, 0, 0);
            const showEndDate = new Date(showDate.getTime() + eventDuration * 60000);
            const bookingEnd = sch.BOOKING_DATE_END ? new Date(sch.BOOKING_DATE_END) : null;
 
            return showEndDate >= systemDate || (bookingEnd && bookingEnd >= systemDate);
        });
 
        if (!upcomingSchedules.length) {
            return res.send({
                code: 200,
                message: "No data found.",
                data: [],
            });
        }
 
        const uniqueVenueIds = new Set();
        const uniqueShowDates = new Set();
        const uniqueShowTimes = new Set();
 
        upcomingSchedules.forEach(sch => {
            if (sch.VENUE_ID) uniqueVenueIds.add(sch.VENUE_ID.toString());
            if (sch.SHOW_DATE) uniqueShowDates.add(new Date(sch.SHOW_DATE).toISOString().split("T")[0]);
            if (sch.SHOW_TIME) uniqueShowTimes.add(sch.SHOW_TIME);
 
        });
 
        const IS_MULTIPLE_VENUES = uniqueVenueIds.size > 1;
        const IS_MULTIPLE_DATES = uniqueShowDates.size > 1;
        const IS_MULTIPLE_TIME = uniqueShowTimes.size > 1;
 
        const data = {
            EVENT_ID,
            CATEGORY_ID,
            IS_MULTIPLE_VENUES,
            IS_MULTIPLE_DATES,
            IS_MULTIPLE_TIME
        };
 
        if (IS_MULTIPLE_VENUES) {
 
            const venueDetails = await VenueMaster.find({
                _id: { $in: Array.from(uniqueVenueIds) }
            });
 
            const groupedVenues = {};
 
            venueDetails.forEach(v => {
                const cityId = v.CITY_ID?.toString() || "UNKNOWN";
                if (!groupedVenues[cityId]) {
                    groupedVenues[cityId] = {
                        CITY_ID: v.CITY_ID || null,
                        CITY_NAME: v.CITY_NAME || null,
                        VENUES: []
                    };
                }
                groupedVenues[cityId].VENUES.push({
                    VENUE_ID: v._id,
                    VENUE_NAME: v.VENUE_NAME || null,
                    HOSTING_TYPE: v.HOSTING_TYPE || null,
                    LONGITUDE: v.LONGITUDE || null,
                    LATITUDE: v.LATITUDE || null,
                    ADDRESS_DETAILS: v.ADDRESS_DETAILS || null,
                    VENUE_SHORT_CODE: v.SHORT_CODE || null,
                    VENUE_STATE_ID: v.STATE_ID || null,
                    VENUE_STATE_NAME: v.STATE_NAME || null,
                    SCREEN_TYPE: v.SCREEN_TYPE || null,
                    CITY_ID: v.CITY_ID || null,
                    TUGOZ_LAYOUT_ID: v.TUGOZ_LAYOUT_ID || null,
                    LOAD_FROM_TUGOZ: v.LOAD_FROM_TUGOZ || null,
                    DISPLAY_NAME: v.DISPLAY_NAME || null,
 
                });
            });
 
            const query = `SELECT * FROM user_subscriptions where STATUS = 'A' AND CURDATE() BETWEEN START_DATE AND END_DATE and USER_ID=?`;
            let isEarlyAccess = 0;
            try {
                const results = await executeQueryAsync(query, [USER_ID], supportKey);
                isEarlyAccess = results.length > 0 ? 1 : 0;
            } catch (err) {
                console.error("Early access query failed:", err);
            }
 
            data.IS_MEMBER = isEarlyAccess;
            data.VENUE_CITIES = Object.values(groupedVenues);
 
            data.EVENT_NAME = event?.EVENT_NAME || null;
            data.EVENT_SHORT_CODE = event?.SHORT_CODE || null;
            data.EVENT_IMAGE = event?.EVENT_IMAGE || null;
            data.VENUE_ID = venueDetails[0]?._id || null;
            data.EVENT_AGE_GROUP = event?.AGE_GROUP || null;
            data.EVENT_TERMS_CONDITIONS = event?.TERMS_CONDITIONS || null;
            data.TUGOZ_LAYOUT_ID = upcomingSchedules[0]?.TUGOZ_LAYOUT_ID || null;
            data.LOAD_FROM_TUGOZ = upcomingSchedules[0]?.LOAD_FROM_TUGOZ || null;
 
        } else if (IS_MULTIPLE_DATES || IS_MULTIPLE_TIME) {

            try {
                const groupedByDate = {};
 
                for (const sch of upcomingSchedules) {
                    let dateKey;
                    if (Object.prototype.toString.call(sch.SHOW_DATE) === '[object Date]') {
                        dateKey = sch.SHOW_DATE.toISOString().split("T")[0];
                    } else {
                        dateKey = new Date(sch.SHOW_DATE).toISOString().split("T")[0];
                    }
 
                    if (!groupedByDate[dateKey]) {
                        groupedByDate[dateKey] = [];
                    }
 
                    const showDate = new Date(sch.SHOW_DATE);
                    const timeParts = sch.SHOW_TIME?.match(/(\d+):(\d+)\s?(AM|PM)/i);
 
                    if (timeParts) {
                        let hours = parseInt(timeParts[1], 10);
                        const minutes = parseInt(timeParts[2], 10);
                        const meridian = timeParts[3].toUpperCase();
 
                        if (meridian === "PM" && hours < 12) hours += 12;
                        if (meridian === "AM" && hours === 12) hours = 0;
 
                        showDate.setHours(hours, minutes, 0, 0);
                        const showEndDate = new Date(showDate.getTime() + eventDuration * 60000);
                        let tableName = "";

                        const hostinhType = await VenueMaster.findOne({ _id: sch.VENUE_ID }).select('HOSTING_TYPE')
 
                        if (hostinhType.HOSTING_TYPE == "U") {
                            tableName = "view_event_ticket_booking";
                        } else {
                            tableName = "view_event_ticket_booking_charted";
                        }
                        if (showEndDate >= systemDate) {
                            const ticket = await new Promise((resolve, reject) => {
                                mm.executeQueryData(
                                    `SELECT * FROM ${tableName} WHERE EVENT_DETAILS_ID = ? LIMIT 1`,
                                    [sch._id.toString()],
                                    supportKey,
                                    (err, ticket) => {
                                        if (err) reject(err);
                                        else resolve(ticket);
                                    }
                                );
                            });
                            groupedByDate[dateKey].push({
                                SHOW_TIME: sch.SHOW_TIME,
                                EVENT_SCHEDULE_ID: sch._id,
                                AVAILABLE_FOR_BOOKING: ticket[0]?.AVAILABLE_FOR_BOOKING ?? 0,
                                BOOKING_DATE_START: sch.BOOKING_DATE_START || null,
                                BOOKING_DATE_END: sch.BOOKING_DATE_END || null,
                                CHECK_DATE_START: sch.CHECK_DATE_START || null,
                                EARLY_ACCESS_DATE: sch.EARLY_ACCESS_DATE || null,
                                IS_EARLY_ACCESS_REQUIRED: sch.IS_EARLY_ACCESS_REQUIRED || false,
                                VENUE_RESERVED_SEATS: ticket[0]?.VENUE_RESERVED_SEATS,
                                RESERVATION_MODE: ticket[0]?.RESERVATION_MODE,
                                TOTAL_SEATS: ticket[0]?.TOTAL_SEATS,
                                BOOKED_SEATS: ticket[0]?.BOOKED_SEATS,
                                TUGOZ_LAYOUT_ID: sch.TUGOZ_LAYOUT_ID || null,
                                LOAD_FROM_TUGOZ: sch.LOAD_FROM_TUGOZ || null
 
                            });
                        }
                    }
                }
 
                // Filter out dates that have no valid times
                /*const validDates = Object.entries(groupedByDate)
                    .filter(([_, TIMES]) => TIMES.length > 0)
                    .map(([SHOW_DATE, TIMES]) => ({
                        SHOW_DATE,
                        TIMES
                    }));
 
                data.SCHEDULE_BY_DATE = validDates;*/
 
                const validDates = Object.entries(groupedByDate)
                    .filter(([_, TIMES]) => TIMES.length > 0)
                    .map(([SHOW_DATE, TIMES]) => ({
                        SHOW_DATE,
                        TIMES
                    }))
                    .sort((a, b) => new Date(a.SHOW_DATE) - new Date(b.SHOW_DATE));  // 🔥 sort ascending
 
                data.SCHEDULE_BY_DATE = validDates;
 
                const venue = await VenueMaster.findById(upcomingSchedules[0].VENUE_ID);
 
                if (USER_ID) {
                    const { VENUE_ID, SHOW_DATE, SHOW_TIME } = upcomingSchedules[0];
                    const moment = require("moment");
                    let formattedShowTime = moment(SHOW_TIME, "HH:mm:ss").format("hh:mm:ss");
                    const booking = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `select * from user_ticket_booking where USER_ID=? and TICKET_TYPE='M' and EVENT_ID=? and VENUE_ID=? and SHOW_DATE=? and SHOW_TIME=?`,
                            [USER_ID, EVENT_ID, VENUE_ID, SHOW_DATE, formattedShowTime],
                            supportKey,
                            (err, userBooking) => {
                                if (err) reject(err);
                                else resolve(userBooking);
                            }
                        );
                    });
 
                    const userReservedCount = booking.length > 0 ? 1 : 0;
 
                    const query = `SELECT * FROM user_subscriptions where STATUS = 'A' AND CURDATE() BETWEEN START_DATE AND END_DATE and USER_ID=?`;
                    let isEarlyAccess = 0;
                    try {
                        const results = await executeQueryAsync(query, [USER_ID], supportKey);
                        isEarlyAccess = results.length > 0 ? 1 : 0;
                    } catch (err) {
                        console.error("Early access query failed:", err);
                    }
 
 
 
                    data.IS_MEMBER = isEarlyAccess;
                    data.USER_RESERVED_TICKET_COUNT = userReservedCount;
                    data.VENUE_NAME = venue?.VENUE_NAME || null;
                    data.VENUE_SHORT_CODE = venue?.SHORT_CODE || null;
                    data.HOSTING_TYPE = venue?.HOSTING_TYPE || null;
                    data.EVENT_NAME = event?.EVENT_NAME || null;
                    data.EVENT_SHORT_CODE = event?.SHORT_CODE || null;
                    data.EVENT_IMAGE = event?.EVENT_IMAGE || null;
                    data.VENUE_ID = venue?._id || null;
                    data.CITY_NAME = venue?.CITY_NAME || null;
                    data.CITY_ID = venue?.CITY_ID || null;
                    data.VENUE_STATE_ID = venue?.STATE_ID || null;
                    data.VENUE_STATE_NAME = venue?.STATE_NAME || null;
                    data.EVENT_AGE_GROUP = event?.AGE_GROUP || null;
                    data.EVENT_TERMS_CONDITIONS = event?.TERMS_CONDITIONS || null;
                    data.SCREEN_TYPE = venue?.SCREEN_TYPE || null;
                    data.TUGOZ_LAYOUT_ID = upcomingSchedules[0]?.TUGOZ_LAYOUT_ID || null;
                    data.LOAD_FROM_TUGOZ = upcomingSchedules[0]?.LOAD_FROM_TUGOZ || null;
                    data.DISPLAY_NAME = venue?.DISPLAY_NAME || null;
                } else {
                    const { VENUE_ID, SHOW_DATE, SHOW_TIME } = upcomingSchedules[0];
                    const moment = require("moment");
                    let formattedShowTime = moment(SHOW_TIME, "hh:mm A").format("HH:mm:ss");
 
                    // BLOCKING: Wait for booking query to complete
                    const booking = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `select * from user_ticket_booking where USER_ID=? and TICKET_TYPE='M' and EVENT_ID=? and VENUE_ID=? and SHOW_DATE=? and SHOW_TIME=?`,
                            [USER_ID, EVENT_ID, VENUE_ID, SHOW_DATE, formattedShowTime],
                            supportKey,
                            (err, userBooking) => {
                                if (err) reject(err);
                                else resolve(userBooking);
                            }
                        );
                    });
 
                    const userReservedCount = booking.length > 0 ? 1 : 0;
                    data.USER_RESERVED_TICKET_COUNT = booking.length === 1 ? 1 : 0;
 
                    const query = `SELECT * FROM user_subscriptions where STATUS = 'A' AND CURDATE() BETWEEN START_DATE AND END_DATE and USER_ID=?`;
                    let isEarlyAccess = 0;
                    try {
                        const results = await executeQueryAsync(query, [USER_ID], supportKey);
                        isEarlyAccess = results.length > 0 ? 1 : 0;
                    } catch (err) {
                        console.error("Early access query failed:", err);
                    }
 
                    data.IS_MEMBER = isEarlyAccess;
                    data.USER_RESERVED_TICKET_COUNT;
                    data.VENUE_NAME = venue?.VENUE_NAME || null;
                    data.VENUE_SHORT_CODE = venue?.SHORT_CODE || null;
                    data.HOSTING_TYPE = venue?.HOSTING_TYPE || null;
                    data.EVENT_NAME = event?.EVENT_NAME || null;
                    data.EVENT_SHORT_CODE = event?.SHORT_CODE || null;
                    data.EVENT_IMAGE = event?.EVENT_IMAGE || null;
                    data.VENUE_ID = venue?._id || null;
                    data.CITY_NAME = venue?.CITY_NAME || null;
                    data.CITY_ID = venue?.CITY_ID || null;
                    data.VENUE_STATE_ID = venue?.STATE_ID || null;
                    data.VENUE_STATE_NAME = venue?.STATE_NAME || null;
                    data.EVENT_AGE_GROUP = event?.AGE_GROUP || null;
                    data.EVENT_TERMS_CONDITIONS = event?.TERMS_CONDITIONS || null;
                    data.SCREEN_TYPE = venue?.SCREEN_TYPE || null;
                    data.TUGOZ_LAYOUT_ID = upcomingSchedules[0]?.TUGOZ_LAYOUT_ID || null;
                    data.LOAD_FROM_TUGOZ = upcomingSchedules[0]?.LOAD_FROM_TUGOZ || null;
                    data.DISPLAY_NAME = venue?.DISPLAY_NAME || null;
                }
 
            } catch (error) {
                console.error("Error in processing request:", error);
                res.send({
                    code: 500,
                    message: "Internal server error"
                });
            }
 
        } else {
            try {
                const venue = await VenueMaster.findById(upcomingSchedules[0].VENUE_ID);
                // Await the ticket Promise
                let tableName = "";
                if (venue?.HOSTING_TYPE == "U") {
                    tableName = "view_event_ticket_booking";
                } else {
                    tableName = "view_event_ticket_booking_charted";
                }
                const ticket = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT * FROM ${tableName} WHERE EVENT_DETAILS_ID = ? limit 1`,
                        [upcomingSchedules[0]._id.toString()],
                        supportKey,
                        (err, ticket1) => {
                            if (err) reject(err);
                            else {
                                resolve(ticket1);
                            }
                        }
                    );
                });
                if (USER_ID) {
                    const { VENUE_ID, SHOW_DATE, SHOW_TIME } = upcomingSchedules[0];
                    const moment = require("moment");
                    let formattedShowTime = moment(SHOW_TIME, "hh:mm A").format("HH:mm:ss");
                    const userBooking = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            'select ID from user_ticket_booking where USER_ID=? and TICKET_TYPE="M" and EVENT_ID=? and VENUE_ID=? and SHOW_DATE=? and SHOW_TIME=? limit 1',
                            [USER_ID, EVENT_ID, VENUE_ID, SHOW_DATE, formattedShowTime],
                            supportKey,
                            (err, userBookingz) => {
                                if (err) reject(err);
                                else resolve(userBookingz);
                            }
                        );
                    });
 
                    let isEarlyAccess = 0;
                    try {
                        const query = `SELECT ID FROM user_subscriptions where STATUS = 'A' AND CURDATE() BETWEEN START_DATE AND END_DATE and USER_ID=?`;
                        const results = await executeQueryAsync(query, [USER_ID], supportKey);
                        isEarlyAccess = results.length > 0 ? 1 : 0;
                    } catch (err) {
                        console.error("Early access query failed:", err);
                    }
 
                    data.IS_MEMBER = isEarlyAccess;
                    data.USER_RESERVED_TICKET_COUNT = userBooking.length === 1 ? 1 : 0;
                } else {
                    data.IS_MEMBER = 0;
                }
 
                const ticketData = ticket[0] || {};
 
                // Await the seat layout Promise
                let SEAT_LAYOUT_JSON = [];
                // Await the seat layout Promise
                if (venue?.HOSTING_TYPE == "U") {
                    const layout = await new Promise((resolve, reject) => {
                        mm.executeQueryData(
                            `SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ? `,
                            [ticketData.ID],
                            supportKey,
                            (err, seatLayout) => {
                                if (err) {
                                    console.error("Error fetching seat layout:", err);
                                    resolve([]); // Return empty array if error occurs
                                } else {

                                    resolve(seatLayout);
                                }
                            }
                        );
                    });
                    SEAT_LAYOUT_JSON = layout.length > 0 ? JSON.stringify(layout) : null;
                }
                //getting seat layout json from mysql
                if (venue?.HOSTING_TYPE == "C") {
                    try {
                        const rows = await mm.executeQueryAsync(
                            `SELECT * FROM charted_seat_layout WHERE EVENT_TICKET_BOOKING_ID = ?`,
                            [ticketData.ID],
                            supportKey
                        );
                        SEAT_LAYOUT_JSON = rows.length > 0 ? rows : null;
                    } catch (error) {
                        console.error("Error in getChartedSeatLayout API:", error);
                        return res.send({ code: 400, message: "Internal server error" });
                    }
                }
                // Now you can safely use all properties
                data.ID = ticketData.ID;
                data.SEAT_LAYOUT_JSON = SEAT_LAYOUT_JSON;
                data.SHOW_DATE = ticketData.SHOW_DATE;
                data.SHOW_TIME = ticketData.SHOW_TIME;
                data.EVENT_SCHEDULE_ID = upcomingSchedules[0]._id;
                data.LOAD_FROM_TUGOZ = upcomingSchedules[0].LOAD_FROM_TUGOZ;
                data.TUGOZ_LAYOUT_ID = upcomingSchedules[0].TUGOZ_LAYOUT_ID;
                data.VENUE_NAME = venue?.VENUE_NAME || null;
                data.VENUE_SHORT_CODE = venue?.SHORT_CODE || null;
                data.HOSTING_TYPE = venue?.HOSTING_TYPE || null;
                data.EVENT_NAME = event?.EVENT_NAME || null;
                data.EVENT_SHORT_CODE = event?.SHORT_CODE || null;
                data.EVENT_IMAGE = event?.EVENT_IMAGE || null;
                data.VENUE_ID = venue?._id || null;
                data.AVAILABLE_FOR_BOOKING = ticketData.AVAILABLE_FOR_BOOKING ?? 0;
                data.VENUE_STATE_ID = venue?.STATE_ID || null;
                data.VENUE_STATE_NAME = venue?.STATE_NAME || null;
                data.SCREEN_TYPE = venue?.SCREEN_TYPE || null;
                data.EVENT_AGE_GROUP = event?.AGE_GROUP || null;
                data.EVENT_TERMS_CONDITIONS = event?.TERMS_CONDITIONS || null;
                data.CITY_ID = venue?.CITY_ID || null;
                data.CITY_NAME = venue?.CITY_NAME || null;
                data.BOOKING_DATE_START = ticketData.BOOKING_DATE_START;
                data.BOOKING_DATE_END = ticketData.BOOKING_DATE_END;
                data.CHECK_DATE_START = ticketData.CHECK_DATE_START;
                data.EARLY_ACCESS_DATE = ticketData.EARLY_ACCESS_DATE;
                data.VENUE_RESERVED_SEATS = ticketData.VENUE_RESERVED_SEATS;
                data.RESERVATION_MODE = ticketData.RESERVATION_MODE;
                data.DISPLAY_NAME = venue?.DISPLAY_NAME || null;
                data.TOTAL_SEATS = ticketData.TOTAL_SEATS;
                data.BOOKED_SEATS = ticketData.BOOKED_SEATS;
 
 
 
 
            } catch (error) {
                console.error("Error in processing request:", error);
                res.send({
                    code: 500,
                    message: "Internal server error"
                });
            }
        }
        let extraInfoData = null;
        if (event?.EXTRA_INFO_ID) {
            try {
                extraInfoData = await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        `SELECT * FROM view_extra_information_mapping
                 WHERE EXTRA_INFO_ID = ?
                 AND STATUS = 1
                 ORDER BY SEQUENCE_NO ASC`,
                        [event.EXTRA_INFO_ID],
                        supportKey,
                        (err, results) => err ? reject(err) : resolve(results)
                    );
                });
            } catch (err) {
                console.error("Error fetching extra info:", err);
                extraInfoData = []; // Default to empty array if error occurs
            }
        }
        res.send({
            code: 200,
            message: "success",
            data: {
                ...data,
                IS_EXTRA_INFO: event.IS_EXTRA_INFO,
                EXTRA_INFORMATION: extraInfoData
            }
        });
    }
 
    catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getSchedules1309 = async (req, res) => {
    try {
        let {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = [],
            EVENT_NAME
        } = req.body;

        if (pageIndex == 0) pageIndex = 1;
        if (pageSize == 0) pageSize = 10;
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Extract EVENT_NAME from request body separately since it's not in the filter object
        //const { } = req.body;
        let { VENUE_HOSTING_TYPE, SHOW_DATE_RANGE, CATEGORY_ID, IS_DRAFT, USER_TYPE, USER_ID, ...mongoFilter } = filter;

        // NEW: Filter by organizer's events if USER_TYPE is "O" (Organizer)
        let organizerEventIds = [];
        if (USER_TYPE === "O" && USER_ID) {

            const organizerEvents = await eventOrganiserMapping.find(
                { ORGANISER_ID: parseInt(USER_ID) },
                { EVENT_ID: 1 }
            );

            organizerEventIds = organizerEvents.map(event => event.EVENT_ID);


            if (organizerEventIds.length === 0) {
                return res.send({
                    code: 200,
                    message: "success",
                    count: 0,
                    data: []
                });
            }
        }

        // Apply single date or range filter
        if (SHOW_DATE_RANGE && Array.isArray(SHOW_DATE_RANGE)) {
            if (SHOW_DATE_RANGE.length === 1) {
                mongoFilter.SHOW_DATE = SHOW_DATE_RANGE[0];
            } else if (SHOW_DATE_RANGE.length === 2) {
                const [startDate, endDate] = SHOW_DATE_RANGE;
                mongoFilter.SHOW_DATE = { $gte: startDate, $lte: endDate };
            }
        }


        let rawData = await eventScheduleDetails.find(mongoFilter)
            .select('-SEAT_LAYOUT_JSON');


        const eventIds = [...new Set(rawData.map(item => item.EVENT_ID).filter(Boolean))];


        let eventQuery = { _id: { $in: eventIds } };

        // NEW: Add EVENT_NAME filter to event query if provided
        if (EVENT_NAME) {
            eventQuery.EVENT_NAME = { $regex: EVENT_NAME, $options: 'i' };
        }


        if (USER_TYPE === "O" && USER_ID && organizerEventIds.length > 0) {
            eventQuery._id = { $in: organizerEventIds };
        }

        const eventDetails = await eventMaster.find(eventQuery)
            .select('EVENT_NAME CATEGORY_NAME LOAD_FROM_TUGOZ TUGOZ_LAYOUT_ID EVENT_SLUG CATEGORY_ID ORGANISER_ID');
        if (USER_TYPE === "O" && USER_ID && organizerEventIds.length > 0) {
            rawData = rawData.filter(item =>
                item.EVENT_ID && organizerEventIds.map(id => id.toString()).includes(item.EVENT_ID.toString())
            );

        }


        const eventMap = {};
        eventDetails.forEach(event => {
            eventMap[event._id.toString()] = event.toObject();
        });

        let schedules = rawData
            .map(item => {
                const event = eventMap[item.EVENT_ID?.toString()];
                if (!event) return null; // Skip schedules without matching events

                const doc = item.toObject();
                doc.EVENT_NAME = event.EVENT_NAME || null;
                doc.CATEGORY_NAME = event.CATEGORY_NAME || null;
                doc.LOAD_FROM_TUGOZ = doc.LOAD_FROM_TUGOZ || false;
                doc.TUGOZ_LAYOUT_ID = doc.TUGOZ_LAYOUT_ID || null;
                doc.EVENT_SLUG = event.EVENT_SLUG || null;
                doc.CATEGORY_ID = event.CATEGORY_ID || null;
                doc.ORGANISER_ID = event.ORGANISER_ID || null;

                return doc;
            })
            .filter(item => item !== null); // Remove null entries


        if (sortKey) {
            schedules.sort((a, b) => {
                const valA = (a[sortKey] || '').toString().toLowerCase();
                const valB = (b[sortKey] || '').toString().toLowerCase();
                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });
        }


        const venueIds = [...new Set(schedules.map(item => item.VENUE_ID).filter(Boolean))];


        const venues = await VenueMaster.find({ _id: { $in: venueIds } })
            .select('VENUE_NAME ADDRESS_DETAILS HOSTING_TYPE SCREEN_TYPE VENUE_SLUGS MAX_CAPACITY');

        const venueMap = {};
        venues.forEach(venue => {
            venueMap[venue._id.toString()] = {
                VENUE_NAME: venue.VENUE_NAME,
                VENUE_DETAILED_ADDRESS: venue.ADDRESS_DETAILS,
                VENUE_HOSTING_TYPE: venue.HOSTING_TYPE,
                VENUE_SCREEN_TYPE: venue.SCREEN_TYPE,
                VENUE_SLUG: venue.VENUE_SLUG,
                MAX_CAPACITY: venue.MAX_CAPACITY,
            };
        });

        schedules = schedules.map(schedule => {
            const obj = schedule;
            const venueInfo = venueMap[obj.VENUE_ID?.toString()] || {};
            obj.VENUE_NAME = venueInfo.VENUE_NAME || null;
            obj.VENUE_DETAILED_ADDRESS = venueInfo.VENUE_DETAILED_ADDRESS || null;
            obj.VENUE_HOSTING_TYPE = venueInfo.VENUE_HOSTING_TYPE || null;
            obj.VENUE_SCREEN_TYPE = venueInfo.VENUE_SCREEN_TYPE || null;
            obj.VENUE_SLUG = venueInfo.VENUE_SLUG || null;
            obj.MAX_CAPACITY = venueInfo.MAX_CAPACITY || null;

            if (obj.SEAT_LAYOUT_JSON) {
                delete obj.SEAT_LAYOUT_JSON;
            }

            return obj;
        });


        if (VENUE_HOSTING_TYPE) {
            schedules = schedules.filter(item => item.VENUE_HOSTING_TYPE === VENUE_HOSTING_TYPE);
        }

        if (CATEGORY_ID) {
            schedules = schedules.filter(item => item.CATEGORY_ID === CATEGORY_ID);
        }

        if (IS_DRAFT) {
            schedules = schedules.filter(item => item.IS_DRAFT === IS_DRAFT);
        }


        if (searchValue && searchFields.length > 0) {
            const lowerSearch = searchValue.toLowerCase();
            schedules = schedules.filter(item =>
                searchFields.some(field =>
                    (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                )
            );
        }


        const totalCount = schedules.length;
        const paginatedData = schedules.slice(skip, skip + parseInt(pageSize));


        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: paginatedData
        });

    } catch (error) {
        console.error("Error in get schedule API:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.updateBookingScheduleDetails = async (req, res) => {
    try {
        const { EVENT_SCHEDULE_DETAILS_ID, EVENT_DETAILS_DATA, HOSTING_TYPE, EVENT_TICKET_BOOKING_ID, VENUE_RESERVED_SEATS, RESERVATION_MODE } = req.body;
        const supportKey = req.headers['supportkey'];

        if (!EVENT_SCHEDULE_DETAILS_ID) {
            return res.status(400).send({ code: 400, message: "EVENT_SCHEDULE_DETAILS_ID is required." });
        }
        if (!EVENT_DETAILS_DATA) {
            return res.status(400).send({ code: 400, message: "EVENT_DETAILS_DATA must be provided for updating." });
        }

        let updateResults = {};

        const existingSchedule = await eventScheduleDetails.findById(EVENT_SCHEDULE_DETAILS_ID);
        if (!existingSchedule) {
            return res.status(404).send({ code: 404, message: "eventScheduleDetails not found." });
        }

        const mergedScheduleData = { ...existingSchedule.toObject(), ...EVENT_DETAILS_DATA };

        const updatedSchedule = await eventScheduleDetails.findByIdAndUpdate(
            EVENT_SCHEDULE_DETAILS_ID,
            mergedScheduleData,
            { new: true }
        );
        updateResults.scheduleDetails = updatedSchedule;
        let totalAvailableSeats = 0;
        let totalBookedSeats = 0;
        let totalPlanBookedSeats = 0;
        let totalRegularBookedSeats = 0;

        // Seat layout handling
        if ((updatedSchedule.BOOKING_STATUS === "BS" || updatedSchedule.BOOKING_STATUS === "NS") && EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON && HOSTING_TYPE === "U") {
            const seatLayoutArray = typeof EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON === 'string'
                ? JSON.parse(EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON)
                : EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON;

            const latestSeats = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    "SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?",
                    [EVENT_TICKET_BOOKING_ID],
                    supportKey,
                    (err, rows) => err ? reject(err) : resolve(rows)
                );
            });
            let totalregularBooked = 0;
            for (const s of latestSeats) {
                totalAvailableSeats += s.AVAILABLE_SEATS || 0;
                totalBookedSeats += s.TOTAL_BOOKED || 0;
                totalPlanBookedSeats += s.PLAN_BOOKED || 0;
                totalRegularBookedSeats += s.REGULAR_BOOKED || 0;
                totalregularBooked += s.REGULAR_BOOKED || 0
            }
            let totalNewAvailableSeats = 0;
            for (const seat of seatLayoutArray) {
                totalNewAvailableSeats += parseInt(seat.AVAILABLE_SEATS) || 0
            }
            if (RESERVATION_MODE === "V") {
                if (totalBookedSeats - totalPlanBookedSeats > 0 && VENUE_RESERVED_SEATS > (totalAvailableSeats - (totalregularBooked - totalPlanBookedSeats))) {
                    if ((totalAvailableSeats - totalBookedSeats) < VENUE_RESERVED_SEATS) {
                        return res.status(200).json({
                            code: 300,
                            message: "Insufficient available seats for reservation..",
                        });
                    }
                }
                if (totalPlanBookedSeats > VENUE_RESERVED_SEATS) {

                    return res.status(200).send({ code: 300, message: "Insufficient available seats for reservation." });
                }
                for (const seat of seatLayoutArray) {
                    const latestSeat = latestSeats.find(s => s.ID === seat.ID);
                    if (!latestSeat) continue;

                    if (seat.AVAILABLE_SEATS < latestSeat.TOTAL_BOOKED) {
                        return res.status(200).send({ code: 300, message: `Total booked seats cannot be greater than available seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                    }
                }
                await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        "UPDATE event_ticket_booking SET VENUE_RESERVED_SEATS = ?   , RESERVATION_MODE = ?,AVAILABLE_FOR_BOOKING=? WHERE ID = ?",
                        [VENUE_RESERVED_SEATS - totalPlanBookedSeats, RESERVATION_MODE, totalNewAvailableSeats, EVENT_TICKET_BOOKING_ID],
                        supportKey,
                        (err, result) => err ? reject(err) : resolve(result)
                    );
                });
            } else {
                await new Promise((resolve, reject) => {
                    mm.executeQueryData(
                        "UPDATE event_ticket_booking SET RESERVATION_MODE = ?,AVAILABLE_FOR_BOOKING=? WHERE ID = ?",
                        [RESERVATION_MODE, totalNewAvailableSeats, EVENT_TICKET_BOOKING_ID],
                        supportKey,
                        (err, result) => err ? reject(err) : resolve(result)
                    );
                });
                for (const seat of seatLayoutArray) {
                    const latestSeat = latestSeats.find(s => s.ID === seat.ID);
                    if (!latestSeat) continue;
                    if (seat.REGULAR_SEATS < latestSeat.REGULAR_BOOKED) {
                        return res.status(200).send({ code: 300, message: `Cannot reduce regular seats below booked seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                    }
                    if (seat.PLAN_SEATS < latestSeat.PLAN_BOOKED) {

                        return res.status(200).send({ code: 300, message: `Cannot reduce plan seats below booked seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                    }
                    if (seat.TOTAL_BOOKED > latestSeat.AVAILABLE_SEATS) {
                        return res.status(200).send({ code: 300, message: `Total booked seats cannot be greater than available seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                    }
                }
            }
            for (const seat of seatLayoutArray) {
                const query = `INSERT INTO event_uncharted_seatlayout_details (  ID, EVENT_TICKET_BOOKING_ID, SEAT_PRICE, BOOKING_FEE, BOOKING_FEE_TYPE,  MAX_TICKETS, PLAN_SEATS, REGULAR_SEATS, RESERVED_SEATS, AVAILABLE_SEATS,  EDIT_ON, SEAT_TYPE, CAPACITY, SEAT_TYPE_NAME, REGULAR_BOOKED, TOTAL_BOOKED, PLAN_BOOKED
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)ON DUPLICATE KEY UPDATE
            SEAT_PRICE = VALUES(SEAT_PRICE),  BOOKING_FEE = VALUES(BOOKING_FEE),  BOOKING_FEE_TYPE = VALUES(BOOKING_FEE_TYPE),  MAX_TICKETS = VALUES(MAX_TICKETS),  PLAN_SEATS = VALUES(PLAN_SEATS),  REGULAR_SEATS = VALUES(REGULAR_SEATS),  RESERVED_SEATS = VALUES(RESERVED_SEATS),  AVAILABLE_SEATS = VALUES(AVAILABLE_SEATS),  EDIT_ON = VALUES(EDIT_ON),  SEAT_TYPE = VALUES(SEAT_TYPE),  CAPACITY = VALUES(CAPACITY),SEAT_TYPE_NAME = VALUES(SEAT_TYPE_NAME)`
                const params = [seat.ID || null, EVENT_TICKET_BOOKING_ID, seat.SEAT_PRICE, seat.BOOKING_FEE, seat.BOOKING_FEE_TYPE, seat.MAX_TICKETS, seat.PLAN_SEATS, seat.REGULAR_SEATS, seat.RESERVED_SEATS, seat.AVAILABLE_SEATS, seat.EDIT_ON || 0, seat.SEAT_TYPE || null, seat.CAPACITY || null, seat.SEAT_TYPE_NAME || null, seat.REGULAR_BOOKED || 0, seat.TOTAL_BOOKED || 0, seat.PLAN_BOOKED || 0];
                await new Promise((resolve, reject) => {
                    mm.executeQueryData(query, params, supportKey, (err, result) => err ? reject(err) : resolve(result));
                });
            }
            updateResults.seatLayoutDetails = { updated: true, count: seatLayoutArray.length };
        } else if ((updatedSchedule.BOOKING_STATUS === "BS" || updatedSchedule.BOOKING_STATUS === "NS") && EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON && HOSTING_TYPE === "C") {
            try {
                const jsonData = typeof EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON === "string"
                    ? JSON.parse(EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON)
                    : EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON;

                const normalizeValue = (val) => {
                    if (val === true) return 1;
                    if (val === false) return 0;
                    return val;
                };
                const flattenSeat = (layout, row, seat) => {
                    let record = {};
                    record["EVENT_TICKET_BOOKING_ID"] = EVENT_TICKET_BOOKING_ID;
                    Object.keys(layout).forEach(k => {
                        if (k !== "R") record[k] = normalizeValue(layout[k]);
                    });
                    Object.keys(row).forEach(k => {
                        if (k !== "ST") record[`R_${k}`] = normalizeValue(row[k]);
                    });
                    Object.keys(seat).forEach(k => {
                        if (k === "id") {
                            record["id"] = normalizeValue(seat[k]);
                        } else {
                            record[`S_${k}`] = normalizeValue(seat[k]);
                        }
                    });
                    return record;
                };
                // find first seat to extract all column names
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
                    throw new Error(`No seat data found for EVENT_DETAILS_ID ${EVENT_SCHEDULE_DETAILS_ID}`);
                }
                const allColumns = Object.keys(firstSeatRecord);
                let dataset = [];
                for (const layout of jsonData) {
                    for (const row of layout.R || []) {
                        for (const seat of row.ST || []) {
                            const element = flattenSeat(layout, row, seat);
                            const values = allColumns.map(col => element[col] ?? null);
                            dataset.push(values);
                        }
                    }
                }
                const sql = ` INSERT INTO charted_seat_layout (${allColumns.join(",")}) VALUES ? ON DUPLICATE KEY UPDATE ${allColumns.map(c => `${c} = VALUES(${c})`).join(",")} `;

                await new Promise((resolve, reject) => {
                    mm.executeQueryData(sql, [dataset], supportKey, (err, resultInsert) => err ? reject(err) : resolve(resultInsert));
                });
                updateResults.seatLayoutDetails = {
                    updated: true,
                    count: Array.isArray(EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON)
                        ? EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON.length
                        : JSON.parse(EVENT_DETAILS_DATA.SEAT_LAYOUT_JSON).length
                };
            } catch (err) {
                console.error(`Error saving seat layout for EVENT_DETAILS_ID ${EVENT_SCHEDULE_DETAILS_ID}:`, err);
                throw err;
            }
        } else {
            return res.send({
                code: 300,
                message: "Booking status must be stopped to update seat layout.",
            })
        }

        // const activityData = {
        //     EVENT_ID: req.body.EVENT_ID,
        //     EVENT_NAME: req.body.EVENT_NAME,
        //     VENUE_ID: req.body.VENUE_ID,
        //     VENUE_NAME: req.body.VENUE_NAME,
        //     SHOW_DATE: req.body.SHOW_DATE,
        //     SHOW_TIME: req.body.SHOW_TIME,
        //     ORGANISER_ID: req.body.USER_ID,
        //     ORGANISER_NAME: req.body.USER_NAME,
        //     CREATED_DATE: mm.getSystemDate(),
        //     LOG_TEXT: req.body.MESSAGE ? req.body.MESSAGE : `Scheduled event ${req.body.EVENT_NAME} has been updated by ${req.body.USER_NAME}`,
        //     SCHEDULE_EVENT_ID: EVENT_SCHEDULE_DETAILS_ID
        // };

        // const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
        // await neweventOrganiserMapping.save();
        return res.send({
            code: 200,
            message: "Update successful.",
            data: updateResults
        });

    } catch (error) {
        console.error("❌ Error in updateBookingScheduleDetails:", error);
        return res.status(500).send({
            code: 500,
            message: "Internal server error.",
            error: error.message
        });
    }
};

exports.changeStatusScheduleDetails = async (req, res) => {
    try {
        const { ID, IS_DELETE } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {

            const updatedeventScheduleDetailsService = await eventScheduleDetails.findByIdAndUpdate(ID, { IS_DELETE: IS_DELETE }, { new: true });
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
                LOG_TEXT: `Scheduled event ${req.body.EVENT_NAME} has been deleted by ${req.body.USER_NAME}`,
                SCHEDULE_EVENT_ID: ID
            };

            const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
            await neweventOrganiserMapping.save();
            if (!updatedeventScheduleDetailsService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventScheduleService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventScheduleService information updated successfully.",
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

exports.updateScheduleStatus = async (req, res) => {
    try {
        const DATA = req.body.data;
        const { EVENT_ID, EVENT_NAME, REQUESTED_DATETIME, REQUESTED_ID, USER_NAME, USER_ID, MESSAGE, SCHEDULE_STATUS, ACTION_DATETIME, REMARK } = req.body
        if (!Array.isArray(DATA) || DATA.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Request body should be a non-empty array of objects.",
            });
        }

        const results = [];

        for (const data of DATA) {
            const {
                SCHEDULE_DETAILS_ID,
                VENUE_NAME,
                SHOW_DATE,
                SHOW_TIME,
                VENUE_ID
            } = data;

            if (!SCHEDULE_DETAILS_ID) {
                results.push({
                    code: 400,
                    message: "SCHEDULE_DETAILS_ID is required for updating.",
                });
                continue;
            }

            const updatedeventService = await eventScheduleDetails.findByIdAndUpdate(
                SCHEDULE_DETAILS_ID,
                { SCHEDULE_STATUS, ACTION_DATETIME, REQUESTED_DATETIME, REQUESTED_ID, REMARK },
                { new: true }
            );

            if (!updatedeventService) {
                results.push({
                    code: 404,
                    message: `eventScheduleDetails not found for ID ${SCHEDULE_DETAILS_ID}`,
                });
                continue;
            }

            const activityData = {
                EVENT_ID,
                EVENT_NAME,
                VENUE_ID,
                VENUE_NAME,
                SHOW_DATE,
                SHOW_TIME,
                ORGANISER_ID: REQUESTED_ID,
                ORGANISER_NAME: USER_NAME,
                CREATED_DATE: mm.getSystemDate(),
                LOG_TEXT: MESSAGE,
                SCHEDULE_EVENT_ID: SCHEDULE_DETAILS_ID,
            };

            const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
            await neweventOrganiserMapping.save();

            results.push({
                code: 200,
                message: `eventService with ID ${SCHEDULE_DETAILS_ID} updated successfully.`,
            });
        }

        res.status(200).json({
            code: 200,
            message: "Batch update processed.",
            results,
        });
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
        var supportKey = req.headers['supportkey'];
        const { ID, ...data } = req.body;

        if (!ID) {
            res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {
            const latestSeats = await new Promise((resolve, reject) => {
                mm.executeQueryData(
                    "SELECT * FROM event_uncharted_seatlayout_details WHERE EVENT_TICKET_BOOKING_ID = ?",
                    [data.EVENT_TICKET_BOOKING_ID],
                    supportKey,
                    (err, rows) => err ? reject(err) : resolve(rows)
                );
            });
            let totalAvailableSeats = 0;
            let totalBookedSeats = 0;
            let totalPlanBookedSeats = 0;
            let totalregularBooked = 0;
            if (!data.IS_FOR_STATUS) {
                if (data.RESERVATION_MODE == "V") {
                    const seatLayoutArray = typeof data.SEAT_LAYOUT_JSON === 'string'
                        ? JSON.parse(data.SEAT_LAYOUT_JSON)
                        : data.SEAT_LAYOUT_JSON;
                    for (const seat of seatLayoutArray) {

                        const latestSeat = latestSeats.find(s => s.ID === seat._id);
                        if (!latestSeat) continue;

                        if (latestSeat.TOTAL_BOOKED > seat.AVAILABLE_SEATS) {
       
                            return res.status(200).send({ code: 300, message: `Total booked seats cannot be greater than available seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                        }
                    }
                    for (const seat of latestSeats) {


                        totalAvailableSeats += seat.AVAILABLE_SEATS || 0;
                        totalBookedSeats += seat.TOTAL_BOOKED || 0;
                        totalPlanBookedSeats += seat.PLAN_BOOKED || 0;
                        totalregularBooked += seat.REGULAR_BOOKED || 0;
                        // if (seat.PLAN_BOOKED < data.VENUE_RESERVED_SEATS) {
                        //     return res.status(200).json({
                        //         code: 300,
                        //         message: `Cannot reduce plan seats below reserved seats for seat type }.`,
                        //     });
                        // }

                    }

                    if (totalPlanBookedSeats > data.VENUE_RESERVED_SEATS) {
                        return res.status(200).json({
                            code: 300,
                            message: `Cannot reduce plan seats below reserved seats for seat type.`,
                        });
                    }
                    // 6                   4                           18                          20                     6                    4                
                    if (totalBookedSeats - totalPlanBookedSeats > 0 && data.VENUE_RESERVED_SEATS > (totalAvailableSeats - (totalregularBooked - totalPlanBookedSeats))) {
                        if ((totalAvailableSeats - totalBookedSeats) < data.VENUE_RESERVED_SEATS) {
                            return res.status(200).json({
                                code: 300,
                                message: "Insufficient available seats for reservation..",
                            });
                        }
                    }

                } else {
                    const seatLayoutArray = typeof data.SEAT_LAYOUT_JSON === 'string'
                        ? JSON.parse(data.SEAT_LAYOUT_JSON)
                        : data.SEAT_LAYOUT_JSON;
                    for (const seat of seatLayoutArray) {

                        const latestSeat = latestSeats.find(s => s.ID === seat._id);
                        if (!latestSeat) continue;
                        if (seat.REGULAR_SEATS < latestSeat.REGULAR_BOOKED) {
                            return res.status(200).send({ code: 300, message: `Cannot reduce regular seats below booked seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                        }
                        if (seat.PLAN_SEATS < latestSeat.PLAN_BOOKED) {
                            return res.status(200).send({ code: 300, message: `Cannot reduce plan seats below booked seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                        }
                        if (seat.TOTAL_BOOKED > latestSeat.AVAILABLE_SEATS) {
                            return res.status(200).send({ code: 300, message: `Total booked seats cannot be greater than available seats for seat type "${seat.SEAT_TYPE_NAME || 'unknown'}".` });
                        }
                    }
                }

                const updatedeventScheduleDetails = await eventScheduleDetails.findByIdAndUpdate(ID, data, { new: true });

                if (!updatedeventScheduleDetails) {
                    res.status(404).json({
                        code: 404,
                        message: "eventScheduleDetails not found.",
                    });
                }

            }
            const updatedeventScheduleDetails = await eventScheduleDetails.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventScheduleDetails) {
                res.status(404).json({
                    code: 404,
                    message: "eventScheduleDetails not found.",
                });
            }
            else {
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
                    LOG_TEXT: req.body.MESSAGE || "Event Schedule Details updated successfully",
                    SCHEDULE_EVENT_ID: ID
                };

                const neweventOrganiserMapping = new eventOrganiserActivityLogService(activityData);
                await neweventOrganiserMapping.save();
                if (req.body.BOOKING_STATUS == 'SC') {
                    try {
                        const eventScheduleDetailsData = await eventScheduleDetails.find({
                            EVENT_ID: req.body.EVENT_ID,
                            BOOKING_STATUS: { $in: ['S'] },
                            PUBLISH_FOR_GUEST: false
                        });

                        if (eventScheduleDetailsData.length > 0) {
                            mm.executeQueryData('select * from view_user_ticket_booking where EVENT_SCHEDULE_DETAILS_ID=?', ID, supportKey, async (error, userTicketBookingDETAILS) => {
                              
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
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Event cancellation emails sent successfully to all users.",
                                    });
                                }
                            }
                            );
                        }
                        else {
                            mm.executeQueryData('update global_search_data set IS_VISIBLE=0 where GLOBAL_ID=?', req.body.EVENT_ID, supportKey, async (error, userTicketBookingDETAILS) => {
                                if (error) {
                                    console.error("Failed to get booking detail:", error);
                                }
                                else {
                                    mm.executeQueryData('select * from view_user_ticket_booking where EVENT_SCHEDULE_DETAILS_ID=?', ID, supportKey, async (error, userTicketBookingDETAILS) => {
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
                                            return res.status(200).json({
                                                code: 200,
                                                message: "Event cancellation emails sent successfully to all users.",
                                            });
                                        }
                                    }
                                    );
                                }
                            }
                            );
                        }
                    } catch (error) {
                        console.error("Error in cancellation processing:", error);
                        return res.status(400).json({
                            code: 400,
                            message: "Failed to send cancellation emails.",
                        });
                    }
                }
                else if (req.body.BOOKING_STATUS == 'BS' || req.body.BOOKING_STATUS == 'C' || req.body.BOOKING_STATUS == 'NS') {
                    const eventScheduleDetailsData = await eventScheduleDetails.find({
                        EVENT_ID: req.body.EVENT_ID,
                        BOOKING_STATUS: { $in: ['S'] },
                        PUBLISH_FOR_GUEST: false
                    });
                    
                    if (!eventScheduleDetailsData.length > 0) {

                        mm.executeQueryData('update global_search_data set IS_VISIBLE=0 where GLOBAL_ID=?', req.body.EVENT_ID, supportKey, async (error, userTicketBookingDETAILS) => {
                            if (error) {
                                console.error("Failed to get booking detail:", error);
                            }
                            else {
                                res.status(200).json({
                                    code: 200,
                                    message: "eventScheduleDetails information updated successfully.",
                                });
                            }
                        }
                        );
                    } else {
                        res.status(200).json({
                            code: 200,
                            message: "eventScheduleDetails information updated successfully.",
                        });
                    }
                }
                else if (req.body.BOOKING_STATUS == 'S') {
                
                    // const eventPublicdata = await mm.executeQueryAsync('select COUNT(*) AS cnt from event_ticket_booking where EVENT_ID=? and PUBLISH_FOR_GUESTS=0  ', [req.body.EVENT_ID], supportKey);
                    const schedulePublicEvent = await eventScheduleDetails.find({
                        EVENT_ID: new mongoose.Types.ObjectId(req.body.EVENT_ID),
                        BOOKING_STATUS: "S",
                        PUBLISH_FOR_GUEST: false

                    })
                    
                    let visible = 0;
                    if (schedulePublicEvent.length > 0) {
                        visible = 1;
                    }

                  
                    mm.executeQueryData(`update global_search_data set IS_VISIBLE=${visible} where GLOBAL_ID=?`, [req.body.EVENT_ID], supportKey, async (error, userTicketBookingDETAILS) => {
                        if (error) {
                            console.error("Failed to get booking detail:", error);
                            return res.status(400).json({
                                code: 400,
                                message: "Failed to update global search data.",
                            });

                        }
                        else {
                            res.status(200).json({
                                code: 200,
                                message: "eventScheduleDetails information updated successfully.",
                            });
                        }
                    }
                    );
                }
                else {
                    res.status(200).json({
                        code: 300,
                        message: "Invalid booking status. Please provide a valid booking status.",
                    });
                }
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



exports.getSchedules = async (req, res) => {
    try {
        let {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = [],
            EVENT_NAME
        } = req.body;

        if (pageIndex == 0) pageIndex = 1;
        if (pageSize == 0) pageSize = 10;
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Extract EVENT_NAME from request body separately since it's not in the filter object
        //const { } = req.body;
        let { VENUE_HOSTING_TYPE, SHOW_DATE_RANGE, CATEGORY_ID, IS_DRAFT, USER_TYPE, USER_ID, ...mongoFilter } = filter;

        // NEW: Filter by organizer's events if USER_TYPE is "O" (Organizer)
        let organizerEventIds = [];
        if (USER_TYPE === "O" && USER_ID) {

            const organizerEvents = await eventOrganiserMapping.find(
                { ORGANISER_ID: parseInt(USER_ID), STATUS: true },
                { EVENT_ID: 1 }
            );

            organizerEventIds = organizerEvents.map(event => event.EVENT_ID);


            if (organizerEventIds.length === 0) {
                return res.send({
                    code: 200,
                    message: "success",
                    count: 0,
                    data: []
                });
            }
        }

        // Apply single date or range filter
        if (SHOW_DATE_RANGE && Array.isArray(SHOW_DATE_RANGE)) {
            if (SHOW_DATE_RANGE.length === 1) {
                mongoFilter.SHOW_DATE = SHOW_DATE_RANGE[0];
            } else if (SHOW_DATE_RANGE.length === 2) {
                const [startDate, endDate] = SHOW_DATE_RANGE;
                mongoFilter.SHOW_DATE = { $gte: startDate, $lte: endDate };
            }
        }


        let rawData = await eventScheduleDetails.find(mongoFilter)
            .select('-SEAT_LAYOUT_JSON');


        const eventIds = [...new Set(rawData.map(item => item.EVENT_ID).filter(Boolean))];


        let eventQuery = { _id: { $in: eventIds } };

        // NEW: Add EVENT_NAME filter to event query if provided
        if (EVENT_NAME) {
            eventQuery.EVENT_NAME = { $regex: EVENT_NAME, $options: 'i' };
        }


        if (USER_TYPE === "O" && USER_ID && organizerEventIds.length > 0) {
            eventQuery._id = { $in: organizerEventIds };
        }

        const eventDetails = await eventMaster.find(eventQuery)
            .select('EVENT_NAME CATEGORY_NAME LOAD_FROM_TUGOZ TUGOZ_LAYOUT_ID EVENT_SLUG CATEGORY_ID ORGANISER_ID');
        if (USER_TYPE === "O" && USER_ID && organizerEventIds.length > 0) {
            rawData = rawData.filter(item =>
                item.EVENT_ID && organizerEventIds.map(id => id.toString()).includes(item.EVENT_ID.toString())
            );

        }


        const eventMap = {};
        eventDetails.forEach(event => {
            eventMap[event._id.toString()] = event.toObject();
        });

        let schedules = rawData
            .map(item => {
                const event = eventMap[item.EVENT_ID?.toString()];
                if (!event) return null; // Skip schedules without matching events

                const doc = item.toObject();
                doc.EVENT_NAME = event.EVENT_NAME || null;
                doc.CATEGORY_NAME = event.CATEGORY_NAME || null;
                doc.LOAD_FROM_TUGOZ = doc.LOAD_FROM_TUGOZ || false;
                doc.TUGOZ_LAYOUT_ID = doc.TUGOZ_LAYOUT_ID || null;
                doc.EVENT_SLUG = event.EVENT_SLUG || null;
                doc.CATEGORY_ID = event.CATEGORY_ID || null;
                doc.ORGANISER_ID = event.ORGANISER_ID || null;

                return doc;
            })
            .filter(item => item !== null); // Remove null entries


        if (sortKey) {
            schedules.sort((a, b) => {
                const valA = (a[sortKey] || '').toString().toLowerCase();
                const valB = (b[sortKey] || '').toString().toLowerCase();
                if (valA < valB) return sortOrder === -1 ? 1 : -1;
                if (valA > valB) return sortOrder === -1 ? -1 : 1;
                return 0;
            });
        }


        const venueIds = [...new Set(schedules.map(item => item.VENUE_ID).filter(Boolean))];


        const venues = await VenueMaster.find({ _id: { $in: venueIds } })
            .select('VENUE_NAME ADDRESS_DETAILS HOSTING_TYPE SCREEN_TYPE VENUE_SLUGS MAX_CAPACITY');

        const venueMap = {};
        venues.forEach(venue => {
            venueMap[venue._id.toString()] = {
                VENUE_NAME: venue.VENUE_NAME,
                VENUE_DETAILED_ADDRESS: venue.ADDRESS_DETAILS,
                VENUE_HOSTING_TYPE: venue.HOSTING_TYPE,
                VENUE_SCREEN_TYPE: venue.SCREEN_TYPE,
                VENUE_SLUG: venue.VENUE_SLUG,
                MAX_CAPACITY: venue.MAX_CAPACITY,
            };
        });

        schedules = schedules.map(schedule => {
            const obj = schedule;
            const venueInfo = venueMap[obj.VENUE_ID?.toString()] || {};
            obj.VENUE_NAME = venueInfo.VENUE_NAME || null;
            obj.VENUE_DETAILED_ADDRESS = venueInfo.VENUE_DETAILED_ADDRESS || null;
            obj.VENUE_HOSTING_TYPE = venueInfo.VENUE_HOSTING_TYPE || null;
            obj.VENUE_SCREEN_TYPE = venueInfo.VENUE_SCREEN_TYPE || null;
            obj.VENUE_SLUG = venueInfo.VENUE_SLUG || null;
            obj.MAX_CAPACITY = venueInfo.MAX_CAPACITY || null;

            if (obj.SEAT_LAYOUT_JSON) {
                delete obj.SEAT_LAYOUT_JSON;
            }

            return obj;
        });


        if (VENUE_HOSTING_TYPE) {
            schedules = schedules.filter(item => item.VENUE_HOSTING_TYPE === VENUE_HOSTING_TYPE);
        }

        if (CATEGORY_ID) {
            schedules = schedules.filter(item => item.CATEGORY_ID === CATEGORY_ID);
        }

        if (IS_DRAFT) {
            schedules = schedules.filter(item => item.IS_DRAFT === IS_DRAFT);
        }


        if (searchValue && searchFields.length > 0) {
            const lowerSearch = searchValue.toLowerCase();
            schedules = schedules.filter(item =>
                searchFields.some(field =>
                    (item[field] || '').toString().toLowerCase().includes(lowerSearch)
                )
            );
        }


        const totalCount = schedules.length;
        const paginatedData = schedules.slice(skip, skip + parseInt(pageSize));


        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: paginatedData
        });

    } catch (error) {
        console.error("Error in get schedule API:", error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};