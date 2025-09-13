const eventMetaInfoService = require("../../models/eventMetaInfo");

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

        const totalCount = await eventMetaInfoService.countDocuments(filter);
        const data = await eventMetaInfoService.find(filter)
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
        const neweventMetaInfoService = new eventMetaInfoService(data);

        const savedeventMetaInfoService = await neweventMetaInfoService.save();
        if (!savedeventMetaInfoService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventMetaInfoService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventMetaInfoService information saved successfully."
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

            const updatedeventMetaInfoService = await eventMetaInfoService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventMetaInfoService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventMetaInfoService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventMetaInfoService information updated successfully.",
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
