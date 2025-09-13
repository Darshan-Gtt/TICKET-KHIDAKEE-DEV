const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const TicketBooking = require('../../models/ticketBooking');
const mongoose = require('mongoose');
const TicketBookingDetails = require('../../models/ticketBookingDetails');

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

exports.getDailySaleReportMovie_old = async (req, res) => {
    try {
        const { SHOW_DATE, screenName, page = 1, limit = 10, sortBy = "SHOW_DATE", sortOrder = "desc", filter = '' } = req.body;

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
        
            // Extract MOVIE_NAME from filter string
            const movieMatch = filterString.match(/MOVIE_NAME\s*=\s*'([^']+)'/i);
            if (movieMatch) {
                const movieName = movieMatch[1];
        
                // Fetch MOVIE_ID from MySQL
                const movieResult = await executeQueryDataPromise(
                    `SELECT id FROM movie_master WHERE name = ?`,
                    [movieName],
                    req.headers['supportkey']
                );

                console.log("movieResult",movieResult);
        
                if (movieResult.length > 0) {
                    const movieId = movieResult[0].id;
                    matchStage["booking_details.MOVIE_ID"] = movieId;
                    console.log("matchStage",matchStage);
                } else {
                    console.warn(`No matching MOVIE_ID found for MOVIE_NAME: ${movieName}`);
                }
            }
        }

        if (screenName) matchStage["SCREEN_NAME"] = { $regex: new RegExp(screenName, "i") };

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReportAggregation = [
            {
                $addFields: { SHOW_DATE: { $toDate: "$SHOW_DATE" } }  // Convert string to Date
            },
            { $match: matchStage },  // Apply filters after conversion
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
                        THEATER_ID: "$THEATER_ID",
                        MOVIE_ID: "$booking_details.MOVIE_ID",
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
                    "MOVIE_ID": "$_id.MOVIE_ID",
                    "THEATER_ID": "$_id.THEATER_ID",
                    "TOTAL_TICKETS_SOLD": "$TOTAL_TICKETS_SOLD",
                    "TOTAL_REVENUE": "$TOTAL_REVENUE"
                },
            }
        ];

        // Get total count after filtering
        const totalRecords = (await TicketBooking.aggregate([...salesReportAggregation, { $count: "count" }]))[0]?.count || 0;

        // Apply pagination and sorting
        salesReportAggregation.push(
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum }
        );

        const salesReport = await TicketBooking.aggregate(salesReportAggregation);

        // Extract unique Movie IDs
        const movieIds = [...new Set(salesReport.map((item) => item["MOVIE_ID"]).filter(id => id))];

        const theaterIds = [...new Set(salesReport.map((item) => item["THEATER_ID"]).filter(id => id))];

        var supportKey = req.headers['supportkey'];
        let movieMap = {};
        if (movieIds.length > 0) {
            const movies = await executeQueryDataPromise(`SELECT id, name FROM movie_master WHERE id IN (?)`, [movieIds], supportKey);

            movieMap = movies.reduce((acc, movie) => {
                acc[movie.id] = movie.name;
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
            "MOVIE_NAME": movieMap[item["MOVIE_ID"]] || "Unknown",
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

exports.getMonthlySaleReportMovie = async (req, res) => {
    try {
        const { page = 1, limit = 10, sortBy = "Month-Year", sortOrder = "desc" , filter =''} = req.body;

        let extractedMonthYear = null;
        let theaterNameFilter = null;

        // Extracting the month-year value from the filter string
        const match = filter.match(/MONTH_YEAR\s*=\s*'(\d{4}-\d{2})'/);
        if (match) {
            extractedMonthYear = match[1]; // Extracted value like '2025-01'
        }

        const theaterMatch = filter.match(/THEATER_NAME\s+like\s+'%([^%]+)%'/i);
        if (theaterMatch) {
            theaterNameFilter = theaterMatch[1];  // Extracted theater name, e.g., 'Prabhat'
        }

        let matchStage = {};

        if (extractedMonthYear) {
            matchStage["$expr"] = {
                $eq: [{ $dateToString: { format: "%Y-%m", date: "$SHOW_DATE" } }, extractedMonthYear]
            };
        }

        let theaterIds = [];

        // If a theater name filter is provided, fetch matching theater IDs from MySQL
        if (theaterNameFilter) {
            const theaters = await executeQueryDataPromise(
                `SELECT id FROM theatre_master WHERE name LIKE ?`,
                [`%${theaterNameFilter}%`],
                req.headers['supportkey']
            );
            theaterIds = theaters.map(theater => theater.id);
        }

        // Apply Theater ID filter if applicable
        if (theaterIds.length > 0) {
            matchStage["THEATER_ID"] = { $in: theaterIds };
        }

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReport = await TicketBooking.aggregate([
            {
                $addFields: {
                    SHOW_DATE: {
                        $cond: {
                            if: { $eq: [{ $type: "$SHOW_DATE" }, "string"] },
                            then: {
                                $dateFromString: {
                                    dateString: "$SHOW_DATE",
                                    onError: new Date("1970-01-01"),
                                    onNull: new Date("1970-01-01")
                                }
                            },
                            else: "$SHOW_DATE"
                        }
                    }
                }
            },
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
        const uniqueTheaterIds = [...new Set(salesReport.map(item => item["THEATER_ID"]).filter(id => id))];

        let theaterMap = {};
        if (uniqueTheaterIds.length > 0) {
            const theaters = await executeQueryDataPromise(
                `SELECT id, name FROM theatre_master WHERE id IN (?)`,
                [uniqueTheaterIds],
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
        const totalRecordsResult = await TicketBooking.aggregate([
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

exports.getMoviewiseSaleReport = async (req, res) => {
    try {
        let { filters = "{}", sortBy = "Total Revenue", sortOrder = "desc", page = 1, limit = 10 } = req.query;

        // Parse filters from string to object
        filters = JSON.parse(filters);
        page = parseInt(page);
        limit = parseInt(limit);
        sortOrder = sortOrder === "asc" ? 1 : -1;

        const matchStage = {};

        // 🎯 Apply Filters
        if (filters.startDate && filters.endDate) {
            matchStage["BOOKING_DATE"] = {
                $gte: new Date(filters.startDate),
                $lte: new Date(filters.endDate)
            };
        }
        if (filters.movieName) {
            matchStage["MOVIE_ID"] = filters.movieName;
        }
        if (filters.theaterName) {
            matchStage["THEATER_ID"] = filters.theaterName;
        }

        // 🎯 MongoDB Aggregation
        const movieWiseSalesReport = await TicketBooking.aggregate([
            {
                $addFields: {
                    BOOKING_DATE: { $toDate: "$BOOKING_DATE" } // Convert string date to Date type
                }
            },
            { $match: matchStage }, // Apply filters
            {
                $group: {
                    _id: {
                        movieId: "$MOVIE_ID",
                        theaterId: "$THEATER_ID"
                    },
                    totalTicketsSold: { $sum: "$TICKETS_SOLD" },
                    totalRevenue: { $sum: { $toDouble: "$BOOKING_AMOUNT" } }
                }
            },
            // Lookup Movie Name
            {
                $lookup: {
                    from: "movie_master",
                    localField: "_id.movieId",
                    foreignField: "id",
                    as: "movie"
                }
            },
            { $unwind: { path: "$movie", preserveNullAndEmptyArrays: true } },
            // Lookup Theater Name
            {
                $lookup: {
                    from: "theatre_master",
                    localField: "_id.theaterId",
                    foreignField: "id",
                    as: "theater"
                }
            },
            { $unwind: { path: "$theater", preserveNullAndEmptyArrays: true } },
            // Projection
            {
                $project: {
                    _id: 0,
                    "Movie Name": "$movie.name",
                    "Theater Name": "$theater.name",
                    "Total Tickets Sold": "$totalTicketsSold",
                    "Total Revenue": "$totalRevenue"
                }
            },
            { $sort: { [sortBy]: sortOrder } }, // Sorting
            { $skip: (page - 1) * limit }, // Pagination: Skip documents
            { $limit: limit } // Pagination: Limit results
        ]);

        // 🎯 Count Total Records for Pagination
        const totalRecords = await TicketBooking.countDocuments(matchStage);
        const totalPages = Math.ceil(totalRecords / limit);

        // 🎯 Response
        res.json({
            page,
            limit,
            totalPages,
            totalRecords,
            data: movieWiseSalesReport
        });

    } catch (error) {
        console.error("Error:", error);
        res.status(500).json({ message: "Internal Server Error", error });
    }
}

exports.getDailySaleReportMovie = async (req, res) => {
    try {
        const { SHOW_DATE, screenName, page = 1, limit = 10, sortBy = "SHOW_DATE", sortOrder = "desc", filter = '' } = req.body;
        var supportKey = req.headers['supportkey'];

        let matchStage = {};

        // Remove leading "AND" if present
        let cleanFilter = filter.trim().replace(/^AND\s+/i, "");

        // Extract date range using regex
        const dateMatch = cleanFilter.match(/SHOW_DATE\s+between\s+'([^']+)' AND '([^']+)'/i);
        if (dateMatch) {
            const startDate = new Date(dateMatch[1].replace(":", "T"));
            const endDate = new Date(dateMatch[2].replace(":", "T"));

            if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                matchStage["SHOW_DATE"] = { $gte: startDate, $lte: endDate };
            }
        }

        // Extract SCREEN_NAME condition
        const screenMatch = cleanFilter.match(/SCREEN_NAME\s*=\s*'([^']+)'/i);
        let screenNameFilter = null;

        if (screenMatch) {
            screenNameFilter = new RegExp(`^${screenMatch[1]}$`, "i"); // Case-insensitive exact match
        }

        // Extract MOVIE_NAME condition
        const movieMatch = cleanFilter.match(/MOVIE_NAME\s*=\s*'([^']+)'/i);
        let movieIdFilter = null;

        if (movieMatch) {
            const movieName = movieMatch[1];

            // Fetch MOVIE_ID from SQL database
            const movies = await executeQueryDataPromise(
                `SELECT id FROM movie_master WHERE name = ? LIMIT 1`,
                [movieName],
                supportKey
            );

            if (movies.length > 0) {
                movieIdFilter = movies[0].id;
            } else {
                // No matching movie found, return empty response
                return res.status(200).json({
                    code: 200,
                    page: page,
                    limit: limit,
                    totalPages: 0,
                    totalRecords: 0,
                    data: [],
                });
            }
        }

        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const sortDirection = sortOrder === "asc" ? 1 : -1;

        const salesReportAggregation = [
            {
                "$addFields": {
                    "SHOW_DATE": { "$toDate": "$SHOW_DATE" }
                }
            },
            {
                "$lookup": {
                    "from": "ticketbookingdetails",
                    "localField": "_id",
                    "foreignField": "TICKET_BOOKING_ID",
                    "as": "booking_details"
                }
            },
            {
                "$unwind": {
                    "path": "$booking_details",
                    "preserveNullAndEmptyArrays": true
                }
            },
            {
                "$match": {  // Apply MOVIE_ID filter if it exists
                    ...(movieIdFilter ? { "booking_details.MOVIE_ID": movieIdFilter } : {})
                }
            },
            {
                "$match": {  // Apply SCREEN_NAME filter if it exists
                    ...(screenNameFilter ? { "SCREEN_NAME": screenNameFilter } : {})
                }
            },
            {
                "$group": {
                    "_id": {
                        "SHOW_DATE": "$SHOW_DATE",
                        "SCREEN_NAME": "$SCREEN_NAME",
                        "THEATER_ID": "$THEATER_ID",
                        "MOVIE_ID": "$booking_details.MOVIE_ID"
                    },
                    "TOTAL_TICKETS_SOLD": {
                        "$sum": {
                            "$reduce": {
                                "input": { "$ifNull": ["$booking_details.SEAT_NUMBERS", []] },
                                "initialValue": 0,
                                "in": {
                                    "$add": [
                                        { "$size": { "$split": ["$$this", ", "] } },
                                        "$$value"
                                    ]
                                }
                            }
                        }
                    },
                    "TOTAL_REVENUE": {
                        "$sum": { "$toDouble": "$booking_details.AMOUNT" }
                    }
                }
            },
            {
                "$match": {
                    "TOTAL_REVENUE": { "$gt": 0 }
                }
            },
            {
                "$project": {
                    "_id": 0,
                    "SHOW_DATE": "$_id.SHOW_DATE",
                    "SCREEN_NAME": "$_id.SCREEN_NAME",
                    "MOVIE_ID": "$_id.MOVIE_ID",
                    "THEATER_ID": "$_id.THEATER_ID",
                    "TOTAL_TICKETS_SOLD": "$TOTAL_TICKETS_SOLD",
                    "TOTAL_REVENUE": "$TOTAL_REVENUE"
                }
            }
        ];

        // Get total count after filtering
        const totalRecords = (await TicketBooking.aggregate([...salesReportAggregation, { $count: "count" }]))[0]?.count || 0;

        // Apply pagination and sorting
        salesReportAggregation.push(
            { $sort: { [sortBy]: sortDirection } },
            { $skip: (pageNum - 1) * limitNum },
            { $limit: limitNum }
        );

        const salesReport = await TicketBooking.aggregate(salesReportAggregation);

        // Extract unique Movie IDs and Theater IDs
        const movieIds = [...new Set(salesReport.map((item) => item["MOVIE_ID"]).filter(id => id))];
        const theaterIds = [...new Set(salesReport.map((item) => item["THEATER_ID"]).filter(id => id))];

        let movieMap = {};
        if (movieIds.length > 0) {
            const movies = await executeQueryDataPromise(
                `SELECT id, name FROM movie_master WHERE id IN (?)`,
                [movieIds],
                supportKey
            );

            movieMap = movies.reduce((acc, movie) => {
                acc[movie.id] = movie.name;
                return acc;
            }, {});
        }

        let theaterMap = {};
        if (theaterIds.length > 0) {
            const theaters = await executeQueryDataPromise(
                `SELECT id, name FROM theatre_master WHERE id IN (?)`,
                [theaterIds],
                supportKey
            );

            theaterMap = theaters.reduce((acc, theater) => {
                acc[theater.id] = theater.name;
                return acc;
            }, {});
        }

        // Attach MOVIE_NAME and THEATER_NAME to the sales report
        const finalReport = salesReport.map((item) => ({
            ...item,
            "MOVIE_NAME": movieMap[item["MOVIE_ID"]] || "Unknown",
            "THEATER_NAME": theaterMap[item["THEATER_ID"]] || "Unknown"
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
