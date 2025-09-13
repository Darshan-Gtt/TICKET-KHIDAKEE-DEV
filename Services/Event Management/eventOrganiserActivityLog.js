const eventOrganiserActivityLog = require("../../models/eventOrganiserActivityLog");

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
        if (filter.START_DATE && filter.END_DATE) {
            filter.CREATED_DATE = {
                $gte: `${filter.START_DATE} 00:00:00`,
                $lte: `${filter.END_DATE} 23:59:59`
            };
            delete filter.START_DATE;
            delete filter.END_DATE;
        }

        if (searchValue) {
            const searchFilter = {
                $or: req.body.searchFields.map(field => ({
                    [field]: { $regex: searchValue, $options: "i" }
                }))
            };
            filter = { $and: [filter, searchFilter] };
        }

        const totalCount = await eventOrganiserActivityLog.countDocuments(filter);
        const data = await eventOrganiserActivityLog.find(filter)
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
        const neweventOrganiserActivityLog = new eventOrganiserActivityLog(data);

        const savedeventOrganiserActivityLog = await neweventOrganiserActivityLog.save();
        if (!savedeventOrganiserActivityLog) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventOrganiserActivityLog.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventOrganiserActivityLog information saved successfully."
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

            const updatedeventOrganiserActivityLog = await eventOrganiserActivityLog.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventOrganiserActivityLog) {
                return res.status(404).json({
                    code: 404,
                    message: "eventOrganiserActivityLog not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventOrganiserActivityLog information updated successfully.",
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

exports.deleteventOrganiserActivityLog = async (req, res) => {
    try {
        const { _id } = req.body; // Destructure _id directly from body

        if (!_id) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for deletion.",
            });
        }

        const deletedService = await eventOrganiserActivityLog.findByIdAndDelete(_id); // Pass just the ID string

        if (!deletedService) {
            return res.status(404).json({
                code: 404,
                message: "eventOrganiserActivityLog not found.",
            });
        }

        return res.status(200).json({
            code: 200,
            message: "eventOrganiserActivityLog deleted successfully.",
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};
