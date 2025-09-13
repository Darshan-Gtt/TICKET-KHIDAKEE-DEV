const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const VenueMaster = require("../../models/venue")
const mongoose = require('mongoose');
const applicationkey = process.env.APPLICATION_KEY;

var venueRatingReviewDetails = "venue_rating_review_details";
var viewvenueRatingReviewDetails = "view_" + venueRatingReviewDetails;

function reqData(req) {
    var systemDate = mm.getSystemDate();
    var data = {
        VENUE_ID: req.body.VENUE_ID,
        MEMBER_ID: req.body.MEMBER_ID,
        REVIEW_TEXT: req.body.REVIEW_TEXT,
        RATING: req.body.RATING,
        CREATED_AT: systemDate,
        CLIENT_ID: req.body.CLIENT_ID,
        VENUE_NAME: req.body.VENUE_NAME,
        ADDRESS: req.body.ADDRESS,
        CITY_NAME: req.body.CITY_NAME,
        FACILITIES: req.body.FACILITIES,
        STATUS: req.body.STATUS ? '1' : '0',

    }
    return data;
}

exports.validate = function () {
    return [
        body('VENUE_ID').optional(),
        body('MEMBER_ID').isInt(),
        body('REVIEW_TEXT').optional(),
        body('RATING').optional(),
        body('CREATED_AT').optional(),
        body('ID').optional(),
    ]
}

