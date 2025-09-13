const venueSeatLayoutJson = require("../../models/venueSeatLayoutJson");
const venueLog = require("../../models/venueLogs");
const VenueMasters = require("../../models/venue");
const mm = require("../../utilities/globalModule");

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

        const totalCount = await venueSeatLayoutJson.countDocuments(filter);
        const data = await venueSeatLayoutJson.find(filter)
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
        console.log("data", data);

        const systemDate = mm.getSystemDate();
        const filter = { SECTION_ID: data.SECTION_ID };
        const update = { $set: data };
        const options = { upsert: true };

        // Step 1: Check if record exists
        const oldDataDoc = await venueSeatLayoutJson.findOne(filter);
        const old_change = oldDataDoc ? JSON.stringify(oldDataDoc.toObject()) : null;
        const new_change = JSON.stringify(data);

        // Step 2: Upsert (Insert or Update)
        await venueSeatLayoutJson.updateOne(filter, update, options);



        let venueName = "";
        if (data.VENUE_ID) {
            const venueMasterDoc = await VenueMasters.findById(data.VENUE_ID);
            if (venueMasterDoc && venueMasterDoc.VENUE_NAME) {
                venueName = venueMasterDoc.VENUE_NAME;
            }
        }

        // Step 3: Set log message based on condition
        const actionType = oldDataDoc ? "updated" : "created";
        const logText = `User ${req.body.authData.USER_DATA[0].NAME} has successfully ${actionType} the section layout for SECTION_ID ${data.SECTION_ID} (${data.SECTION_NAME}) at venue ${venueName}.`;

        // Step 4: Save log
        const logData = {
            VENUE_ID: data.VENUE_ID,
            USER_ID: req.body.authData.USER_ID,
            USER_NAME: req.body.authData.USER_DATA[0].NAME,
            LOG_TEXT: logText,
            LOG_DATETIME: systemDate,
            OLD_CHANGE: old_change,
            NEW_CHANGE: new_change
        };

        await new venueLog(logData).save();

        res.status(200).json({
            code: 200,
            message: `venueSeatLayoutJson information ${actionType} successfully.`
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

        const updatedvenueDetails = await venueSeatLayoutJson.findByIdAndUpdate(ID, data, { new: true });

        if (!updatedvenueDetails) {
            return res.status(404).json({
                code: 404,
                message: "venueSeatLayoutJson not found.",
            });
        }

        res.status(200).json({
            code: 200,
            message: "venueSeatLayoutJson information updated successfully.",
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};




