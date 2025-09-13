const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const mongoose = require('mongoose');
const event = require('../../models/event');
const eventMaster = require('../../models/event'); 
const eventOrganiserMapping = require('../../models/eventOrganiserMapping');


const applicationkey = process.env.APPLICATION_KEY;

exports.getBookingSummeryReport = async (req, res) => {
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
            const searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventTicketBooking.countDocuments(filter);
        const data = await eventTicketBooking.find(filter)
            .select("_id EVENT_ID EVENT_DETAILS_ID EVENT_ID TOTAL_SEATS AVAILABLE_FOR_BOOKING BOOKED_SEATS TOTAL_REVENUE  SHOW_DATE SHOW_TIME")
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        if (!data || data.length === 0) {
            return res.send({
                code: 200,
                message: "No bookings found",
                count: 0,
                data: [],
                sectionSummary: []
            });
        }

        // Get all unique EVENT_IDs from the bookings
        const eventIds = [...new Set(data.map(item => item.EVENT_ID))];

        // Fetch only EVENT_NAME for these events
        const events = await event.find({ _id: { $in: eventIds } })
            .select("_id EVENT_NAME");

        // Create a map for quick lookup { eventId: eventName }
        const eventNameMap = {};
        events.forEach(evt => {
            eventNameMap[evt._id.toString()] = evt.EVENT_NAME;
        });

        // Enrich the booking data with just the event name
        const enrichedData = data.map(item => ({
            ...item._doc,
            EVENT_NAME: eventNameMap[item.EVENT_ID.toString()] || null
        }));

        const bookingMasterId = data[0]._id;

        const details = await eventticketBookingDetails.aggregate([
            {
                $match: {
                    TICKET_BOOKING_EVENT_ID: bookingMasterId
                }
            },
            {
                $group: {
                    _id: "$SECTION_NAME",
                    totalTickets: { $sum: "$NO_OF_TICKETS" },
                    totalRevenue: { $sum: "$AMOUNT" }
                }
            }
        ]);

        res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: enrichedData
        });

    } catch (error) {
        console.error(error);
        res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

// MEMBER_NAME is added by fetching member_master
exports.getCartDetailsReport = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = [],
        } = req.body;

        const sortOrder = sortValue?.toLowerCase() === "desc" ? -1 : 1;
        const page = Math.max(parseInt(pageIndex) || 1, 1);
        const size = Math.max(parseInt(pageSize) || 10, 1);
        const skip = (page - 1) * size;

        const postLookupFieldMap = {
            EVENT_ID: "eventTicketBookingDetails.EVENT_ID",
            VENUE_CITY: "eventTicketBookingDetails.VENUE_CITY",
            SHOW_DATE: "SHOW_DATE_ISO",
            SHOW_TIME: "eventTicketBookingDetails.SHOW_TIME",
            NO_OF_SEATS: "NO_OF_SEATS",
            BOOKING_STATUS: "BOOKING_STATUS"
        };

        let baseFilter = {};
        let postLookupFilter = {};
        const baseAndConditions = [];
        const postAndConditions = [];

        for (const key in filter) {
            let condition = filter[key];

            if (key === "CART_DATETIME") {
                const newCondition = {};
                if (condition.$gte) newCondition.$gte = new Date(condition.$gte);
                if (condition.$lte) newCondition.$lte = new Date(condition.$lte);
                condition = newCondition;
            }

            const isInOperator = condition && typeof condition === "object" && "$in" in condition;

            if (key === "EVENT_ID") {
                const convertedCondition = isInOperator
                    ? { $in: condition.$in.map(id => new mongoose.Types.ObjectId(id)) }
                    : new mongoose.Types.ObjectId(condition);

                postAndConditions.push({ [postLookupFieldMap.EVENT_ID]: convertedCondition });
                continue;
            }

            if (key === "SHOW_DATE") {
                const newCondition = {};
                if (condition.$gte) newCondition.$gte = new Date(condition.$gte);
                if (condition.$lte) newCondition.$lte = new Date(condition.$lte);
                postAndConditions.push({ [postLookupFieldMap.SHOW_DATE]: newCondition });
                continue;
            }

            if (postLookupFieldMap[key]) {
                postAndConditions.push({ [postLookupFieldMap[key]]: condition });
            } else {
                baseAndConditions.push({ [key]: condition });
            }
        }

        if (baseAndConditions.length > 0) baseFilter = { $and: baseAndConditions };
        if (postAndConditions.length > 0) postLookupFilter = { $and: postAndConditions };

        const basePipeline = [
            { $match: baseFilter },
            {
                $addFields: {
                    EVENT_TICKET_BOOKING_OBJ_ID: {
                        $convert: {
                            input: "$EVENT_TICKET_BOOKING_ID",
                            to: "objectId",
                            onError: null,
                            onNull: null
                        }
                    },
                    NO_OF_SEATS_STR: { $toString: "$NO_OF_SEATS" },
                    CART_AMOUNT_STR: { $toString: "$CART_AMOUNT" }
                }
            },
            {
                $lookup: {
                    from: "eventticketbookings",
                    localField: "EVENT_TICKET_BOOKING_OBJ_ID",
                    foreignField: "_id",
                    as: "eventTicketBookingDetails"
                }
            },
            {
                $unwind: {
                    path: "$eventTicketBookingDetails",
                    preserveNullAndEmptyArrays: true
                }
            },
            {
                $addFields: {
                    SHOW_DATE_ISO: {
                        $cond: [
                            { $eq: [{ $type: "$eventTicketBookingDetails.SHOW_DATE" }, "string"] },
                            {
                                $dateFromString: {
                                    dateString: "$eventTicketBookingDetails.SHOW_DATE"
                                }
                            },
                            "$eventTicketBookingDetails.SHOW_DATE"
                        ]
                    }
                }
            },
            {
                $lookup: {
                    from: "eventmasters",
                    localField: "eventTicketBookingDetails.EVENT_ID",
                    foreignField: "_id",
                    as: "eventMasterDetails"
                }
            },
            {
                $unwind: {
                    path: "$eventMasterDetails",
                    preserveNullAndEmptyArrays: true
                }
            },
            { $match: postLookupFilter }
        ];

        if (searchValue && searchFields.length > 0) {
            const searchFieldMap = {
                EVENT_NAME: "eventMasterDetails.EVENT_NAME",
                VENUE_CITY: "eventTicketBookingDetails.VENUE_CITY",
                SHOW_DATE: "eventTicketBookingDetails.SHOW_DATE",
                SHOW_TIME: "eventTicketBookingDetails.SHOW_TIME",
                NO_OF_SEATS: "NO_OF_SEATS_STR",
                CART_AMOUNT: "CART_AMOUNT_STR",
                RAZ_ORDER_ID: "RAZ_ORDER_ID"
            };

            const orConditions = searchFields.map(field => {
                const fieldPath = searchFieldMap[field] || field;
                return { [fieldPath]: { $regex: searchValue, $options: "i" } };
            });

            basePipeline.push({ $match: { $or: orConditions } });
        }

        const aggregationPipeline = [
            ...basePipeline,
            {
                $project: {
                    _id: 1,
                    MEMBER_ID: 1,
                    NO_OF_SEATS: 1,
                    CART_DATETIME: 1,
                    RAZ_ORDER_ID: 1,
                    CART_AMOUNT: { $toDouble: "$CART_AMOUNT" },
                    EVENT_TICKET_BOOKING_ID: 1,
                    BOOKING_STATUS: 1,
                    CREATED_DATETIME: 1,
                    UPDATED_DATETIME: 1,
                    EVENT_ID: "$eventTicketBookingDetails.EVENT_ID",
                    VENUE_CITY: "$eventTicketBookingDetails.VENUE_CITY",
                    SHOW_DATE: "$eventTicketBookingDetails.SHOW_DATE",
                    SHOW_TIME: "$eventTicketBookingDetails.SHOW_TIME",
                    VENUE_ID: "$eventTicketBookingDetails.VENUE_ID",
                    VENUE_CITY_ID: "$eventTicketBookingDetails.VENUE_CITY_ID",
                    EVENT_NAME: "$eventMasterDetails.EVENT_NAME",
					VENUE: "$eventMasterDetails.VENUE",
                    CART_UPDATE_DATETIME: 1,
                    CART_CREATE_DATETIME: 1
                    //  CHANGE: Removed MEMBER_NAME 
                }
            },
            { $sort: { [sortKey || "_id"]: sortOrder } },
            { $skip: skip },
            { $limit: size }
        ];

        const totalCountAggregationPipeline = [
            ...basePipeline,
            { $count: "total" }
        ];

        const [data, countResult] = await Promise.all([
            bookingCartMaster.aggregate(aggregationPipeline),
            bookingCartMaster.aggregate(totalCountAggregationPipeline)
        ]);

        const totalCount = countResult.length > 0 ? countResult[0].total : 0;

        // CHANGE: Fetch MEMBER_NAME from MySQL
        const supportKey = req.headers['supportkey']; // make sure this is passed
        const memberIds = [...new Set(data.map(d => d.MEMBER_ID).filter(id => id))];

        let memberMap = {};
        if (memberIds.length > 0) {
            const memberQuery = `SELECT ID, NAME, EMAIL_ID, MOBILE_NO FROM member_master WHERE ID IN (${memberIds.join(',')})`;
            const members = await new Promise((resolve, reject) => {
                mm.executeQuery(memberQuery, supportKey, (err, results) => {
                    if (err) return reject(err);
                    resolve(results);
                });
            });

            memberMap = members.reduce((acc, cur) => {
    acc[cur.ID] = {
        NAME: cur.NAME,
        EMAIL_ID: cur.EMAIL_ID,
        MOBILE_NO: cur.MOBILE_NO
    };
    return acc;
}, {});
        }

        // CHANGE: Attach MEMBER_NAME to each item
        data.forEach(item => {
    const member = memberMap[item.MEMBER_ID];
    item.MEMBER_NAME = member?.NAME || "N/A";
    item.MEMBER_EMAIL_ID = member?.EMAIL_ID || "N/A";
    item.MEMBER_MOBILE_NO = member?.MOBILE_NO || "N/A";
});

        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: data
        });

    } catch (error) {
        console.error(error);
        return res.send({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

//Modified to work with and without ORGANISER_ID --> for Organiser and for Admin respectively (I) 28-07-25
exports.getBookingReportMongo = async (req, res) => {
    try {
        let {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "desc",
            filter = {},
            searchFields = [],
            searchValue = "",
            downloadExcel = false,
            ORGANISER_ID,
        } = req.body;

        const supportKey = req.headers['supportkey'];
        pageIndex = parseInt(pageIndex);
        pageSize = parseInt(pageSize);
        const skip = (pageIndex - 1) * pageSize;

        const mongoFilters = {};
        const enrichedFilters = {};
        // Optional organizer filter by USER_ID
        if (ORGANISER_ID) {
            const eventDetails = await eventTicketBooking.find({ USER_ID: ORGANISER_ID }, { EVENT_DETAILS_ID: 1 });
            const eventScheduleIds = eventDetails.map(e => e.EVENT_DETAILS_ID.toString());
            // Filter userTicketBooking by matching EVENT_SCHEDULE_DETAILS_ID
            if (eventScheduleIds.length > 0) {
                mongoFilters.EVENT_SCHEDULE_DETAILS_ID = { $in: eventScheduleIds };
            } else {
                // If no eventSchedule found for this user, return empty
                return res.status(200).json({
                    code: 200,
                    message: "No bookings found for this organizer",
                    count: 0,
                    data: []
                });
            }
        }


        // Separate filters
        Object.entries(filter).forEach(([key, value]) => {
            if (['EVENT_NAME', 'USER_NAME', 'USER_EMAIL_ID', 'USER_MOBILE_NUMBER', 'BOOKING_CODE', 'TOTAL_AMOUNT'].includes(key)) {
                enrichedFilters[key] = value;
            } else if (key === 'EVENT_ID') {
                mongoFilters[key] = new mongoose.Types.ObjectId(value);
            } else if (typeof value === 'object' && value !== null && ('$gte' in value || '$lte' in value)) {
                mongoFilters[key] = {};
                if (value.$gte) mongoFilters[key].$gte = new Date(value.$gte);
                if (value.$lte) mongoFilters[key].$lte = new Date(value.$lte);
            } else {
                mongoFilters[key] = value;
            }
        });

        // Step 1: Mongo Aggregation without pagination yet
        let bookings = await userTicketBooking.aggregate([
            { $match: mongoFilters },
            {
                $lookup: {
                    from: "eventmasters",
                    localField: "EVENT_ID",
                    foreignField: "_id",
                    as: "eventData"
                }
            },
            { $unwind: "$eventData" },
            {
                $project: {
                    EVENT_NAME: "$eventData.EVENT_NAME",
                    SHOW_DATE: 1,
                    SHOW_TIME: 1,
                    USER_ID: 1,
                    BOOKING_DATETIME: 1,
                    BOOKING_CODE: 1,
                    TRANSACTION_ID: 1,
                    NUMBERS_OF_SEATS: 1,
                    TOTAL_AMOUNT: { $toDouble: "$TOTAL_AMOUNT" },
                    DISCOUNT: 1,
                    COUPON_CODE: 1,
                    USER_TYPE: 1,
                    CGSTPrice: { $toDouble: "$CGSTPrice" },
                    SGSTPrice: { $toDouble: "$SGSTPrice" },
                    IGSTPrice: { $toDouble: "$IGSTPrice" },
                    TOTAL_BOOKING_FEE: { $toDouble: "$TOTAL_BOOKING_FEE" },
                    BASE_AMOUNT: { $toDouble: "$AMOUNT" },
                    PLAN_NAME: 1,
                    DISCOUNT_AMOUNT: { $toDouble: "$DISCOUNT_AMOUNT" }
                }
            }
        ]);

        // Step 2: Enrich from MySQL
        const userIds = [...new Set(bookings.map(b => b.USER_ID).filter(id => id))];
        const userFilter = userIds.length ? `AND ID IN (${userIds.join(',')})` : '';

        const mysqlUsers = await new Promise((resolve, reject) => {
            mm.executeQuery(`SELECT ID, NAME, EMAIL_ID, MOBILE_NO FROM member_master WHERE 1 ${userFilter}`, supportKey, (err, results) => {
                if (err) return reject(err);
                resolve(results);
            });
        });

        const userNameMap = {}, userEmailMap = {}, userMobileMap = {};
        mysqlUsers.forEach(u => {
            userNameMap[u.ID] = u.NAME;
            userEmailMap[u.ID] = u.EMAIL_ID;
            userMobileMap[u.ID] = u.MOBILE_NO;
        });

        // Step 3: Booking details + enrichment
        for (let booking of bookings) {
            const details = await eventticketBookingDetails.find({ BOOKING_CODE: booking.BOOKING_CODE, USER_ID: booking.USER_ID });
            const summaryMap = {};

            for (const d of details) {
                const section = d.SECTION_NAME || "Unknown";
                if (!summaryMap[section]) {
                    summaryMap[section] = { SECTION_NAME: section, SEAT_NUMBERS: [], NO_OF_TICKETS: 0, AMOUNT: 0 };
                }
                summaryMap[section].NO_OF_TICKETS += d.NO_OF_TICKETS || 0;
                summaryMap[section].AMOUNT += parseFloat(d.AMOUNT?.toString() || "0");
                summaryMap[section].SEAT_NUMBERS.push(...(d.SEAT_NUMBERS || []));
            }

            const bookingSummary = Object.values(summaryMap);
            const totalAmount = bookingSummary.reduce((sum, sec) => sum + (sec.AMOUNT || 0), 0);
            const discount = parseFloat(booking.DISCOUNT || 0);

            Object.values(summaryMap).forEach(sec => {
                const proportion = sec.AMOUNT / totalAmount;
                const sectionDiscount = parseFloat((proportion * discount).toFixed(2));
                const sectionFinal = sec.AMOUNT - sectionDiscount;
                sec.DISCOUNT = sectionDiscount;
                sec.FINAL_AMOUNT = sectionFinal < 0 ? "0.00" : sectionFinal.toFixed(2);
            });

            booking.BOOKING_SUMMARY = bookingSummary;
            booking.USER_NAME = userNameMap[booking.USER_ID] || "N/A";
            booking.USER_EMAIL_ID = userEmailMap[booking.USER_ID] || "N/A";
            booking.USER_MOBILE_NUMBER = (userMobileMap[booking.USER_ID] || "N/A").toString();
        }

        // Step 4: JS-based search & enriched filters
        Object.entries(enrichedFilters).forEach(([key, value]) => {
            if (typeof value === "object" && value !== null && ('$regex' in value)) {
                const regex = new RegExp(value.$regex, value.$options || "i");
                bookings = bookings.filter(b => regex.test(String(b[key] || "")));
            } else if (typeof value === "string") {
                const keyword = value.trim().toLowerCase();
                bookings = bookings.filter(b => (b[key] || "").toString().toLowerCase().includes(keyword));
            } else if (typeof value === "number") {
                bookings = bookings.filter(b => b[key] === value);
            }
        });

        if (searchValue) {
            const keyword = searchValue.toLowerCase();
            bookings = bookings.filter(b =>
                JSON.stringify(b).toLowerCase().includes(keyword)
            );
        }

        // Step 5: Pagination AFTER filtering
        const totalCount = bookings.length;
        const paginatedBookings = downloadExcel ? bookings : bookings.slice(skip, skip + pageSize);

        return res.status(200).json({
            code: 200,
            message: "Success",
            count: totalCount,
            data: paginatedBookings
        });

    } catch (err) {
        console.error("Error in getBookingReport:", err);
        res.status(500).json({ code: 500, message: "Internal server error" });
    }
};

exports.getBookingReport26_08 = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = 'ID';
    let sortValue = 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
	
	let ORGANISER_ID = req.body.ORGANISER_ID ? req.body.ORGANISER_ID : '';


    if (ORGANISER_ID) {
        ORGANISER_ID = ` AND ORGANISER_ID = ${ORGANISER_ID}`
    }


    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
	
    const groupBookingDataStr = (bookingDataStr) => {
        try {
            const bookingData = JSON.parse(bookingDataStr || "[]");
            const grouped = {};

            bookingData.forEach(({ SECTION_NAME, NO_OF_TICKETS }) => {
                if (!grouped[SECTION_NAME]) {
                    grouped[SECTION_NAME] = 0;
                }
                grouped[SECTION_NAME] += Number(NO_OF_TICKETS) || 0;
            });

            const mergedArray = Object.keys(grouped).map(section => ({
                SECTION_NAME: section,
                NO_OF_TICKETS: grouped[section]
            }));

            return JSON.stringify(mergedArray);
        } catch (err) {
            console.error("Invalid BOOKING_DATA JSON", err);
            return "[]";
        }
    };
	
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery(`select count(*) as cnt from view_user_ticket_booking where 1 ${ORGANISER_ID}` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bookings count.",
                    });
                }
                else {
                    mm.executeQuery(`SELECT * FROM view_user_ticket_booking WHERE 1 ${ORGANISER_ID}` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bookings information."
                            });
                        }
                        else {
													
							//console.log(results)
                            results = results.map(row => ({
                                ...row,
                                BOOKING_DATA: groupBookingDataStr(row.BOOKING_DATA)
                            }));
							
                            res.send({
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
    try {

        if (IS_FILTER_WRONG == "0") {
            const result = await eventScheduleDetails.find(
                { BOOKING_STATUS: 'SC' },
                { _id: 1 }
            );

            const scheduleIds = result.map(doc => `"${doc._id.toString()}"`);
            mm.executeQuery(`select count(*) as cnt from event_ticket_booking etb where 1  AND EVENT_DETAILS_ID NOT IN (${scheduleIds})` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to get event count.",
                    });
                }
                else {
                    mm.executeQuery(`select etb.EVENT_ID,etb.EVENT_NAME,etb.SHOW_DATE,etb.SHOW_TIME,etb.AVAILABLE_FOR_BOOKING,etb.BOOKED_SEATS,IFNULL(SUM(utb.AMOUNT),0)TOTAL_BASE_PRICE,IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0)TOTAL_BOOKING_FEE,IFNULL(SUM(utb.CGSTPrice),0)TOTAL_CGST,IFNULL(SUM(utb.SGSTPrice),0)TOTAL_SGST,IFNULL(SUM(utb.IGSTPrice),0)TOTAL_IGST, IFNULL(SUM(utb.DISCOUNT),0)COUPON_DISCOUNT,IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)MEMBERSHIP_DISCOUNT,IFNULL(SUM(utb.TOTAL_AMOUNT),0)TOTAL_REVENUE  from event_ticket_booking etb left join user_ticket_booking utb on etb.ID=utb.EVENT_TICKET_BOOKING_ID  where 1 AND EVENT_DETAILS_ID NOT IN (${scheduleIds})` + criteria, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to get event information."
                            });
                        }
                        else {


                            res.send({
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

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
            const result = await eventScheduleDetails.find(
                { BOOKING_STATUS: 'SC' },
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
                    mm.executeQuery(`select etb.EVENT_ID,etb.SHOW_DATE,etb.SHOW_TIME,etb.AVAILABLE_FOR_BOOKING,etb.BOOKED_SEATS,IFNULL(SUM(utb.AMOUNT),0)TOTAL_BASE_PRICE,IFNULL(SUM(utb.TOTAL_BOOKING_FEE),0)TOTAL_BOOKING_FEE,IFNULL(SUM(utb.CGSTPrice),0)TOTAL_CGST,IFNULL(SUM(utb.SGSTPrice),0)TOTAL_SGST,IFNULL(SUM(utb.IGSTPrice),0)TOTAL_IGST, IFNULL(SUM(utb.DISCOUNT),0)COUPON_DISCOUNT,IFNULL(SUM(utb.DISCOUNT_AMOUNT),0)MEMBERSHIP_DISCOUNT,IFNULL(SUM(utb.TOTAL_AMOUNT),0)TOTAL_REVENUE,IFNULL(SUM(utb.NUMBERS_OF_SEATS),0) BOOKED_SEATS, etb.TOTAL_SEATS AS AVAILABLE_FOR_BOOKING from event_ticket_booking etb left join user_ticket_booking utb on etb.ID=utb.EVENT_TICKET_BOOKING_ID  where 1 AND EVENT_DETAILS_ID IN (${scheduleIds}) ${criteria}`, supportKey, async (error, results) => {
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

// modified to work for both ADMIN and ORGANISER  -- > all  working but without venue_name
exports.getBookingReport3 = async (req, res) => {
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = 'ID';
    let sortValue = 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    const supportKey = req.headers['supportkey'];
    let ORGANISER_ID = req.body.ORGANISER_ID;
const EVENT_ID = req.body.EVENT_ID;

    const groupBookingDataStr = (bookingDataStr) => {
        try {
            const bookingData = JSON.parse(bookingDataStr || "[]");
            const grouped = {};

            bookingData.forEach(({ SECTION_NAME, NO_OF_TICKETS }) => {
                if (!grouped[SECTION_NAME]) {
                    grouped[SECTION_NAME] = 0;
                }
                grouped[SECTION_NAME] += Number(NO_OF_TICKETS) || 0;
            });

            const mergedArray = Object.keys(grouped).map(section => ({
                SECTION_NAME: section,
                NO_OF_TICKETS: grouped[section]
            }));

            return JSON.stringify(mergedArray);
        } catch (err) {
            console.error("Invalid BOOKING_DATA JSON", err);
            return "[]";
        }
    };

    try {
        if (IS_FILTER_WRONG == "0") {

            if (ORGANISER_ID) {
                 if (!EVENT_ID ) {
                    try {
                        // Fetch event IDs for this organizer from MongoDB
                        const events = await eventMaster.find(
                            { ORGANISER_ID: parseInt(ORGANISER_ID) },
                            { _id: 1 } // Only return ID field
                        );
                     

                        if (events && events.length > 0) {
                            const eventIds = events.map(event =>`'${event._id.toString()}'`);
                            filter += ` AND EVENT_ID IN (${eventIds.join(',')})`;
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
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(dbError), applicationkey);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                 }else if(EVENT_ID){
                    tempFilter = `AND EVENT_ID = '${EVENT_ID}'`;
                    filter = tempFilter + filter;
                 }
            }

         
            mm.executeQuery(`select count(*) as cnt from view_user_ticket_booking where 1 ${filter}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bookings count.",
                    });
                }
                else {
                    if (pageIndex === '' && pageSize === '')
                        criteria = filter + " order by " + sortKey + " " + sortValue;
                    else
                        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

                    mm.executeQuery(`SELECT * FROM view_user_ticket_booking WHERE 1 ${criteria}`, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bookings information."
                            });
                        }
                        else {
                          
                            results = results.map(row => ({
                                ...row,
                                BOOKING_DATA: groupBookingDataStr(row.BOOKING_DATA)
                            }));

                            res.send({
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

exports.whatsappMessageHistory = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from view_whatsapp_messages_history where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get whatsappMessageHistory count.",
                    });
                }
                else {
                    mm.executeQuery('select * from view_whatsapp_messages_history where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get whatsappMessageHistory information."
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
                // code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            // code: 500,
            message: "Something went wrong."
        });
    }

}

exports.emailMessageHistory = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from view_email_transactiona_history where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get emailTransactionHistory count.",
                    });
                }
                else {
                    mm.executeQuery('select * from view_email_transactiona_history where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get emailTransactionHistory information."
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
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }

}

exports.getBookingReport = async (req, res) => {
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'EVENT_TICKET_BOOKING_ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';

    const allowedSortKeys = ['EVENT_TICKET_BOOKING_ID', 'ID', 'BOOKING_DATETIME', 'TOTAL_AMOUNT','USER_NAME', 'EVENT_NAME', 'SHOW_DATE', 'SHOW_TIME', 'VENUE_NAME','PAYMENT_STATUS', 'CHECK_IN_STATUS', 'USER_EMAIL_ID', 'USER_MOBILE_NUMBER', 'NUMBERS_OF_SEATS', "AMOUNT", "TOTAL_BOOKING_FEE","CGSTPrice","SGSTPrice","IGSTPrice"];

    if (!allowedSortKeys.includes(sortKey)) {
        sortKey = 'EVENT_TICKET_BOOKING_ID';
    }

    if (sortValue !== 'asc' && sortValue !== 'desc') {
        sortValue = 'desc';
    }

    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    const supportKey = req.headers['supportkey'];
    let ORGANISER_ID = req.body.ORGANISER_ID;
    const EVENT_ID = req.body.EVENT_ID;

    const groupBookingDataStr = (bookingDataStr) => {
        try {
            const bookingData = JSON.parse(bookingDataStr || "[]");
            const grouped = {};

            bookingData.forEach(({ SECTION_NAME, NO_OF_TICKETS }) => {
                if (!grouped[SECTION_NAME]) {
                    grouped[SECTION_NAME] = 0;
                }
                grouped[SECTION_NAME] += Number(NO_OF_TICKETS) || 0;
            });

            const mergedArray = Object.keys(grouped).map(section => ({
                SECTION_NAME: section,
                NO_OF_TICKETS: grouped[section]
            }));

            return JSON.stringify(mergedArray);
        } catch (err) {
            console.error("Invalid BOOKING_DATA JSON", err);
            return "[]";
        }
    };

    try {
        if (IS_FILTER_WRONG == "0") {
            if (ORGANISER_ID) {
                if (!EVENT_ID) {
                    try {
                        const events = await eventMaster.find(
                            { ORGANISER_ID: parseInt(ORGANISER_ID) },
                            { _id: 1 }
                        );
                        if (events && events.length > 0) {
                            const eventIds = events.map(event => `'${event._id.toString()}'`);
                            filter = filter ? `${filter} AND EVENT_ID IN (${eventIds.join(',')})`
                                : ` AND EVENT_ID IN (${eventIds.join(',')})`;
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
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(dbError), applicationkey);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                } else if (EVENT_ID) {
                    const eventFilter = ` AND EVENT_ID = '${EVENT_ID}'`;
                    filter = filter ? eventFilter + filter : eventFilter;
                }
            }
            mm.executeQuery(`select count(*) as cnt from view_user_ticket_booking where 1 ${filter}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bookings count.",
                    });
                }
                else {
                    let whereClause = filter ? filter : '';
                    const integerFields = ['NUMBERS_OF_SEATS', 'EVENT_TICKET_BOOKING_ID', 'ID'];
                    const decimalFields = ['TOTAL_AMOUNT', 'AMOUNT', "TOTAL_BOOKING_FEE", "CGSTPrice", "SGSTPrice", "IGSTPrice"];
                    const dateFields = ['BOOKING_DATETIME', 'SHOW_DATE'];
                    const timeFields = ['SHOW_TIME'];

                    let orderByClause = '';

                    if (integerFields.includes(sortKey)) {
                        orderByClause = " ORDER BY CAST(" + sortKey + " AS UNSIGNED) " + sortValue;
                    } else if (decimalFields.includes(sortKey)) {
                        orderByClause = " ORDER BY CAST(REPLACE(" + sortKey + ", ',', '') AS DECIMAL(10,2)) " + sortValue;
                    } else if (dateFields.includes(sortKey)) {
                        orderByClause = " ORDER BY STR_TO_DATE(" + sortKey + ", '%Y-%m-%d') " + sortValue;
                    } else if (timeFields.includes(sortKey)) {
                        orderByClause = " ORDER BY STR_TO_DATE(" + sortKey + ", '%H:%i:%s') " + sortValue;
                    } else {
                        orderByClause = " ORDER BY " + sortKey + " COLLATE utf8mb4_general_ci " + sortValue;
                    }

                    if (pageIndex === '' && pageSize === '') {
                        criteria = whereClause + orderByClause;
                    } else {
                        criteria = whereClause + orderByClause + " LIMIT " + start + "," + end;
                    }
                    mm.executeQuery(`SELECT * FROM view_user_ticket_booking WHERE 1 ${criteria}`, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bookings information."
                            });
                        }
                        else {
                            results = results.map(row => ({
                                ...row,
                                BOOKING_DATA: groupBookingDataStr(row.BOOKING_DATA)
                            }));

                            if (results.length > 0) {
                                if (integerFields.includes(sortKey)) {
                                    const sortedValues = results.map(item => parseInt(item[sortKey]) || 0);
                                    console.log("Sorted integer values:", sortedValues);
                                } else if (decimalFields.includes(sortKey)) {
                                    const sortedValues = results.map(item => parseFloat(item[sortKey]) || 0);
                                    console.log("Sorted decimal values:", sortedValues);
                                }
                            }
                            res.send({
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

exports.getBookingReport = async (req, res) => {
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;
    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'EVENT_TICKET_BOOKING_ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';

    const allowedSortKeys = ['EVENT_TICKET_BOOKING_ID', 'ID', 'BOOKING_DATETIME', 'TOTAL_AMOUNT', 'USER_NAME', 'EVENT_NAME', 'SHOW_DATE', 'SHOW_TIME', 'VENUE_NAME', 'PAYMENT_STATUS', 'CHECK_IN_STATUS', 'USER_EMAIL_ID', 'USER_MOBILE_NUMBER', 'NUMBERS_OF_SEATS', "AMOUNT", "TOTAL_BOOKING_FEE", "CGSTPrice", "SGSTPrice", "IGSTPrice"];

    if (!allowedSortKeys.includes(sortKey)) {
        sortKey = 'EVENT_TICKET_BOOKING_ID';
    }

    if (sortValue !== 'asc' && sortValue !== 'desc') {
        sortValue = 'desc';
    }

    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';
    const supportKey = req.headers['supportkey'];
    let ORGANISER_ID = req.body.ORGANISER_ID;
    const EVENT_ID = req.body.EVENT_ID;

    const groupBookingDataStr = (bookingDataStr) => {
        try {
            const bookingData = JSON.parse(bookingDataStr || "[]");
            const grouped = {};

            bookingData.forEach(({ SECTION_NAME, NO_OF_TICKETS }) => {
                if (!grouped[SECTION_NAME]) {
                    grouped[SECTION_NAME] = 0;
                }
                grouped[SECTION_NAME] += Number(NO_OF_TICKETS) || 0;
            });

            const mergedArray = Object.keys(grouped).map(section => ({
                SECTION_NAME: section,
                NO_OF_TICKETS: grouped[section]
            }));

            return JSON.stringify(mergedArray);
        } catch (err) {
            console.error("Invalid BOOKING_DATA JSON", err);
            return "[]";
        }
    };

    try {
        if (IS_FILTER_WRONG == "0") {
            if (ORGANISER_ID) {
                if (!EVENT_ID) {
                    try {
                        // const events = await eventMaster.find(
                        //     { ORGANISER_ID: parseInt(ORGANISER_ID) },
                        //     { _id: 1 }
                        // );
                        const events = await eventOrganiserMapping.find({ ORGANISER_ID: parseInt(ORGANISER_ID), STATUS: true }).lean().select("EVENT_ID");

                        if (events && events.length > 0) {
                            const eventIds = events.map(event => `'${event.EVENT_ID.toString()}'`);
                            filter = filter ? `${filter} AND EVENT_ID IN (${eventIds.join(',')})`
                                : ` AND EVENT_ID IN (${eventIds.join(',')})`;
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
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(dbError), applicationkey);
                        return res.send({
                            "code": 400,
                            "message": "Failed to fetch organizer events.",
                        });
                    }
                } else if (EVENT_ID) {
                    const eventFilter = ` AND EVENT_ID = '${EVENT_ID}'`;
                    filter = filter ? eventFilter + filter : eventFilter;
                }
            }
            mm.executeQuery(`select count(*) as cnt from view_user_ticket_booking where 1 ${filter}`, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bookings count.",
                    });
                }
                else {
                    let whereClause = filter ? filter : '';
                    const integerFields = ['NUMBERS_OF_SEATS', 'EVENT_TICKET_BOOKING_ID', 'ID'];
                    const decimalFields = ['TOTAL_AMOUNT', 'AMOUNT', "TOTAL_BOOKING_FEE", "CGSTPrice", "SGSTPrice", "IGSTPrice"];
                    const dateFields = ['BOOKING_DATETIME', 'SHOW_DATE'];
                    const timeFields = ['SHOW_TIME'];

                    let orderByClause = '';

                    if (integerFields.includes(sortKey)) {
                        orderByClause = " ORDER BY CAST(" + sortKey + " AS UNSIGNED) " + sortValue;
                    } else if (decimalFields.includes(sortKey)) {
                        orderByClause = " ORDER BY CAST(REPLACE(" + sortKey + ", ',', '') AS DECIMAL(10,2)) " + sortValue;
                    } else if (dateFields.includes(sortKey)) {
                        const dateFormat = sortKey === 'BOOKING_DATETIME' ? '%Y-%m-%d %H:%i:%s' : '%Y-%m-%d';
                        orderByClause = " ORDER BY STR_TO_DATE(" + sortKey + ", '" + dateFormat + "') " + sortValue;
                    } else if (timeFields.includes(sortKey)) {
                        orderByClause = " ORDER BY STR_TO_DATE(" + sortKey + ", '%H:%i:%s') " + sortValue;
                    } else {
                        orderByClause = " ORDER BY " + sortKey + " COLLATE utf8mb4_general_ci " + sortValue;
                    }

                    if (pageIndex === '' && pageSize === '') {
                        criteria = whereClause + orderByClause;
                    } else {
                        criteria = whereClause + orderByClause + " LIMIT " + start + "," + end;
                    }
                    mm.executeQuery(`SELECT * FROM view_user_ticket_booking WHERE 1 ${criteria}`, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bookings information."
                            });
                        }
                        else {
                            results = results.map(row => ({
                                ...row,
                                BOOKING_DATA: groupBookingDataStr(row.BOOKING_DATA)
                            }));

                            if (results.length > 0) {
                                if (integerFields.includes(sortKey)) {
                                    const sortedValues = results.map(item => parseInt(item[sortKey]) || 0);
                                    console.log("Sorted integer values:", sortedValues);
                                } else if (decimalFields.includes(sortKey)) {
                                    const sortedValues = results.map(item => parseFloat(item[sortKey]) || 0);
                                    console.log("Sorted decimal values:", sortedValues);
                                }
                            }
                            res.send({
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