exports.get = (req, res) => {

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
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewvenueRatingReviewDetails + ' where 1 AND STATUS = 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get venueRatingReviewDetails count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewvenueRatingReviewDetails + ' where 1 AND STATUS = 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get venueRatingReviewDetails information."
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
        }
        else {
            res.send({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}

exports.create11 = (req, res) => {
    const data = reqData(req);
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];
    data.STATUS = 1
    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        mm.executeQueryData('INSERT INTO ' + venueRatingReviewDetails + ' SET ?', data, supportKey, (error, results) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to save venueRatingReviewDetails information..."
                });
            }
            const avgRatingQuery = `SELECT AVG(RATING) AS avgRating FROM ${venueRatingReviewDetails} WHERE VENUE_ID = ?`;
            mm.executeQueryData(avgRatingQuery, [data.VENUE_ID], supportKey, async (err, result2) => {
                if (err) {
                    console.log("Error fetching average rating:", err);
                } else {
                    const rawAvg = result2[0].avgRating || 0;

                    var avgRating = (rawAvg % 1 >= 0.5)
                        ? Math.ceil(rawAvg)
                        : Math.floor(rawAvg);
                    console.log(`Average rating for VENUE_ID ${data.VENUE_ID}: ${avgRating}`);
                    try {
                        await VenueMaster.updateOne(
                            { _id: data.VENUE_ID },
                            { $set: { RATING: avgRating } }
                        );
                        console.log(`Updated Mongo RATING to ${avgRating}`);
                    } catch (mongoErr) {
                        console.error("Mongo update error:", mongoErr);
                    }

                }
                addMemberLogs(data.MEMBER_ID, "venue rating and review", "Added venue rating and review for venue: " + data.VENUE_NAME, "Success", null, data.VENUE_ID);
                return res.send({
                    code: 200,
                    message: "venueRatingReviewDetails saved and RATING updated in MongoDB.",
                    avgRating: avgRating
                });
            });
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.update = (req, res) => {
    const errors = validationResult(req);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        data[key] ? setData += `${key}= ? , ` : true;
        data[key] ? recordData.push(data[key]) : true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    } else {
        try {
            mm.executeQueryData(`UPDATE ` + venueRatingReviewDetails + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    return res.send({
                        code: 400,
                        message: "Failed to update venueRatingReviewDetails information."
                    });
                } else {
                    const avgRatingQuery = `SELECT AVG(RATING) AS avgRating FROM ${venueRatingReviewDetails} WHERE VENUE_ID = ?`;
                    mm.executeQueryData(avgRatingQuery, [data.VENUE_ID], supportKey, async (err, result2) => {
                        if (err) {
                            console.error("Error fetching average rating:", err);
                        } else {
                            const rawAvg = result2[0].avgRating || 0;
                            const avgRating = (rawAvg % 1 >= 0.5)
                                ? Math.ceil(rawAvg)
                                : Math.floor(rawAvg);

                            try {
                                await VenueMaster.updateOne(
                                    { _id: data.VENUE_ID },
                                    { $set: { RATING: avgRating } }
                                );
                                console.log(`Updated Mongo RATING to ${avgRating}`);
                            } catch (mongoErr) {
                                console.error("Mongo update error:", mongoErr);
                            }
                        }
                        addMemberLogs(data.MEMBER_ID, "venue rating and review", "Updated venue rating and review for venue: " + data.VENUE_NAME, "Success", null, data.VENUE_ID);
                        return res.send({
                            code: 200,
                            message: "venueRatingReviewDetails information updated successfully...",
                        });
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            return res.send({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
};

exports.getVenueRatingReviewData1607 = (req, res) => {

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
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewvenueRatingReviewDetails + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get venueRatingReviewDetails count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewvenueRatingReviewDetails + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get venueRatingReviewDetails information."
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
        }
        else {
            res.send({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}

function addMemberLogs(MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, VENUE_ID) {
    var systemDate = mm.getSystemDate();
    var data = {
        MEMBER_ID: MEMBER_ID,
        ACTION_TYPE: ACTION_TYPE,
        ACTION_DETAIL: ACTION_DETAIL,
        ACTION_STATUS: ACTION_STATUS,
        CREATED_AT: systemDate,
        FAILURE_REASON: FAILURE_REASON,
        CLIENT_ID: 1,
        VENUE_ID: VENUE_ID
    };
    mm.executeQueryData('INSERT INTO member_action_logs SET ?', data, '123456789', (error, results) => {
        if (error) {
            console.log("Error adding member logs:", error);
        } else {
            console.log("Member logs added successfully.");
        }
    });
}

exports.create = (req, res) => {
    const data = reqData(req);
    const errors = validationResult(req);
    const supportKey = req.headers['supportkey'];
    data.STATUS = 1
    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    try {
        data.STATUS = '0';
        mm.executeQueryData('INSERT INTO ' + venueRatingReviewDetails + ' SET ?', data, supportKey, (error, results) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({
                    code: 400,
                    message: "Failed to save venueRatingReviewDetails information..."
                });
            }
            const avgRatingQuery = `SELECT AVG(RATING) AS avgRating FROM ${venueRatingReviewDetails} WHERE VENUE_ID = ?`;
            mm.executeQueryData(avgRatingQuery, [data.VENUE_ID], supportKey, async (err, result2) => {
                if (err) {
                    console.log("Error fetching average rating:", err);
                } else {
                    const rawAvg = result2[0].avgRating || 0;

                    var avgRating = (rawAvg % 1 >= 0.5)
                        ? Math.ceil(rawAvg)
                        : Math.floor(rawAvg);
                    console.log(`Average rating for VENUE_ID ${data.VENUE_ID}: ${avgRating}`);
                    try {
                        await VenueMaster.updateOne(
                            { _id: data.VENUE_ID },
                            { $set: { RATING: avgRating } }
                        );
                        console.log(`Updated Mongo RATING to ${avgRating}`);
                    } catch (mongoErr) {
                        console.error("Mongo update error:", mongoErr);
                    }

                }
                addMemberLogs(data.MEMBER_ID, "venue rating and review", "Added venue rating and review for venue: " + data.VENUE_NAME, "Success", null, data.VENUE_ID);
                return res.send({
                    code: 200,
                    message: "venueRatingReviewDetails saved and RATING updated in MongoDB.",
                    avgRating: avgRating
                });
            });
        });
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
};

exports.getVenueRatingReviewData = (req, res) => {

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
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewvenueRatingReviewDetails + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get venueRatingReviewDetails count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewvenueRatingReviewDetails + ' where 1 ' + criteria, supportKey, async (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get venueRatingReviewDetails information."
                            });
                        } else {
                            // Add venue name for each rating
                            for (let i = 0; i < results.length; i++) {
                                const VENUE_ID = results[i].VENUE_ID;
                                if (VENUE_ID) {
                                    const venueData = await VenueMaster.findOne({ _id: new mongoose.Types.ObjectId(VENUE_ID) }, { ADDRESS_DETAILS: 1 });
                                    console.log("venueData",venueData)
                                    results[i].ADDRESS = venueData ? venueData.ADDRESS_DETAILS : null;
                                } else {
                                    results[i].ADDRESS = null;
                                }
                            }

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
        }
        else {
            res.send({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}