const eventCastService = require("../../models/eventCastMapping");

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

        const totalCount = await eventCastService.countDocuments(filter);
        const data = await eventCastService.find(filter)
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
        const neweventCastService = new eventCastService(data);

        const savedeventCastService = await neweventCastService.save();
        if (!savedeventCastService) {
            res.status(400).json({
                code: 400,
                message: "Failed to save eventCastService.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "eventCastService information saved successfully."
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

            const updatedeventCastService = await eventCastService.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedeventCastService) {
                return res.status(404).json({
                    code: 404,
                    message: "eventCastService not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "eventCastService information updated successfully.",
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

exports.deleteventCastService = async (req, res) => {
    try {
        const { _id } = req.body; // Destructure _id directly from body

        if (!_id) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for deletion.",
            });
        }

        const deletedService = await eventCastService.findByIdAndDelete(_id); // Pass just the ID string

        if (!deletedService) {
            return res.status(404).json({
                code: 404,
                message: "eventCastService not found.",
            });
        }

        return res.status(200).json({
            code: 200,
            message: "eventCastService deleted successfully.",
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};
