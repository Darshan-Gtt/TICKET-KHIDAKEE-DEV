const venue = require("../../models/venue");
const eventScheduleDetails = require("../../models/eventScheduleDetails");
const mm = require('../../utilities/globalModule');
const venueLog = require('../../models/venueLogs');
const async = require('async')
const manageUnchartedVenue = require('../../models/manageUnchartedVenue'); 
const VenueSection = require('../../models/venueSeatjson');
const mongoose = require('mongoose');

exports.mapVenues = (req, res) => {
    var VENUE_ID = req.body.VENUE_ID;
    var STATUS = req.body.STATUS;
    var IS_ACTIVE = STATUS == 'M' ? '1' : '0';
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from co_ordinator_venue_mapping where CO_ORDINATOR_ID=? and VENUE_ID=?`, [roleDetailsItem.CO_ORDINATOR_ID, VENUE_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update co_ordinator_venue_mapping set IS_ACTIVE = ?, STATUS = ? where  ID = ?`, [IS_ACTIVE, STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        mm.executeDML('INSERT INTO co_ordinator_venue_mapping (CO_ORDINATOR_ID,VENUE_ID,IS_ACTIVE,STATUS) VALUES (?,?,?,?)', [roleDetailsItem.CO_ORDINATOR_ID, VENUE_ID, IS_ACTIVE, STATUS], supportKey, connection, (error, resultsInsert) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null)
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
                    "message": "Failed to Insert coordinateVenueMapping information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "coordinateVenueMapping information saved successfuly"
                });
            }
        });
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMapVenues = (req, res) => {
    var VENUE_ID = req.body.VENUE_ID;
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from co_ordinator_venue_mapping where VENUE_ID=? and CO_ORDINATOR_ID=?`, [VENUE_ID, roleDetailsItem.CO_ORDINATOR_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update co_ordinator_venue_mapping set IS_ACTIVE = ?, STATUS = ? where  ID = ?`, [roleDetailsItem.IS_ACTIVE, 'M', resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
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
                    "message": "Failed to update coordinateVenueMapping information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "coordinateVenueMapping updated Successfully",
                });
            }
        });
    } catch (error) {
        // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.getvenueMappingData = (req, res) => {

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
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];

    try {
        mm.executeQuery('select count(*) as cnt from view_co_ordinator_venue_mapping where 1 ' + countCriteria, supportKey, (error, results1) => {
            if (error) {
                console.log(error);
                // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                res.send({
                    "code": 400,
                    "message": "Failed to get mapping count.",
                });
            }
            else {
                mm.executeQuery('select * from view_co_ordinator_venue_mapping where 1 ' + criteria, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to get mapping information."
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
    } catch (error) {
        // logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}

exports.unMappedVenues = (req, res) => {
    const supportKey = req.headers['supportkey'];
    const pageIndex = parseInt(req.body.pageIndex) || 0;
    const pageSize = parseInt(req.body.pageSize) || 0;
    const sortKey = req.body.sortKey || 'ID';
    const sortValue = req.body.sortValue || 'DESC';
    const rawFilter = req.body.filter || '';
    const VENUE_ID = req.body.VENUE_ID;
    const IS_FILTER_WRONG = mm.sanitizeFilter(rawFilter); // Should return "0" if OK

    // Validate required inputs
    if (IS_FILTER_WRONG !== "0" || !VENUE_ID) {
        return res.status(400).send({
            code: 400,
            message: "Invalid filter parameter or coordinator ID."
        });
    }
    console.log("if filter");

    // Pagination
    const start = pageIndex && pageSize ? (pageIndex - 1) * pageSize : 0;
    const limitClause = pageIndex && pageSize ? `LIMIT ${start}, ${pageSize}` : '';

    // Filter & sorting
    const orderClause = `ORDER BY ${sortKey} ${sortValue}`;
    const filterClause = rawFilter ? `${rawFilter} ${orderClause} ${limitClause}` : `${orderClause} ${limitClause}`;

    try {
        const sql = `SELECT CO_ORDINATOR_ID FROM co_ordinator_venue_mapping WHERE VENUE_ID = ?`;
        mm.executeQueryData(sql, [VENUE_ID], supportKey, async (error, results) => {
            if (error) {
                console.log(error)
                // logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(400).send({
                    code: 400,
                    message: "Failed to fetch mapped CoOrdinator IDs.",
                });
            } else {
                const coOdninatorIds = results.map(r => r.CO_ORDINATOR_ID);

                mm.executeQueryData('select * from view_co_ordinator_master WHERE STATUS = 1 AND ID NOT IN (?)' + filterClause, [coOdninatorIds.length > 0 ? coOdninatorIds : [0]], supportKey, async (error, resultsCheck) => {
                    if (error) {
                        // logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                        return res.status(400).send({
                            code: 400,
                            message: "Failed to fetch mapped CoOrdinator IDs.",
                        });
                    } else {

                        res.status(200).send({
                            code: 200,
                            message: "Success",
                            count: resultsCheck.length,
                            data: resultsCheck
                        });
                    }
                });


            }
        });
    } catch (error) {
        // logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        res.status(500).send({
            code: 500,
            message: "Internal server error."
        });
    }
};

