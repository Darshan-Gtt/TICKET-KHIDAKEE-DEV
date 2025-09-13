const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const TicketBookingPlay = require('../../models/ticketBookingPlay');
const mongoose = require('mongoose');
const TicketBookingDetailsPlay = require('../../models/ticketBookingDetailsPlay');

exports.getDailySaleReport_admin = async (req, res) => {

    try {
        const { showDate, page = 1, limit = 10, sortBy = "SHOW_DATE", sortOrder = "desc" } = req.query;

        let matchStage = {};
        if (showDate) matchStage["SHOW_DATE"] = new Date(showDate);

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReport = await TicketBooking.aggregate([
            { $match: matchStage }, // Apply filters
            {
                $lookup: {
                    from: "ticketbookingdetails",
                    localField: "_id",
                    foreignField: "TICKET_BOOKING_ID",
                    as: "booking_details",
                },
            },
            {
                $group: {
                    _id: "$SHOW_DATE",
                    TOTAL_TICKETS_SOLD: {
                        $sum: {
                            $size: { $ifNull: ["$booking_details.SEAT_NUMBERS", []] },
                        },
                    },
                    TOTAL_REVENUE: {
                        $sum: {
                            $sum: {
                                $map: {
                                    input: "$booking_details",
                                    as: "booking",
                                    in: { $toDouble: "$$booking.AMOUNT" },
                                },
                            },
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    "Show Date": "$_id",
                    "Total Tickets Sold": "$TOTAL_TICKETS_SOLD",
                    "Total Revenue": "$TOTAL_REVENUE",
                },
            },
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum },
        ]);

        let totalRecordsResult = await TicketBooking.aggregate([
            {
                $group: {
                    _id: "$SHOW_DATE" // Group by show date
                }
            },
            { $count: "totalCount" } // Count unique show dates
        ]);

        // Extract totalRecords correctly
        let totalRecords = totalRecordsResult[0]?.totalCount || 0;

        // Correct totalPages calculation
        const totalPages = Math.ceil(totalRecords / limitNum);

        res.json({
            page: pageNum,
            limit: limitNum,
            totalPages,
            totalRecords,
            data: salesReport,
        });
    } catch (error) {
        console.error("Error fetching daily sales report:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
}


//get all data revenue = 0  and greater than 0
exports.getDailySaleReport1 = async (req, res) => {

    try {
        const { showDate, screenName, page = 1, limit = 10, sortBy = "SHOW_DATE", sortOrder = "desc" } = req.query;

        let matchStage = {};
        if (showDate) matchStage["SHOW_DATE"] = new Date(showDate);
        if (screenName) matchStage["SCREEN_NAME"] = { $regex: new RegExp(screenName, "i") };

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReport = await TicketBooking.aggregate([
            { $match: matchStage }, // Apply filters
            {
                $lookup: {
                    from: "ticketbookingdetails",
                    localField: "_id",
                    foreignField: "TICKET_BOOKING_ID",
                    as: "booking_details",
                },
            },
            { $unwind: { path: "$booking_details", preserveNullAndEmptyArrays: true } },
            {
                $group: {
                    _id: {
                        SHOW_DATE: "$SHOW_DATE",
                        SCREEN_NAME: "$SCREEN_NAME",
                        MOVIE_ID: "$booking_details.MOVIE_ID",
                    },
                    TOTAL_TICKETS_SOLD: {
                        $sum: {
                            $reduce: {
                                input: { $ifNull: ["$booking_details.SEAT_NUMBERS", []] }, // Ensure non-null
                                initialValue: 0,
                                in: { $add: [{ $size: { $split: ["$$this", ", "] } }, "$$value"] },
                            },
                        },
                    },
                    TOTAL_REVENUE: {
                        $sum: { $toDouble: "$booking_details.AMOUNT" },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    "Show Date": "$_id.SHOW_DATE",
                    "Screen Name": "$_id.SCREEN_NAME",
                    "Movie ID": "$_id.MOVIE_ID",
                    "Total Tickets Sold": "$TOTAL_TICKETS_SOLD",
                    "Total Revenue": "$TOTAL_REVENUE"
                },
            },
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum },
        ]);

        // Extract unique Movie IDs
        const movieIds = [...new Set(salesReport.map((item) => item["Movie ID"]).filter(id => id))]; // Remove duplicates and undefined/null values)];

        // let movieMap = {};

        var supportKey = req.headers['supportkey'];
        let movieMap = {};
        if (movieIds.length > 0) {
            // Fetch movie names from MySQL using the new promise-based function
            const movies = await executeQueryDataPromise(`SELECT id, name FROM movie_master WHERE id IN (?)`, [movieIds], supportKey);

            // Map movie IDs to names
            movieMap = movies.reduce((acc, movie) => {
                acc[movie.id] = movie.name;
                return acc;
            }, {});
        }

        // Attach MOVIE_NAME to the sales report
        const finalReport = salesReport.map((item) => ({
            ...item,
            "Movie Name": movieMap[item["Movie ID"]] || "Unknown",
        }));

        // Count total records
        const totalRecords = await TicketBooking.countDocuments(matchStage);
        const totalPages = Math.ceil(totalRecords / limitNum);

        // Send final response
        res.json({
            page: pageNum,
            limit: limitNum,
            totalPages,
            totalRecords,
            data: finalReport,
        });
        // Create a movie lookup map
    } catch (error) {
        console.error("Error fetching daily sales report:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
}

exports.getDailySaleReportPlay = async (req, res) => {
    try {
        const { SHOW_DATE, screenName, page = 1, limit = 10, sortBy = "SHOW_DATE", sortOrder = "desc", filter ='' } = req.body;

        let matchStage = {};
        if (req.body.filter) {
            const filterString = req.body.filter; 
        
            // Extract date range using regex
            const dateMatch = filterString.match(/SHOW_DATE\s+between\s+'([^']+)' AND '([^']+)'/i);
            if (dateMatch) {
                const startDateStr = dateMatch[1];
                const endDateStr = dateMatch[2];
        
                // Convert to valid JavaScript Date format
                const startDate = new Date(startDateStr.replace(":", "T"));
                const endDate = new Date(endDateStr.replace(":", "T"));
        
                if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                    matchStage["SHOW_DATE"] = { $gte: startDate, $lte: endDate };
                } else {
                    console.error("Invalid dates after parsing.");
                }
            }
        }

        if (screenName) matchStage["SCREEN_NAME"] = { $regex: new RegExp(screenName, "i") };

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        // Aggregate sales data
        // const salesReportAggregation = [
        //     { $match: matchStage }, // Apply filters
        //     {
        //         $lookup: {
        //             from: "ticketbookingdetailsplays",
        //             localField: "_id",
        //             foreignField: "TICKET_BOOKING_PLAY_ID",
        //             as: "booking_details",
        //         },
        //     },
        //     { $unwind: { path: "$booking_details", preserveNullAndEmptyArrays: true } },
        //     {
        //         $group: {
        //             _id: {
        //                 SHOW_DATE: "$SHOW_DATE",
        //                 SCREEN_NAME: "$SCREEN_NAME",
        //                 THEATER_ID: "$THEATER_ID",
        //                 PLAY_ID: "$booking_details.PLAY_ID",
        //             },
        //             TOTAL_TICKETS_SOLD: {
        //                 $sum: {
        //                     $reduce: {
        //                         input: { $ifNull: ["$booking_details.SEAT_NUMBERS", []] }, // Ensure non-null
        //                         initialValue: 0,
        //                         in: { $add: [{ $size: { $split: ["$$this", ", "] } }, "$$value"] },
        //                     },
        //                 },
        //             },
        //             TOTAL_REVENUE: {
        //                 $sum: { $toDouble: "$booking_details.AMOUNT" },
        //             },
        //         },
        //     },
        //     { $match: { TOTAL_REVENUE: { $gt: 0 } } }, // Exclude records where revenue is 0
        //     {
        //         $project: {
        //             _id: 0,
        //             "SHOW_DATE": "$_id.SHOW_DATE",
        //             "SCREEN_NAME": "$_id.SCREEN_NAME",
        //             "PLAY_ID": "$_id.PLAY_ID",
        //             "THEATER_ID": "$_id.THEATER_ID",
        //             "TOTAL_TICKETS_SOLD": "$TOTAL_TICKETS_SOLD",
        //             "TOTAL_REVENUE": "$TOTAL_REVENUE"
        //         },
        //     }
        // ];

        const salesReportAggregation = [
            { 
                $addFields: { SHOW_DATE: { $toDate: "$SHOW_DATE" } }  // Convert string to Date
            },
            { $match: matchStage },  // Apply filters after conversion
            {
                $lookup: {
                    from: "ticketbookingdetailsplays",
                    localField: "_id",
                    foreignField: "TICKET_BOOKING_PLAY_ID",
                    as: "booking_details",
                },
            },
            { $unwind: { path: "$booking_details", preserveNullAndEmptyArrays: true } },
            {
                $group: {
                    _id: {
                        SHOW_DATE: "$SHOW_DATE",
                        SCREEN_NAME: "$SCREEN_NAME",
                        THEATER_ID: "$THEATER_ID",
                        PLAY_ID: "$booking_details.PLAY_ID",
                    },
                    TOTAL_TICKETS_SOLD: {
                        $sum: {
                            $reduce: {
                                input: { $ifNull: ["$booking_details.SEAT_NUMBERS", []] },
                                initialValue: 0,
                                in: { $add: [{ $size: { $split: ["$$this", ", "] } }, "$$value"] },
                            },
                        },
                    },
                    TOTAL_REVENUE: {
                        $sum: { $toDouble: "$booking_details.AMOUNT" },
                    },
                },
            },
            { $match: { TOTAL_REVENUE: { $gt: 0 } } }, 
            {
                $project: {
                    _id: 0,
                    "SHOW_DATE": "$_id.SHOW_DATE",
                    "SCREEN_NAME": "$_id.SCREEN_NAME",
                    "PLAY_ID": "$_id.PLAY_ID",
                    "THEATER_ID": "$_id.THEATER_ID",
                    "TOTAL_TICKETS_SOLD": "$TOTAL_TICKETS_SOLD",
                    "TOTAL_REVENUE": "$TOTAL_REVENUE"
                },
            }
        ];

        // Get total count after filtering
        const totalRecords = (await TicketBookingPlay.aggregate([...salesReportAggregation, { $count: "count" }]))[0]?.count || 0;

        // Apply pagination and sorting
        salesReportAggregation.push(
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum }
        );

        const salesReport = await TicketBookingPlay.aggregate(salesReportAggregation);

        // Extract unique Movie IDs
        const playIds = [...new Set(salesReport.map((item) => item["PLAY_ID"]).filter(id => id))];

        const theaterIds = [...new Set(salesReport.map((item) => item["THEATER_ID"]).filter(id => id))];

        var supportKey = req.headers['supportkey'];
        let playMap = {};
        if (playIds.length > 0) {
            const plays = await executeQueryDataPromise(`SELECT id, name FROM play_master WHERE id IN (?)`, [playIds], supportKey);

            playMap = plays.reduce((acc, play) => {
                acc[play.id] = play.name;
                return acc;
            }, {});
        }

        let theaterMap = {};
        if (theaterIds.length > 0) {
            const theaters = await executeQueryDataPromise(`SELECT id, name FROM theatre_master WHERE id IN (?)`, [theaterIds], supportKey);

            theaterMap = theaters.reduce((acc, theater) => {
                acc[theater.id] = theater.name;
                return acc;
            }, {});
        }

        // Attach MOVIE_NAME to the sales report
        const finalReport = salesReport.map((item) => ({
            ...item,
            "PLAY_NAME": playMap[item["PLAY_ID"]] || "Unknown",
            "THEATER_NAME": theaterMap[item["THEATER_ID"]] || "Unknown"  // ✅ Corrected placement
        }));

        const totalPages = Math.ceil(totalRecords / limitNum);

        // Send final response
        res.status(200).json({
            "code": 200,
            page: pageNum,
            limit: limitNum,
            totalPages,
            totalRecords,
            data: finalReport,
        });

    } catch (error) {
        console.error("Error fetching daily sales report:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

const executeQueryDataPromise = (query, params, supportKey) => {
    return new Promise((resolve, reject) => {
        mm.executeQueryData(query, params, supportKey, (error, result) => {
            if (error) {
                console.log("MySQL Error:", error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                reject(error);
            } else {
                resolve(result);
            }
        });
    });
};

exports.getMonthlySaleReportPlay = async (req, res) => {
    try {
        const { monthYear, theaterName, page = 1, limit = 10, sortBy = "Month-Year", sortOrder = "desc" } = req.query;

        let matchStage = {};
        if (monthYear) {
            const [year, month] = monthYear.split("-");
            matchStage["SHOW_DATE"] = {
                $gte: new Date(`${year}-${month}-01T00:00:00Z`),
                $lt: new Date(`${year}-${month}-31T23:59:59Z`), // Ensures full month range
            };
        }
        if (theaterName) matchStage["THEATER_NAME"] = { $regex: new RegExp(theaterName, "i") };

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReport = await TicketBookingPlay.aggregate([
            {
                $addFields: {
                    SHOW_DATE: {
                        $dateFromString: {
                            dateString: "$SHOW_DATE",
                            onError: new Date("1970-01-01"),  // Default date to prevent crashes
                            onNull: new Date("1970-01-01")
                        }
                    }
                }
            },
            { $match: matchStage }, // Apply filters
            {
                $lookup: {
                    from: "ticketbookingdetailsplays",
                    localField: "_id",
                    foreignField: "TICKET_BOOKING_PLAY_ID",
                    as: "booking_details",
                },
            },
            { $unwind: { path: "$booking_details", preserveNullAndEmptyArrays: true } },
            {
                $group: {
                    _id: {
                        MONTH_YEAR: { $dateToString: { format: "%Y-%m", date: "$SHOW_DATE" } },
                        THEATER_ID: "$THEATER_ID",
                    },
                    TOTAL_REVENUE: { $sum: { $toDouble: "$booking_details.AMOUNT" } },
                },
            },
            { $match: { TOTAL_REVENUE: { $gt: 0 } } }, // Exclude records where revenue is 0
            {
                $project: {
                    _id: 0,
                    "MONTH_YEAR": "$_id.MONTH_YEAR",
                    "THEATER_ID": "$_id.THEATER_ID",
                    "TOTAL_REVENUE": "$TOTAL_REVENUE",
                },
            },
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum },
        ]);

        // Extract unique Theater IDs
        const theaterIds = [...new Set(salesReport.map((item) => item["THEATER_ID"]).filter(id => id))];

        let theaterMap = {};
        if (theaterIds.length > 0) {
            const theaters = await executeQueryDataPromise(
                `SELECT id, name FROM theatre_master WHERE id IN (?)`,
                [theaterIds],
                req.headers['supportkey']
            );

            theaterMap = theaters.reduce((acc, theater) => {
                acc[theater.id] = theater.name;
                return acc;
            }, {});
        }

        // Attach THEATER_NAME to the sales report
        const finalReport = salesReport.map((item) => ({
            ...item,
            "THEATER_NAME": theaterMap[item["THEATER_ID"]] || "Unknown",
        }));

        // Count total records
        const totalRecordsResult = await TicketBookingPlay.aggregate([
            {
                $addFields: {
                    SHOW_DATE: {
                        $dateFromString: {
                            dateString: "$SHOW_DATE",
                            onError: new Date("1970-01-01"),
                            onNull: new Date("1970-01-01")
                        }
                    }
                }
            },
            { $match: matchStage },
            {
                $lookup: {
                    from: "ticketbookingdetailsplays",
                    localField: "_id",
                    foreignField: "TICKET_BOOKING_PLAY_ID",
                    as: "booking_details",
                },
            },
            { $unwind: { path: "$booking_details", preserveNullAndEmptyArrays: true } },
            {
                $group: {
                    _id: {
                        MONTH_YEAR: { $dateToString: { format: "%Y-%m", date: "$SHOW_DATE" } },
                        THEATER_ID: "$THEATER_ID",
                    },
                    TOTAL_REVENUE: { $sum: { $toDouble: "$booking_details.AMOUNT" } },
                },
            },
            { $match: { TOTAL_REVENUE: { $gt: 0 } } },
            { $count: "total" }
        ]);

        const totalRecordsCount = totalRecordsResult.length > 0 ? totalRecordsResult[0].total : 0;
        const totalPages = Math.ceil(totalRecordsCount / limitNum);

        // Send final response
        res.status(200).json({
            "code": 200,
            page: pageNum,
            limit: limitNum,
            totalPages,
            totalRecords: totalRecordsCount,
            data: finalReport,
        });

    } catch (error) {
        console.error("Error fetching monthly sales report:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};