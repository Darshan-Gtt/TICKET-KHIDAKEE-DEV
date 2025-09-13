const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require('async');
const venue = require('../../models/venue');
const event = require('../../models/event');
const mongoose = require('mongoose');
const eventScheduleDetails = require('../../models/eventScheduleDetails');

const applicationkey = process.env.APPLICATION_KEY;

var couponScopeMapping = "coupon_scope_mapping";
var viewCouponScopeMapping = "view_" + couponScopeMapping;

function reqData(req) {

    var data = {
        COUPON_ID: req.body.COUPON_ID,
        ENTITY_TYPE: req.body.ENTITY_TYPE ? '1' : '0',
        ENTITY_ID: req.body.ENTITY_ID,
        CREATED_ON: req.body.CREATED_ON,
        CLIENT_ID: req.body.CLIENT_ID,
        STATUS: req.body.STATUS ? '1' : '0',
        ENTITY_NAME: req.body.ENTITY_NAME,
    }
    return data;
}

exports.validate = function () {
    return [
        body('COUPON_ID').isInt().optional(),
        body('ENTITY_TYPE').optional(),
        body('ENTITY_ID').isInt().optional(),
        body('CREATED_ON').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewCouponScopeMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponScopeMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewCouponScopeMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get couponScopeMapping information."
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
            res.send({
                code: 400,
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

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + couponScopeMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save couponScopeMapping information..."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "couponScopeMapping information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + couponScopeMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update couponScopeMapping information."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "couponScopeMapping information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}

exports.mapScope = (req, res) => {
    const COUPON_ID = req.body.COUPON_ID;
    var systemDate = mm.getSystemDate();
    var ENTITY_TYPE = req.body.ENTITY_TYPE;
    var data = req.body.data;
    var CLIENT_ID = req.body.CLIENT_ID;
    var supportKey = req.headers['supportkey'];
    if (!COUPON_ID || !data || !CLIENT_ID) {
        return res.status(400).json({
            code: 400,
            message: "parameter missing."
        });
    }
    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=? and ENTITY_ID=?`, [COUPON_ID, ENTITY_TYPE, roleDetailsItem.ENTITY_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update coupon_scope_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        mm.executeDML('INSERT INTO coupon_scope_mapping (COUPON_ID,ENTITY_TYPE,ENTITY_ID,STATUS,CLIENT_ID,CREATED_ON,ENTITY_NAME) VALUES (?,?,?,?,?,?,?)', [COUPON_ID, roleDetailsItem.ENTITY_TYPE, roleDetailsItem.ENTITY_ID, roleDetailsItem.STATUS, CLIENT_ID, systemDate, roleDetailsItem.ENTITY_NAME], supportKey, connection, (error, resultsInsert) => {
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
                    "message": "Failed to Insert coupon Scope information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "Coupon Scope information saved successfuly"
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

exports.unMapScope = (req, res) => {
    const COUPON_ID = req.body.COUPON_ID;
    const ENTITY_TYPE = req.body.ENTITY_TYPE;
    const data = req.body.data;
    const supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();

    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=? and ENTITY_ID=?`, [COUPON_ID, roleDetailsItem.ENTITY_TYPE, roleDetailsItem.ENTITY_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update coupon_scope_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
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
                    "message": "Failed to Insert Coupon Scope information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "Coupon Scope information saved successfuly"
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

exports.getUnmappedCities = (req, res) => {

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
    const COUPON_ID = req.body.COUPON_ID;
    const ENTITY_TYPE = "C"
    if (!COUPON_ID) {
        return res.status(400).json({
            code: 400,
            message: "COUPON_ID is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from city_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + countCriteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from city_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + criteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get couponScopeMapping information."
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

exports.getUnmappedCategories = (req, res) => {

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
    const COUPON_ID = req.body.COUPON_ID;
    const ENTITY_TYPE = "T"
    if (!COUPON_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from category_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + countCriteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from category_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + criteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get couponScopeMapping information."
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
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }

}

exports.getUnmappedVenues = async (req, res) => {

    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : '';
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : '';
    var start = 0;
    var end = 0;
    const CITY_ID = req.body.CITY_ID
    if (pageIndex !== '' && pageSize !== '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : '_id';
    let sortValue = req.body.sortValue && req.body.sortValue.toUpperCase() === 'ASC' ? 1 : -1;

    let filter = req.body.filter ? req.body.filter : '';
    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    const COUPON_ID = req.body.COUPON_ID;
    const ENTITY_TYPE = "V";
    if (!COUPON_ID) {
        return res.status(400).json({
            code: 400,
            message: "COUPON_ID is required."
        });
    }

    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('SELECT ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID=? AND ENTITY_TYPE=?', [COUPON_ID, ENTITY_TYPE], supportKey, async (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponScopeMapping count.",
                    });
                } else {
                    const excludedIds = results1.map(item => new mongoose.Types.ObjectId(item.ENTITY_ID));


                    let queryObj = {
                        _id: { $nin: excludedIds },
                        STATUS: true
                    };

                    if (CITY_ID) {
                        queryObj.CITY_ID = CITY_ID;
                    }

                    const countDoc = await venue.countDocuments(queryObj);
                    const data = await venue
                        .find(queryObj)
                        .sort({ [sortKey]: sortValue })
                        .skip(start)
                        .limit(end)
                        .select('VENUE_NAME CITY_NAME');

                    if (!data || data.length === 0) {
                        res.status(200).json({
                            "code": 200,
                            "message": "No data found.",
                            "count": 0,
                            "data": []
                        });
                        return;
                    }

                    res.status(200).json({
                        "code": 200,
                        "message": "success",
                        "count": countDoc,
                        "data": data
                    });
                }
            }
            );
        } else {
            res.status(400).json({
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
}

exports.getUnmappedMembership = (req, res) => {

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
    const COUPON_ID = req.body.COUPON_ID;
    const ENTITY_TYPE = "M"
    if (!COUPON_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from subscription_plans where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + countCriteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get couponScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from subscription_plans where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from coupon_scope_mapping where COUPON_ID=? and ENTITY_TYPE=?) ' + criteria, [COUPON_ID, ENTITY_TYPE], supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get couponScopeMapping information."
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
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }

}

exports.getUnmappedEvents = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "id", // MySQL column
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            COUPON_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";

        // Step 1: Get excluded ENTITY_IDs from coupon_scope_mapping
        mm.executeQueryData(
            "SELECT ENTITY_ID FROM coupon_scope_mapping WHERE COUPON_ID = ? AND ENTITY_TYPE = ?",
            [COUPON_ID, "E"],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching ENTITY_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Failed to fetch exclusions.",
                        error: err.message
                    });
                }

                const excludedIds = result.map(item => item.ENTITY_ID);
                const whereClauses = [];

                if (excludedIds.length > 0) {
                    whereClauses.push(`EVENT_DETAILS_ID NOT IN (${excludedIds.map(() => '?').join(',')})`);
                }

                const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
                const sqlParams = [...excludedIds];

                const query = `
                    SELECT * FROM event_ticket_booking
                    ${whereSQL}
                    ORDER BY ${sortKey} ${sortOrder}
                `;

                mm.executeQueryData(
                    query,
                    sqlParams,
                    "123456789",
                    async (err2, eventRows) => {
                        if (err2) {
                            console.error("MySQL query error:", err2);
                            return res.status(500).json({
                                code: 500,
                                message: "Error fetching MySQL records.",
                                error: err2.message
                            });
                        }

                        const idsToFetch = eventRows.map(r => new mongoose.Types.ObjectId(r.EVENT_DETAILS_ID));
                        if (idsToFetch.length === 0) {
                            return res.status(200).json({ code: 200, message: "Success", count: 0, data: [] });
                        }

                        // Fetch MongoDB data
                        const eventDetailsDocs = await eventScheduleDetails.find({ _id: { $in: idsToFetch } }).lean();
                        const eventIds = eventDetailsDocs.map(e => e.EVENT_ID);
                        const venueIds = eventDetailsDocs.map(e => e.VENUE_ID);

                        const [eventMastersDocs, venueMastersDocs] = await Promise.all([
                            event.find({ _id: { $in: eventIds } }).lean(),
                            venue.find({ _id: { $in: venueIds } }).lean()
                        ]);

                        const getEvent = (id) => eventMastersDocs.find(e => e._id.toString() === id?.toString());
                        const getVenue = (id) => venueMastersDocs.find(v => v._id.toString() === id?.toString());

                        // Combine MySQL and MongoDB data
                        let combined = eventRows.map(row => {
                            const details = eventDetailsDocs.find(e => e._id.toString() === row.EVENT_DETAILS_ID);
                            const event = getEvent(details?.EVENT_ID);
                            const venue = getVenue(details?.VENUE_ID);

                            return {
                                ...row,
                                EVENT_NAME: event?.EVENT_NAME || "",
                                EVENT_IMAGE: event?.EVENT_IMAGE || "",
                                CATEGORY_ID: event?.CATEGORY_ID || "",
                                CATEGORY_NAME: event?.CATEGORY_NAME || "",
                                VENUE_NAME: venue?.VENUE_NAME || "",
                                VENUE_CITY: details?.VENUE_CITY || "",
                                SHOW_DATE: details?.SHOW_DATE || "",
                                SHOW_TIME: details?.SHOW_TIME || ""
                            };
                        });

                        // Step 4: Apply filters
                        if (CATEGORY_ID) {
                            combined = combined.filter(item => item.CATEGORY_ID?.toString() === CATEGORY_ID);
                        }

                        if (searchValue && searchFields.length > 0) {
                            const regex = new RegExp(searchValue, "i");
                            combined = combined.filter(item =>
                                searchFields.some(field => regex.test(item[field]?.toString()))
                            );
                        }

                        // Step 5: Apply pagination after filtering
                        const offset = (pageIndex - 1) * pageSize;
                        const paginatedData = combined.slice(offset, offset + parseInt(pageSize));

                        res.status(200).json({
                            code: 200,
                            message: "Success",
                            count: combined.length,
                            data: paginatedData
                        });
                    }
                );
            }
        );
    } catch (error) {
        console.error("Unhandled error:", error);
        res.status(500).json({
            code: 500,
            message: "Unhandled error occurred.",
            error: error.message
        });
    }
};

exports.getManagedEventsTOCoupon = async (req, res) => {
    try {
        const {
            pageIndex = 1,
            pageSize = 10,
            sortKey = "id",
            sortValue = "DESC",
            searchValue = "",
            searchFields = [],
            COUPON_ID,
            CATEGORY_ID
        } = req.body;

        const sortOrder = sortValue.toLowerCase() === "desc" ? "DESC" : "ASC";

        mm.executeQueryData(
            "SELECT ENTITY_ID, STATUS FROM coupon_scope_mapping WHERE COUPON_ID = ? AND ENTITY_TYPE = ?",
            [COUPON_ID, "E"],
            "123456789",
            async (err, result) => {
                if (err) {
                    console.error("Error fetching ENTITY_ID:", err);
                    return res.status(500).json({
                        code: 500,
                        message: "Failed to fetch exclusions.",
                        error: err.message
                    });
                }

                // Create a map of ENTITY_ID to STATUS
                const entityIds = result.map(item => `'${item.ENTITY_ID}'`);
                const entityStatusMap = {};
                result.forEach(item => {
                    entityStatusMap[item.ENTITY_ID] = item.STATUS;
                });


                const excludedIds = Object.keys(entityStatusMap);
                const whereClauses = [];
                if (excludedIds.length == 0) {
                    res.status(200).json({
                        code: 200,
                        message: "Success",
                        count: 0,
                        data: []
                    });
                }
                else {
                    if (entityIds.length > 0) {
                        whereClauses.push(`EVENT_DETAILS_ID IN (${entityIds.join(",")})`);
                    }
                    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

                    const query = `
                    SELECT * FROM event_ticket_booking
                    ${whereSQL}
                    ORDER BY ${sortKey} ${sortOrder}
                `;

                    mm.executeQueryData(
                        query,
                        [],
                        "123456789",
                        async (err2, eventRows) => {
                            if (err2) {
                                console.error("MySQL query error:", err2);
                                return res.status(500).json({
                                    code: 500,
                                    message: "Error fetching MySQL records.",
                                    error: err2.message
                                });
                            }

                            const idsToFetch = eventRows.map(r => new mongoose.Types.ObjectId(r.EVENT_DETAILS_ID));
                            if (idsToFetch.length === 0) {
                                return res.status(200).json({ code: 200, message: "Success", count: 0, data: [] });
                            }

                            const eventDetailsDocs = await eventScheduleDetails.find({ _id: { $in: idsToFetch } }).lean();
                            const eventIds = eventDetailsDocs.map(e => e.EVENT_ID);
                            const venueIds = eventDetailsDocs.map(e => e.VENUE_ID);

                            const [eventMastersDocs, venueMastersDocs] = await Promise.all([
                                event.find({ _id: { $in: eventIds } }).lean(),
                                venue.find({ _id: { $in: venueIds } }).lean()
                            ]);

                            const getEvent = (id) => eventMastersDocs.find(e => e._id.toString() === id?.toString());
                            const getVenue = (id) => venueMastersDocs.find(v => v._id.toString() === id?.toString());

                            let combined = eventRows.map(row => {
                                const details = eventDetailsDocs.find(e => e._id.toString() === row.EVENT_DETAILS_ID);
                                const event = getEvent(details?.EVENT_ID);
                                const venue = getVenue(details?.VENUE_ID);

                                return {
                                    ...row,
                                    STATUS: entityStatusMap[row.EVENT_DETAILS_ID] ?? true, // inject STATUS from coupon_scope_mapping
                                    EVENT_NAME: event?.EVENT_NAME || "",
                                    EVENT_IMAGE: event?.EVENT_IMAGE || "",
                                    CATEGORY_ID: event?.CATEGORY_ID || "",
                                    CATEGORY_NAME: event?.CATEGORY_NAME || "",
                                    VENUE_NAME: venue?.VENUE_NAME || "",
                                    VENUE_CITY: details?.VENUE_CITY || "",
                                    SHOW_DATE: details?.SHOW_DATE || "",
                                    SHOW_TIME: details?.SHOW_TIME || ""
                                };
                            });

                            if (CATEGORY_ID) {
                                combined = combined.filter(item => item.CATEGORY_ID?.toString() === CATEGORY_ID);
                            }

                            if (searchValue && searchFields.length > 0) {
                                const regex = new RegExp(searchValue, "i");
                                combined = combined.filter(item =>
                                    searchFields.some(field => regex.test(item[field]?.toString()))
                                );
                            }

                            const offset = (pageIndex - 1) * pageSize;
                            const data = pageSize != 0 ? combined.slice(offset, offset + parseInt(pageSize)) : combined;

                            res.status(200).json({
                                code: 200,
                                message: "Success",
                                count: combined.length,
                                data: data
                            });
                        }
                    );
                }

            }
        );
    } catch (error) {
        console.error("Error in getManagedEventsTOCoupon:", error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong",
            error: error.message
        });
    }
};