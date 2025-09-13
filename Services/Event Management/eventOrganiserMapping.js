const eventOrganiserMapping = require("../../models/eventOrganiserMapping");
const event = require("../../models/event");
const mongoose = require("mongoose");
const mm = require("../../utilities/globalModule");
const logger = require("../../utilities/logger");
const applicationkey = process.env.APPLICATION_KEY;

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

        if (searchValue) {
            searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] }
        }

        const totalCount = await eventOrganiserMapping.countDocuments(filter);
        const data = await eventOrganiserMapping.find(filter)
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

exports.create = async (req, res) => {
    try {

        const data = req.body;
        const neweventOrganiserMapping = new eventOrganiserMapping(data);

        const savedeventOrganiserMapping = await neweventOrganiserMapping.save();
        if (!savedeventOrganiserMapping) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventOrganiserMapping.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventOrganiserMapping information saved successfully."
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

            const updatedeventOrganiserMapping = await eventOrganiserMapping.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventOrganiserMapping) {
                return res.status(404).json({
                    code: 404,
                    message: "eventOrganiserMapping not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventOrganiserMapping information updated successfully.",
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

exports.deleteventOrganiserMapping = async (req, res) => {
    try {
        const { _id } = req.body; // Destructure _id directly from body

        if (!_id) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for deletion.",
            });
        }

        const deletedService = await eventOrganiserMapping.findByIdAndDelete(_id); // Pass just the ID string

        if (!deletedService) {
            return res.status(404).json({
                code: 404,
                message: "eventOrganiserMapping not found.",
            });
        }

        return res.status(200).json({
            code: 200,
            message: "eventOrganiserMapping deleted successfully.",
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.mapOrganiser_orginal = async (req, res) => {
    try {
        const data = req.body.data;

        if (!Array.isArray(data) || data.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Request body must be a non-empty array.",
            });
        }

        const insertedMappings = await eventOrganiserMapping.insertMany(data);

        for (const mapping of data) {
            await event.findOneAndUpdate(
                { _id: new mongoose.Types.ObjectId(mapping.EVENT_ID) },
                {
                    IS_HAVE_ORGANISER: true
                },
                { new: true }
            );
        }

        res.status(200).json({
            code: 200,
            message: "eventOrganiserMapping added and Event Master updated successfully.",
            data: insertedMappings
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.unmapOrganiser_orginal = async (req, res) => {
    try {
        const data = req.body.data;

        if (!Array.isArray(data) || data.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Request body must be a non-empty array.",
            });
        }

        const eventIds = new Set();

        for (const mapping of data) {
            await eventOrganiserMapping.findByIdAndUpdate(
                mapping._id, 
                { STATUS: mapping.STATUS },
                { new: true }
            );
            eventIds.add(mapping.EVENT_ID);
        }

        for (const eventId of eventIds) {
            const hasActiveOrganiser = await eventOrganiserMapping.exists({
                EVENT_ID: new mongoose.Types.ObjectId(eventId),
                STATUS: true
            });

            await event.findOneAndUpdate(
                { _id: new mongoose.Types.ObjectId(eventId) },
                { IS_HAVE_ORGANISER: !!hasActiveOrganiser }
            );
        }

        res.status(200).json({
            code: 200,
            message: "eventOrganiserMapping updated and Event Master updated successfully."
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.mapOrganiser = async (req, res) => {
    try {
        const data = req.body.data;

        if (!Array.isArray(data) || data.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Request body must be a non-empty array.",
            });
        }

        // Prepare bulk operations
        const bulkOps = data.map(mapping => ({
            updateOne: {
                filter: { _id: mapping._id ? new mongoose.Types.ObjectId(mapping._id) : new mongoose.Types.ObjectId() },
                update: { $set: mapping },
                upsert: true
            }
        }));

        const bulkResult = await eventOrganiserMapping.bulkWrite(bulkOps);

        // Update Events in parallel (only those with EVENT_ID in payload)
        const eventIds = data.map(d => d.EVENT_ID).filter(Boolean);
        await event.updateMany(
            { _id: { $in: eventIds.map(id => new mongoose.Types.ObjectId(id)) } },
            { $set: { IS_HAVE_ORGANISER: true } }
        );

        res.status(200).json({
            code: 200,
            message: "eventOrganiserMapping upserted and Event Master updated successfully.",
            result: bulkResult
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.unmapOrganiser = async (req, res) => {
    try {
        const data = req.body.data;

        if (!Array.isArray(data) || data.length === 0) {
            return res.status(400).json({
                code: 400,
                message: "Request body must be a non-empty array.",
            });
        }

        const eventIds = new Set();
        
        // Use bulkWrite for better performance
        const bulkUpdateOps = data.map(mapping => ({
            updateOne: {
                filter: { _id: mapping._id },
                update: { $set: { STATUS: mapping.STATUS } }
            }
        }));

        const bulkWriteResult = await eventOrganiserMapping.bulkWrite(bulkUpdateOps);
        
        // Collect event IDs
        data.forEach(mapping => eventIds.add(mapping.EVENT_ID));

        // Update events in bulk
        const eventUpdateOps = [];
        for (const eventId of eventIds) {
            const hasActiveOrganiser = await eventOrganiserMapping.exists({
                EVENT_ID: new mongoose.Types.ObjectId(eventId),
                STATUS: true
            });

            eventUpdateOps.push({
                updateOne: {
                    filter: { _id: new mongoose.Types.ObjectId(eventId) },
                    update: { $set: { IS_HAVE_ORGANISER: !!hasActiveOrganiser } }
                }
            });
        }

        if (eventUpdateOps.length > 0) {
            await event.bulkWrite(eventUpdateOps);
        }

        res.status(200).json({
            code: 200,
            message: "eventOrganiserMapping updated and Event Master updated successfully.",
            updatedCount: bulkWriteResult.modifiedCount
        });

    } catch (error) {
        console.error("Error in unmapOrganiser:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

exports.getUnmappedOrganiser = async (req, res) => {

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
    const EVENT_ID = req.body.EVENT_ID;
    if (!EVENT_ID) {
        return res.status(400).json({
            code: 400,
            message: "Event Id is required.",
        });
    }
    try {
        const orginserIds = await eventOrganiserMapping.find({ EVENT_ID: new mongoose.Types.ObjectId(EVENT_ID) }).select('ORGANISER_ID');
        const idList = orginserIds.map(o => `'${o.ORGANISER_ID}'`).join(',');
        const ids = orginserIds.length > 0 ? `AND ID  not in (${idList})` : "";
        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from user_master where 1 AND IS_ACTIVE =1  AND ROLE_ID IN (11,14) ' + ids + countCriteria, [], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select ID,NAME,IS_ACTIVE from user_master where 1 AND IS_ACTIVE =1  AND ROLE_ID IN (11,14) ' + ids + criteria, [], supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get subscriptionScopeMapping information."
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
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            // code: 500,
            message: "Something went wrong."
        });
    }

}

exports.getMappedOrganiser = async (req, res) => {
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
    const EVENT_ID = req.body.EVENT_ID;
    if (!EVENT_ID) {
        return res.status(400).json({
            code: 400,
            message: "Event Id is required.",
        });
    }

    try {
        const orginserIds = await eventOrganiserMapping
            .find({ EVENT_ID: new mongoose.Types.ObjectId(EVENT_ID) })
            .select('_id ORGANISER_ID STATUS');

        if (orginserIds.length == 0) {
            return res.status(200).json({
                "code": 200,
                "message": "success",
                "count": 0,
                "data": []
            });
        }
        const idList = orginserIds.map(o => `'${o.ORGANISER_ID}'`).join(',');
        const ids = orginserIds.length > 0 ? `AND ID in (${idList})` : "";
        const statusMap = {};
        const _id = {}
        orginserIds.forEach(o => {
            statusMap[o.ORGANISER_ID.toString()] = o.STATUS;
            _id[o.ORGANISER_ID.toString()] = o._id.toString();
        });

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from user_master where 1 AND IS_ACTIVE =1  AND ROLE_ID IN (11,14) ' + ids + countCriteria, [], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    return res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                } else {
                    mm.executeQueryData('select ID ,NAME, IS_ACTIVE from user_master where 1 AND IS_ACTIVE =1  AND ROLE_ID IN (11,14) ' + ids + criteria, [], supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            return res.status(400).json({
                                "code": 400,
                                "message": "Failed to get subscriptionScopeMapping information."
                            });
                        }
                        else {

                            const finalData = results.map(r => ({
                                ...r,
                                STATUS: statusMap[r.ID] || null,
                                _id: _id[r.ID]
                            }));

                            res.status(200).json({
                                "code": 200,
                                "message": "success",
                                "count": results1[0].cnt,
                                "data": finalData
                            });
                        }
                    });
                }
            });
        }
        else {
            res.status(400).json({
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
}


