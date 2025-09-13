const venueDetails = require("../../models/venueLayoutDetils");
const venue = require("../../models/venue");
const venueLogs = require("../../models/venueLogs");
const mm = require('../../utilities/globalModule');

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

        const totalCount = await venueDetails.countDocuments(filter);
        const data = await venueDetails.find(filter)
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
        const systemDate = mm.getSystemDate();
        data.CREATED_MODIFIED_DATETIME = systemDate
        const newvenueDetails = new venueDetails(data);

        const savedvenueDetails = await newvenueDetails.save();

        const venueDoc = await venue.findById(data.VENUE_MASTER_ID).select("VENUE_NAME");
        const venueName = venueDoc ? venueDoc.VENUE_NAME : "Unknown Venue";
        const logData = {
            VENUE_ID: data.VENUE_MASTER_ID,
            USER_ID: req.body.authData.USER_ID,
            USER_NAME: req.body.authData.USER_DATA[0].NAME,
            LOG_TEXT: `User ${req.body.authData.USER_DATA[0].NAME} has successfully created seat layout details for venue ${venueName}`,
            LOG_DATETIME: systemDate,
            OLD_CHANGE: null,
            NEW_CHANGE: JSON.stringify(data),
        };
        // await mm.insertLog(logData);
        const saveLog = await new venueLogs(logData).save();
        res.status(200).json({
            code: 200,
            message: "venueDetails information saved successfully."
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
        const systemDate = mm.getSystemDate();
        data.CREATED_MODIFIED_DATETIME = systemDate
        if (!ID) {
            return res.status(400).json({
                code: 400,
                message: "ID is required for updating.",
            });
        }
        const oldData = await venueDetails.findById(ID);

        const updatedvenueDetails = await venueDetails.findByIdAndUpdate(ID, data, { new: true });

        if (!updatedvenueDetails) {
            return res.status(400).json({
                code: 400,
                message: "venueDetails not found.",
            });
        }
        console.log(data);
        delete data.authData;
        delete data.CLIENT_ID;

        const venueDoc = await venue.findById(data.VENUE_MASTER_ID).select("VENUE_NAME");
        const venueName = venueDoc ? venueDoc.VENUE_NAME : "Unknown Venue";
        const logData = {
            VENUE_ID: data.VENUE_MASTER_ID,
            USER_ID: req.body.authData.USER_ID,
            USER_NAME: req.body.authData.USER_DATA[0].NAME,
            LOG_TEXT: `User ${req.body.authData.USER_DATA[0].NAME} has successfully updated seat layout details for venue ${venueName}`,
            LOG_DATETIME: systemDate,
            OLD_CHANGE: JSON.stringify(oldData),
            NEW_CHANGE: JSON.stringify(data),
        };

        const saveLog = await new venueLogs(logData).save();

        res.status(200).json({
            code: 200,
            message: "venueDetails information updated successfully.",
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};






