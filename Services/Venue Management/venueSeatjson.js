const venueSeatjson = require("../../models/venueSeatjson");
const Venue = require("../../models/venue");
const fs = require("fs");

exports.get = async (req, res) => {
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

        if (searchValue && req.body.searchFields?.length) {
            const searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        const totalCount = await venueSeatjson.countDocuments(filter);
        const rawData = await venueSeatjson.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        const data = rawData.map(item => {
            const doc = item.toObject();
            try {
                const layoutStr = doc.LAYOUT_JSON?.toString('utf8') || '';
                doc.LAYOUT_JSON = JSON.parse(layoutStr);
            } catch (err) {
                console.error("Error parsing LAYOUT_JSON:", err);
                doc.LAYOUT_JSON = null;
            }
            return doc;
        });
		
		//const data = rawData;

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

exports.create = async (req, res) => {
    try {

        const data = req.body;
        data
        console.log("data", data);
        const newvenueDetails = new venueSeatjson(data);

        const savedvenueDetails = await newvenueDetails.save();
        res.status(200).json({
            code: 200,
            message: "venueSeatjson information saved successfully."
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
        const { ID, ...data } = req.body;

        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        }

        const updatedvenueDetails = await venueSeatjson.findByIdAndUpdate(ID, data, { new: true });

        if (!updatedvenueDetails) {
            return res.status(404).json({
                code: 404,
                message: "venueSeatjson not found.",
            });
        }

        res.status(200).json({
            code: 200,
            message: "venueSeatjson information updated successfully.",
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.updateSeatJson = async (req, res) => {
    try {
        const { VENUE_ID, ...data } = req.body;
		
		const IS_DRAFT = req.body.IS_DRAFT;
        const LAYOUT_JSON = req.body.LAYOUT_JSON;
        const SCREEN_TYPE = req.body.SCREEN_TYPE;
		
        if (!VENUE_ID) {
            return res.status(400).json({
                code: 400,
                message: "VENUE_ID is required for updating or creating.",
            });
        }
		
		const dataset = {
            IS_DRAFT: IS_DRAFT,
            LAYOUT_JSON: LAYOUT_JSON
        }

        const updatedvenueDetails = await venueSeatjson.findOneAndUpdate(
            { VENUE_ID },
            dataset,
            { new: true, upsert: true }
        );

        res.status(200).json({
            code: 200,
            message: "venueSeatjson information updated or created successfully.",
            //data: updatedvenueDetails,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getVenueLayoutByIds = async (req, res) => {
    try {
        const {
            venueIds = [],
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = []
        } = req.body;

        // Validation
        if (!Array.isArray(venueIds) || venueIds.length === 0) {
            return res.send({
                code: 400,
                message: "venueIds must be a non-empty array of venue _id values.",
            });
        }

        const mongoose = require("mongoose");
        const objectIds = venueIds.map(id => new mongoose.Types.ObjectId(id));
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;

        // Build filter
        let filter = { _id: { $in: objectIds } };

        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        // Total count
        const totalCount = await Venue.countDocuments(filter);

        // Aggregation
        const data = await Venue.aggregate([
            { $match: filter },
            { $sort: { [sortKey]: sortOrder } },
            {
                $lookup: {
                    from: "venueseatjsondatas",
                    localField: "_id",
                    foreignField: "VENUE_ID",
                    as: "seatData"
                }
            },
            {
                $addFields: {
                    LAYOUT_JSON: {
                        $cond: {
                            if: { $eq: ["$seatData", []] },
                            then: null,
                            else: { $arrayElemAt: ["$seatData.LAYOUT_JSON", 0] }
                        }
                    }
                }
            },
            {
                $project: {
                    _id: 1,
                    VENUE_NAME: 1,
                    ADDRESS_DETAILS: 1,
                    HOSTING_TYPE: 1,
                    LAYOUT_JSON: 1,
					VENUE_SCREEN_TYPE: "$SCREEN_TYPE",
					MAX_CAPACITY:1
                }
            }
        ]);

        const formattedData = data.map(item => ({
            ...item,
            LAYOUT_JSON: typeof item.LAYOUT_JSON === "string"
                ? item.LAYOUT_JSON // already a string, don't stringify again
                : item.LAYOUT_JSON
                    ? JSON.stringify(item.LAYOUT_JSON)
                    : null
        }));


        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data: formattedData
        });

    } catch (error) {
        console.error("Error in getVenueLayoutByIds:", error);
        return res.send({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};

exports.getSeatLayoutJson26_08 = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = [],
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Ensure filter is always an object
        let parsedFilter = {};
        try {
            parsedFilter = typeof filter === "string" ? JSON.parse(filter) : (filter || {});
        } catch (err) {
            console.warn("Invalid filter format:", err);
        }

        // Construct finalFilter including search if any
        let finalFilter = parsedFilter;

        if (searchValue && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };

            finalFilter = Object.keys(parsedFilter).length > 0
                ? { $and: [parsedFilter, searchFilter] }
                : searchFilter;
        }
        
        if (Object.keys(finalFilter).length > 0) {
            finalFilter = { $and: [finalFilter, { STATUS: true }] };
        } else {
            finalFilter = { STATUS: true };
        }

        // Aggregation pipeline
        const pipeline = [
            { $match: finalFilter },
            {
                $lookup: {
                    from: "venueseatjsondatas",
                    localField: "_id",
                    foreignField: "VENUE_ID",
                    as: "seatData",
                    pipeline: [
                        { 
                            $match: { 
                                IS_DRAFT: false,
                                LAYOUT_JSON: { $exists: true, $ne: null }
                            } 
                        }
                    ]
                }
            },
            { $match: { "seatData.0": { $exists: true } } },
            { $sort: { [sortKey]: sortOrder } },
            { $skip: skip },
            { $limit: parseInt(pageSize) },
            {
                $project: {
                    _id: 1,
                    VENUE_NAME: 1,
                    VENUE_SLUG: 1,
                    HOSTING_TYPE: 1,
                    CITY_ID: 1,
                    CITY_NAME: 1
                    // Explicitly excluding all other fields by not including them
                }
            }
        ];

        // Count pipeline
        const countPipeline = [
            { $match: finalFilter },
            {
                $lookup: {
                    from: "venueseatjsondatas",
                    localField: "_id",
                    foreignField: "VENUE_ID",
                    as: "seatData",
                    pipeline: [
                        { 
                            $match: { 
                                IS_DRAFT: false,
                                LAYOUT_JSON: { $exists: true, $ne: null }
                            } 
                        }
                    ]
                }
            },
            { $match: { "seatData.0": { $exists: true } } },
            { $count: "total" }
        ];

        const totalCountResult = await Venue.aggregate(countPipeline);
        const totalCount = totalCountResult[0]?.total || 0;

        const data = await Venue.aggregate(pipeline);

        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data
        });

    } catch (error) {
        console.error("Error in venue list:", error);
        return res.send({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};




exports.getSeatLayoutJson = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            filter = {},
            searchFields = [],
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;

        // Ensure filter is always an object
        let parsedFilter = {};
        try {
            parsedFilter = typeof filter === "string" ? JSON.parse(filter) : (filter || {});
        } catch (err) {
            console.warn("Invalid filter format:", err);
        }

        // Construct finalFilter including search if any
        let finalFilter = parsedFilter;

        if (searchValue && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };

            finalFilter = Object.keys(parsedFilter).length > 0
                ? { $and: [parsedFilter, searchFilter] }
                : searchFilter;
        }

        if (Object.keys(finalFilter).length > 0) {
            finalFilter = { $and: [finalFilter, { STATUS: true }] };
        } else {
            finalFilter = { STATUS: true };
        }

        // Aggregation pipeline
        const pipeline = [
            { $match: finalFilter },
            {
                $lookup: {
                    from: "venueseatjsondatas",
                    localField: "_id",
                    foreignField: "VENUE_ID",
                    as: "seatData",
                    pipeline: [
                        {
                            $match: {
                                IS_DRAFT: false,
                                LAYOUT_JSON: { $exists: true, $ne: null }
                            }
                        }
                    ]
                }
            },
            { $match: { "seatData.0": { $exists: true } } },
            { $sort: { [sortKey]: sortOrder } },
            { $skip: skip },
            { $limit: parseInt(pageSize) },
            {
                $project: {
                    _id: 1,
                    VENUE_NAME: 1,
                    VENUE_SLUG: 1,
                    HOSTING_TYPE: 1,
                    CITY_ID: 1,
                    CITY_NAME: 1,
                    SCREEN_TYPE: 1
                    // Explicitly excluding all other fields by not including them
                }
            }
        ];

        // Count pipeline
        const countPipeline = [
            { $match: finalFilter },
            {
                $lookup: {
                    from: "venueseatjsondatas",
                    localField: "_id",
                    foreignField: "VENUE_ID",
                    as: "seatData",
                    pipeline: [
                        {
                            $match: {
                                IS_DRAFT: false,
                                LAYOUT_JSON: { $exists: true, $ne: null }
                            }
                        }
                    ]
                }
            },
            { $match: { "seatData.0": { $exists: true } } },
            { $count: "total" }
        ];

        const totalCountResult = await Venue.aggregate(countPipeline);
        const totalCount = totalCountResult[0]?.total || 0;

        const data = await Venue.aggregate(pipeline);

        return res.send({
            code: 200,
            message: "success",
            count: totalCount,
            data
        });

    } catch (error) {
        console.error("Error in venue list:", error);
        return res.send({
            code: 500,
            message: "Something went wrong.",
            error: error.message
        });
    }
};