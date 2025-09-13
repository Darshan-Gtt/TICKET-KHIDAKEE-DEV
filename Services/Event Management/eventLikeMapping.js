const eventLikeMappingModel = require("../../models/eventLikeMapping");
const eventModel = require("../../models/event");
const mongoose = require('mongoose');

exports.get = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "_id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? -1 : 1;
        const skip = (pageIndex - 1) * pageSize;
        let filter = req.body.filter || {};

        if (searchValue && Array.isArray(searchFields) && searchFields.length > 0) {
            const searchFilter = {
                $or: searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventLikeMappingModel.countDocuments(filter);
        const data = await eventLikeMappingModel.find(filter)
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
        const newEventLike = new eventLikeMappingModel(data);
        const savedEventLike = await newEventLike.save();

        if (!savedEventLike) {
            res.status(400).json({
                code: 400,
                message: "Failed to save event like mapping.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "Event like mapping information saved successfully."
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
        }

        const updatedEventLike = await eventLikeMappingModel.findByIdAndUpdate(ID, data, { new: true });

        if (!updatedEventLike) {
            return res.status(404).json({
                code: 404,
                message: "Event like mapping not found.",
            });
        }

        res.status(200).json({
            code: 200,
            message: "Event like mapping information updated successfully.",
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};

exports.likeEvent = async (req, res) => {
    const { MEMBER_ID, EVENT_ID, STATUS } = req.body;
    const supportKey = req.headers['supportkey'];

    try {
        if (!MEMBER_ID || !EVENT_ID) {
            return res.status(400).json({
                code: 400,
                message: "MEMBER_ID and EVENT_ID are required.",
            });
        }

        let likeDoc = await eventLikeMappingModel.findOne({ EVENT_ID, MEMBER_ID });

        if (!likeDoc) {
            await eventLikeMappingModel.create({ MEMBER_ID, EVENT_ID, STATUS });
        } else {
            likeDoc.STATUS = STATUS;
            await likeDoc.save();
        }

        const likeCount = await eventLikeMappingModel.countDocuments({
            EVENT_ID,
            STATUS: 1
        });

        await eventModel.findOneAndUpdate({_id: new mongoose.Types.ObjectId(EVENT_ID)}, { LIKE_COUNT: likeCount }, { new: true });

        res.status(200).json({
            code: 200,
            message: "Successfully saved like information.",
            LIKE_COUNT: likeCount
        });

    } catch (error) {
        console.error(error);
        if (typeof logger !== 'undefined') {
            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        }
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};