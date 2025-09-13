const manageUnchartedVenue = require("../../models/manageUnchartedVenue");
const venuedata = require("../../models/venueSeatjson");
const venueLog = require("../../models/venueLogs");
const venuemasters = require("../../models/venue");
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
        const totalCount = await manageUnchartedVenue.countDocuments(filter);
        console.log("totalCount", totalCount);
        const data = await manageUnchartedVenue.find(filter)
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
        const newVenue = new manageUnchartedVenue(data);

        const savedvenue = await newVenue.save();
        if (!savedvenue) {
            res.status(400).json({
                code: 400,
                message: "Failed to save manageUnchartedVenue.",
            });
        } else {
            res.status(200).json({
                code: 200,
                message: "manageUnchartedVenue information saved successfully."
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

            const updatedVenue = await manageUnchartedVenue.findByIdAndUpdate(ID, data, { new: true });

            if (!updatedVenue) {
                return res.status(404).json({
                    code: 404,
                    message: "manageUnchartedVenue not found.",
                });
            }
            else {
                res.status(200).json({
                    code: 200,
                    message: "manageUnchartedVenue information updated successfully.",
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

exports.manageSeats = async (req, res) => {
    try {

        const { VENUE_ID, SEAT_DATA, IS_DRAFT } = req.body;
        const systemDate = mm.getSystemDate();
        if (VENUE_ID && SEAT_DATA) {
            const data = await manageUnchartedVenue.find({ VENUE_ID });
            const old_change = data.length > 0 ? JSON.stringify(data) : null;
            const new_change = JSON.stringify(SEAT_DATA);
            const deleteold = await manageUnchartedVenue.deleteMany({ VENUE_ID })
                .then(async (resuldel) => {
                    const newVenue = await manageUnchartedVenue.insertMany(SEAT_DATA)
                        .then(async (result) => {
                            const new_change = JSON.stringify(SEAT_DATA);
                            const seatdata = {
                                VENUE_ID,
                                LAYOUT_JSON:new_change,
                                CREATED_MODIFIED_DATETIME: systemDate,
								IS_DRAFT:IS_DRAFT
                            };
                            // const seatDatajson = new venuedata(seatdata).save();

                            await venuedata.findOneAndUpdate(
                                { VENUE_ID },
                                seatdata,
                                { upsert: true, new: true }
                            );
                            const venueDoc = await venuemasters.findById(VENUE_ID).select("VENUE_NAME");
                            const venueName = venueDoc ? venueDoc.VENUE_NAME : "Unknown Venue";
                            const logData = {
                                VENUE_ID: VENUE_ID,
                                USER_ID: req.body.authData.USER_ID,
                                USER_NAME: req.body.authData.USER_DATA[0].NAME,
                                LOG_TEXT: `User ${req.body.authData.USER_DATA[0].NAME} has updated seat layout for venue ${venueName}`,
                                LOG_DATETIME: systemDate,
                                OLD_CHANGE: old_change,
                                NEW_CHANGE: new_change
                            }
                            const saveLog = new venueLog(logData).save();
                            res.status(200).json({
                                code: 200,
                                message: "seat information saved successfully."
                            });
                        })
                        .catch((error) => {
                            console.error(error);
                            res.status(400).json({
                                code: 400,
                                message: "failed to add seat information.",
                            });
                        })
                })
                .catch((error) => {
                    console.error(error);
                    res.status(400).json({
                        code: 400,
                        message: "failed to add seat information.",
                    });
                });
        } else {
            res.status(400).json({
                code: 400,
                message: "parameter missing"
            })
        }


    } catch (error) {
        console.error(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong.",
        });
    }
};