const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require('async');
const venue = require('../../models/venue');
const event = require('../../models/event');
const mongoose = require('mongoose');
const applicationkey = process.env.APPLICATION_KEY;

var subscriptionScopeMapping = "subscription_scope_mapping";
var viewSubscriptionScopeMapping = "view_" + subscriptionScopeMapping;

function reqData(req) {

    var data = {
        PLAN_ID: req.body.PLAN_ID,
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
        body('PLAN_ID').isInt().optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewSubscriptionScopeMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewSubscriptionScopeMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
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
            mm.executeQueryData('INSERT INTO ' + subscriptionScopeMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save subscriptionScopeMapping information..."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "SubscriptionScopeMapping information saved successfully...",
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
            mm.executeQueryData(`UPDATE ` + subscriptionScopeMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update subscriptionScopeMapping information."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "SubscriptionScopeMapping information updated successfully...",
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
    const PLAN_ID = req.body.PLAN_ID;
    var systemDate = mm.getSystemDate();
    var ENTITY_TYPE = req.body.ENTITY_TYPE;
    var data = req.body.data;
    var CLIENT_ID = req.body.CLIENT_ID;
    var supportKey = req.headers['supportkey'];
    if (!PLAN_ID || !data || !CLIENT_ID) {
        return res.status(400).json({
            code: 400,
            message: "parameter missing."
        });
    }
    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=? and ENTITY_ID=?`, [PLAN_ID, ENTITY_TYPE, roleDetailsItem.ENTITY_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update subscription_scope_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                            if (error) {
                                console.log("error", error);
                                inner_callback(error);
                            } else {
                                inner_callback(null);
                            }
                        });
                    } else {
                        mm.executeDML('INSERT INTO subscription_scope_mapping (PLAN_ID,ENTITY_TYPE,ENTITY_ID,STATUS,CLIENT_ID,CREATED_ON,ENTITY_NAME) VALUES (?,?,?,?,?,?,?)', [PLAN_ID, roleDetailsItem.ENTITY_TYPE, roleDetailsItem.ENTITY_ID, roleDetailsItem.STATUS, CLIENT_ID, systemDate, roleDetailsItem.ENTITY_NAME], supportKey, connection, (error, resultsInsert) => {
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
                    "message": "Failed to Insert Subscription Scope information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "Subscription Scope information saved successfuly"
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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = req.body.ENTITY_TYPE;
    const data = req.body.data;
    const supportKey = req.headers['supportkey'];
    const systemDate = mm.getSystemDate();

    try {
        const connection = mm.openConnection()
        async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
            mm.executeDML(`select * from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=? and ENTITY_ID=?`, [PLAN_ID, roleDetailsItem.ENTITY_TYPE, roleDetailsItem.ENTITY_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                if (error) {
                    console.log(error);
                    inner_callback(error);
                } else {
                    if (resultsIsDataPresent.length > 0) {
                        mm.executeDML(`update subscription_scope_mapping set CREATED_MODIFIED_DATE = ?, STATUS = ? where  ID = ?`, [systemDate, roleDetailsItem.STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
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
                    "message": "Failed to Insert Subscription Scope information..."
                });
            } else {
                mm.commitConnection(connection);
                res.send({
                    "code": 200,
                    "message": "Subscription Scope information saved successfuly"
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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "C"
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from city_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + countCriteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from city_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + criteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results) => {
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

exports.getUnmappedVenues32 = async (req, res) => {

    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : '';
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : '';
    var start = 0;
    var end = 0;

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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "V";
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }

    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('SELECT ENTITY_ID FROM subscription_scope_mapping WHERE PLAN_ID=? AND ENTITY_TYPE=?', [PLAN_ID, ENTITY_TYPE], supportKey, async (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                } else {
                    const excludedIds = results1.map(item => new mongoose.Types.ObjectId(item.ENTITY_ID));

                    let queryObj = {
                        _id: { $nin: excludedIds },
                        STATUS: true
                    };

                    const countDoc = await venue.countDocuments(queryObj);
                    const data = await venue
                        .find(queryObj)
                        .sort({ [sortKey]: sortValue })
                        .skip(start)
                        .limit(end)
                        .select('VENUE_NAME');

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

exports.getUnmappedEvents = async (req, res) => {

    var pageIndex = req.body.pageIndex ? parseInt(req.body.pageIndex) : '';
    var pageSize = req.body.pageSize ? parseInt(req.body.pageSize) : '';
    var start = 0;
    var end = 0;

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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "E";
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('SELECT ENTITY_ID FROM subscription_scope_mapping WHERE PLAN_ID=? AND ENTITY_TYPE=?', [PLAN_ID, ENTITY_TYPE], supportKey, async (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                } else {
                    const excludedIds = results1.map(item => new mongoose.Types.ObjectId(item.ENTITY_ID));

                    let queryObj = {
                        _id: { $nin: excludedIds },
                        STATUS: true
                    };

                    const countDoc = await event.countDocuments(queryObj);
                    const data = await event
                        .find(queryObj)
                        .sort({ [sortKey]: sortValue })
                        .skip(start)
                        .limit(end)
                        .select('EVENT_NAME');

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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "T"
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from category_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + countCriteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from category_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + criteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results) => {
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

exports.getUnmappedOrganiser = (req, res) => {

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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "O"
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }
    try {

        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('select count(*) as cnt from organiser_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + countCriteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                }
                else {
                    mm.executeQueryData('select * from organiser_master where 1 AND STATUS=1 AND ID NOT IN (select ENTITY_ID from subscription_scope_mapping where PLAN_ID=? and ENTITY_TYPE=?) ' + criteria, [PLAN_ID, ENTITY_TYPE], supportKey, (error, results) => {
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
    const PLAN_ID = req.body.PLAN_ID;
    const ENTITY_TYPE = "V";
    if (!PLAN_ID) {
        return res.status(400).json({
            code: 400,
            message: "paln id is required."
        });
    }

    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQueryData('SELECT ENTITY_ID FROM subscription_scope_mapping WHERE PLAN_ID=? AND ENTITY_TYPE=?', [PLAN_ID, ENTITY_TYPE], supportKey, async (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionScopeMapping count.",
                    });
                } else {
                    const excludedIds = results1.map(item => new mongoose.Types.ObjectId(item.ENTITY_ID));

                    let queryObj = {
                        _id: { $nin: excludedIds },
                        STATUS: true,
                        ...(CITY_ID != null && CITY_ID != 0 && { CITY_ID: CITY_ID })
                    };

                    console.log("queryObj........",queryObj)

                    const countDoc = await venue.countDocuments(queryObj);
                    const data = await venue
                        .find(queryObj)
                        .sort({ [sortKey]: sortValue })
                        .skip(start)
                        .limit(end)
                        .select('VENUE_NAME');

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