function addTOGlobalData(GLOBAL_ID, GLOBAL_TYPE, GLOBAL_SEARCH, GLOBAL_TITLE, CITY_NAME, IS_VISIBLE) {
    const systemDate = mm.getSystemDate();

    mm.executeQueryData("SELECT * from global_search_data WHERE GLOBAL_ID = ?", [GLOBAL_ID], "123456789", (error, results) => {
        if (error) {
            console.log(error);
        }
        else {

            if (results.length > 0) {
                mm.executeQueryData("UPDATE global_search_data SET GLOBAL_SEARCH = ?, GLOBAL_TITLE=?, GLOBAL_TYPE = ?, CREATED_MODIFIED_DATETIME = ?, CITY=?, IS_VISIBLE=? WHERE GLOBAL_ID = ?", [GLOBAL_SEARCH, GLOBAL_TITLE, GLOBAL_TYPE, systemDate, CITY_NAME, IS_VISIBLE, GLOBAL_ID], "123456789", (error, results) => {
                    if (error) {
                        console.log(error);
                    }
                    else {
                        console.log("added to global search data");
                    }
                })
            } else {
                mm.executeQueryData("INSERT INTO global_search_data (GLOBAL_ID,GLOBAL_TYPE,GLOBAL_SEARCH,CREATED_MODIFIED_DATETIME,GLOBAL_TITLE,CITY, IS_VISIBLE) VALUES (?,?,?,?,?,?, ?)", [GLOBAL_ID, GLOBAL_TYPE, GLOBAL_SEARCH, systemDate, GLOBAL_TITLE, CITY_NAME, IS_VISIBLE], "123456789", (error, results) => {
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

//modified to add IS_DRAFT in response (I) 24-06-25 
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
        console.log(req.body);

        if (searchValue) {
            searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] }
        }
        console.log("filter", filter);
        const totalCount = await venue.countDocuments(filter);
        console.log("totalCount", totalCount);

        const data = await venue.find(filter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize));

        // Add IS_DRAFT from venueseatjsondata
        const enrichedData = await Promise.all(data.map(async (venueItem) => {
            const seatDoc = await VenueSection.findOne({ VENUE_ID: venueItem._id }, { IS_DRAFT: 1 }).lean();
            return {
                ...venueItem._doc,
                IS_DRAFT: seatDoc ? seatDoc.IS_DRAFT : null
            };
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
        });
    }
};

//checked seq no not repeat -- by ujef
exports.create = async (req, res) => {
    try {
        const data = req.body;

        const existingVenue = await venue.findOne({ SEQUENCE_NO: data.SEQUENCE_NO });
        if (existingVenue) {
            return res.status(300).json({
                code: 300,
                message: "Sequence number already exists.",
            });
        }

        const systemDate = mm.getSystemDate();
        data.CREATED_MODIFIED_DATETIME = systemDate;

        const newVenue = new venue(data);
        const savedvenue = await newVenue.save();

        if (!savedvenue) {
            return res.status(400).json({
                code: 400,
                message: "Failed to save venue.",
            });
        }

        const ID = savedvenue._id.toString();
        const searchData = JSON.stringify(data);
		var IS_VISIBLE =0;

        addTOGlobalData(ID, "Venues", searchData, data.VENUE_NAME, data.CITY_NAME, IS_VISIBLE);
        console.log(req.body);

        /*const logData = {
            VENUE_ID: ID,
            USER_ID: 1,
            USER_NAME: "NAME",
            LOG_TEXT: `User  has created a new venue ${data.VENUE_NAME}`,
            LOG_DATETIME: systemDate
        };*/
		
		const logData = {
            VENUE_ID: ID,
            USER_ID: req.body.authData.USER_ID,
            USER_NAME: req.body.authData.USER_DATA[0].NAME,
            LOG_TEXT: `User ${req.body.authData.USER_DATA[0].NAME} has created a new venue ${data.VENUE_NAME}`,
            LOG_DATETIME: systemDate
        };

        await new venueLog(logData).save();

        res.status(200).json({
    code: 200,
    message: "Venue information saved successfully.",
    VENUE_ID: savedvenue._id  // ← This returns the newly generated ID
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
        const systemDate = mm.getSystemDate()
        data.CREATED_MODIFIED_DATETIME = systemDate
        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        } else {
            const existingVenue = await venue.findOne({ SEQUENCE_NO: data.SEQUENCE_NO, _id: { $ne: ID } });
            if (existingVenue) {
                return res.status(300).json({
                    code: 300,
                    message: "Sequence number already exists.",
                });
            }
			
			// ✅ Check if this venue is used in any published schedule
        const scheduleExists = await eventScheduleDetails.exists({
            VENUE_ID: ID.toString(),
            BOOKING_STATUS: 'S'
        });

        const IS_VISIBLE = scheduleExists ? 1 : 0;


            const updatedVenue = await venue.findByIdAndUpdate(ID, data, { new: true });
            if (!updatedVenue) {
                return res.status(404).json({
                    code: 404,
                    message: "venue not found.",
                });
            }
            else {
                const searchData = JSON.stringify(data);
                addTOGlobalData(ID, "Venues", searchData, data.VENUE_NAME, data.CITY_NAME, IS_VISIBLE);
				console.log("req.body.authData",req.body.authData);
				
				const logData = {
                    "VENUE_ID": ID,
                    "USER_ID": req.body.authData.USER_ID,
                    "USER_NAME": req.body.authData.USER_DATA[0].NAME,
                    "LOG_TEXT": `User ${req.body.authData.USER_DATA[0].NAME} has updated a venue ${data.VENUE_NAME}`,
                    "LOG_DATETIME": systemDate
                }
				
                const saveLog = await new venueLog(logData).save();
                res.status(200).json({
                    code: 200,
                    message: "venue information updated successfully.",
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

exports.getVenueCount = async (req, res) => {
    try {
        const totalCount = await venue.countDocuments();
        const activeCount = await venue.countDocuments({ STATUS: true });
        const inactiveCount = await venue.countDocuments({ STATUS: false });

        res.status(200).json({
            code: 200,
            message: "Venue status statistics fetched successfully.",
            total: totalCount,
            ACTIVE: activeCount,
            DISABLED: inactiveCount
        });
    } catch (error) {
        console.error("Error fetching venue stats:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getVenueWiseUpcommingEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const page = parseInt(pageIndex)
        const size = parseInt(pageSize)
        const skip = (page - 1) * size;
        
        let filter = req.body.filter || {};
        let andConditions = [];

        // Move all top-level filter keys into $and blocks
        Object.entries(filter).forEach(([key, value]) => {
            andConditions.push({ [key]: value });
        });

        // Add additional filters manually
        const today = new Date().toISOString().split("T")[0];
        andConditions.push({ SHOW_DATE: { $gte: today } });
        andConditions.push({ BOOKING_STATUS: "S" });
		andConditions.push({ PUBLISH_FOR_GUEST: false });

        // If searchValue exists, add its condition too
        if (searchValue && Array.isArray(req.body.searchFields)) {
            const searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            andConditions.push(searchFilter);
        }

        // Final filter
        if (andConditions.length > 0) {
            filter = { $and: andConditions };
        } else {
            filter = {}; // fallback
        }
        console.log("filter", filter);

        const pipeline = [
            { $match: filter },
            {
                $lookup: {
                    from: "eventmasters",
                    localField: "EVENT_ID",
                    foreignField: "_id",
                    as: "eventDetails"
                }
            },
            { $unwind: "$eventDetails" },
            {
                $addFields: {
					EVENT_ID:"$eventDetails._id",
                    EVENT_NAME: "$eventDetails.EVENT_NAME",
                    EVENT_IMAGE: "$eventDetails.EVENT_IMAGE",
                    EVENT_LANGUAGE: "$eventDetails.LANGUAGE_NAMES",
                    EVENT_GENRE: "$eventDetails.GENRE_NAMES",
                    CATEGORY_NAME: "$eventDetails.CATEGORY_NAME",
                    CATEGORY_ID: "$eventDetails.CATEGORY_ID",
                    TAGS_NAMES: "$eventDetails.TAGS_NAMES",
					EVENT_SLUG: "$eventDetails.EVENT_SLUG"
                }
            },
            {
                $sort: {
                    EVENT_NAME: 1,
                    SHOW_DATE: 1
                }
            },
            {
                $group: {
                    _id: "$EVENT_NAME",
                    events: { $push: "$$ROOT" },
                    count: { $sum: 1 }
                }
            },
            {
                $project: {
                    event: { $arrayElemAt: ["$events", 0] },
                    isOnward: { $gt: ["$count", 1] }
                }
            },
            {
                $addFields: {
                    "event.IS_ONWARD": "$isOnward"
                }
            },
            {
                $replaceRoot: {
                    newRoot: "$event"
                }
            },
            {
                $sort: {
                    [sortKey === "ID" ? "_id" : sortKey]: sortOrder
                }
            },
            { $skip: skip },
            { $limit: size },
            {
                $project: {
                    _id: 1,
					EVENT_ID:1,
                    VENUE_ID: 1,
                    SHOW_DATE: 1,
                    SHOW_TIME: 1,
                    BOOKING_STATUS: 1,
                    EVENT_NAME: 1,
                    EVENT_IMAGE: 1,
                    EVENT_LANGUAGE: 1,
                    EVENT_GENRE: 1,
                    CATEGORY_NAME: 1,
                    CATEGORY_ID: 1,
                    TAGS_NAMES: 1,
                    IS_ONWARD: 1,
					EVENT_SLUG:1
                }
            }
        ];

        const data = await eventScheduleDetails.aggregate(pipeline);
        const totalCount = await eventScheduleDetails.countDocuments(filter);

        res.status(200).json({
            code: 200,
            message: "success",
            count: totalCount,
            data,
        });
    } catch (error) {
        console.error("Error in getVenueWiseUpcommingEvents:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.getVenue = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize,
            sortKey = "ID",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            filter: rawFilter = {}
        } = req.body;
 
        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
 
        // Step 1: Clean and prepare filter
        let baseFilter = { ...rawFilter };
 
        if (Array.isArray(baseFilter.$and)) {
            baseFilter.$and = baseFilter.$and.filter(cond => {
                if (cond.CITY_ID === 0 || cond.CITY_ID === "0") return false;
                return true;
            });
 
            if (baseFilter.$and.length === 0) {
                delete baseFilter.$and;
            }
        }
 
        if (baseFilter.CITY_ID === 0 || baseFilter.CITY_ID === "0") {
            delete baseFilter.CITY_ID;
        }
 
        // Step 2: Build search filter
        let finalFilter = { ...baseFilter };
 
        if (searchValue && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
 
            if (Object.keys(baseFilter).length > 0) {
                finalFilter = { $and: [baseFilter, searchFilter] };
            } else {
                finalFilter = searchFilter;
            }
        }
 
        // Step 3: Get venue IDs having schedule with BOOKING_STATUS = 'S'
        const activeVenueIds = await eventScheduleDetails
            .find({ BOOKING_STATUS: 'S' })
            .distinct('VENUE_ID');
 
        // Step 4: Add condition to only get venues with active schedule
        finalFilter._id = {
            ...(finalFilter._id || {}),
            $in: activeVenueIds.map(id => new mongoose.Types.ObjectId(id))
        };
 
        // Step 5: Query venue data
        const totalCount = await venue.countDocuments(finalFilter);
 
        const data = await venue.find(finalFilter)
            .sort({ [sortKey]: sortOrder })
            .skip(skip)
            .limit(parseInt(pageSize))
            .select("_id VENUE_NAME ADDRESS_DETAILS RATING BANNER_IMAGE AMENITY_NAMES AMENITY_ID LONGITUDE LATITUDE DESCRIPTION VENUE_SLUG DISPLAY_NAME")
            .lean(); // plain objects for filtering
 
        // Step 6: Make DISPLAY_NAME distinct
        const distinctDataMap = new Map();
        data.forEach(item => {
            if (!distinctDataMap.has(item.DISPLAY_NAME)) {
                distinctDataMap.set(item.DISPLAY_NAME, item);
            }
        });
        const distinctData = Array.from(distinctDataMap.values());
 
        return res.status(200).json({
            code: 200,
            message: "success",
            count: distinctData.length,
            data: distinctData,
        });
 
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.copyVenue = async (req, res) => {
    try {
        const { VENUE_ID , HOSTING_TYPE } = req.body;
        const authData = req.body.authData;
        
        if (!VENUE_ID) {
            return res.status(400).json({
                code: 400,
                message: "Venue ID is required."
            });
        }

        // Find the original venue
        const originalVenue = await venue.findById(VENUE_ID);
        if (!originalVenue) {
            return res.status(404).json({
                code: 404,
                message: "Venue not found."
            });
        }

        // Convert to object and remove _id
        const venueObj = originalVenue.toObject();
        delete venueObj._id;

        // Find the last sequence number to assign a new one
        const lastVenueWithSeq = await venue.findOne({}).sort({ SEQUENCE_NO: -1 }).lean();
        const lastSequenceNo = lastVenueWithSeq?.SEQUENCE_NO || 0;

        // Toggle HOSTING_TYPE
       // venueObj.HOSTING_TYPE = venueObj.HOSTING_TYPE === 'C' ? 'U' : 'C';
        venueObj.HOSTING_TYPE = HOSTING_TYPE;
        
        // Update other fields
        venueObj.SEQUENCE_NO = lastSequenceNo + 1;
        venueObj.CREATED_MODIFIED_DATETIME = new Date();
        if(venueObj.HOSTING_TYPE === 'C' ){
             venueObj.SCREEN_TYPE = 'T';
        }
        
        // Check if sequence number already exists (though unlikely with +1)
        const existingVenue = await venue.findOne({ SEQUENCE_NO: venueObj.SEQUENCE_NO });
        if (existingVenue) {
            return res.status(300).json({
                code: 300,
                message: "Sequence number already exists.",
            });
        }

        // Create and save the new venue
        const newVenue = new venue(venueObj);
        const savedVenue = await newVenue.save();

        if (!savedVenue) {
            return res.status(400).json({
                code: 400,
                message: "Failed to save venue.",
            });
        }

        const newVenueId = savedVenue._id.toString();
        const searchData = JSON.stringify(venueObj);
        const IS_VISIBLE = 0;

        // Add to global data
        addTOGlobalData(newVenueId, "Venues", searchData, venueObj.VENUE_NAME, venueObj.CITY_NAME, IS_VISIBLE);

        // Create log entry
        const logData = {
            VENUE_ID: newVenueId,
            USER_ID: authData.USER_ID,
            USER_NAME: authData.USER_DATA[0].NAME,
            LOG_TEXT: `User ${authData.USER_DATA[0].NAME} has copied venue ${originalVenue.VENUE_NAME} to ${venueObj.VENUE_NAME} (HOSTING_TYPE changed from ${originalVenue.HOSTING_TYPE} to ${venueObj.HOSTING_TYPE})`,
            LOG_DATETIME: new Date()
        };

        await new venueLog(logData).save();

        res.status(200).json({
            code: 200,
            message: "Venue copied successfully with HOSTING_TYPE changed.",
            NEW_VENUE_ID: newVenueId,
            ORIGINAL_HOSTING_TYPE: originalVenue.HOSTING_TYPE,
            NEW_HOSTING_TYPE: venueObj.HOSTING_TYPE
        });

    } catch (error) {
        console.error("Error copying venue:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: error.message,
        });
    }
};