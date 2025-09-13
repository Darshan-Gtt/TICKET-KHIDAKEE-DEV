const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var subscriptionDiscountRules = "subscription_discount_rules";
var viewSubscriptionDiscountRules = "view_" + subscriptionDiscountRules;

function reqData(req) {

    var data = {
        PLAN_ID: req.body.PLAN_ID,
        EARLY_ACCESS_ALLOWED: req.body.EARLY_ACCESS_ALLOWED ? '1' : '0',
        IS_RESERVED_TICKETS: req.body.IS_RESERVED_TICKETS ? '1' : '0',
        EARLY_ACCESS_NOS: req.body.EARLY_ACCESS_NOS,
        RESERVATION_PER_EVENT: req.body.RESERVATION_PER_EVENT,
        DISCOUNT_TYPE: req.body.DISCOUNT_TYPE,
        DISCOUNT_VALUE: req.body.DISCOUNT_VALUE ? req.body.DISCOUNT_VALUE : 0,
        MAX_OCCURENCES: req.body.MAX_OCCURENCES,
        TICKET_LIMIT: req.body.TICKET_LIMIT,
        MAX_DISCOONT_PER_TICKET: req.body.MAX_DISCOONT_PER_TICKET ? req.body.MAX_DISCOONT_PER_TICKET : 0,
        MAX_TOTAL_DISCOUNT: req.body.MAX_TOTAL_DISCOUNT ? req.body.MAX_TOTAL_DISCOUNT : 0,
        APPLICABLE_TO: req.body.APPLICABLE_TO,
        CREATED_ON: req.body.CREATED_ON,
        RESERVE_TICKET_NOS: req.body.RESERVE_TICKET_NOS,
        CLIENT_ID: req.body.CLIENT_ID,
        MIN_FLAT_AMOUNT: req.body.MIN_FLAT_AMOUNT,
        IS_DISCOUNT_ON_TOTAL: req.body.IS_DISCOUNT_ON_TOTAL ? '1' : '0'
    }
    return data;
}

exports.validate = function () {
    return [
        body('PLAN_ID').isInt().optional(),
        body('EARLY_ACCESS_NOS').optional(),
        body('RESERVATION_PER_EVENT').optional(),
        body('DISCOUNT_TYPE').optional(),
        body('DISCOUNT_VALUE').optional(),
        body('MAX_OCCURENCE').isInt().optional(),
        body('TICKET_LIMIT').isInt().optional(),
        body('MAX_DISCOONT_PER_TICKET').optional(),
        body('MAX_TOTAL_DISCOUNT').optional(),
        body('APPLICABLE_TO').optional(),
        body('CREATED_ON').optional(),
        body('RESERVE_TICKET_NOS').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewSubscriptionDiscountRules + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionDiscountRules count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewSubscriptionDiscountRules + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get subscriptionDiscountRules information."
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
    data.CREATED_ON = mm.getSystemDate();

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            code: 422,
            message: errors.errors
        });
        return;
    }

    try {
        mm.executeQueryData('SELECT * FROM ' + subscriptionDiscountRules + ' WHERE PLAN_ID = ? LIMIT 1', [data.PLAN_ID], supportKey, (error, resultCheck) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                res.status(400).json({
                    code: 400,
                    message: "Failed to get subscriptionDiscountRules information."
                });
                return;
            }

            if (resultCheck.length > 0) {
                mm.executeQueryData(
                    'UPDATE ' + subscriptionDiscountRules + ' SET EARLY_ACCESS_ALLOWED = ?, IS_RESERVED_TICKETS = ?, EARLY_ACCESS_NOS = ?, RESERVATION_PER_EVENT = ?, DISCOUNT_TYPE = ?, DISCOUNT_VALUE = ?, MAX_OCCURENCES = ?, TICKET_LIMIT = ?, MAX_DISCOONT_PER_TICKET = ?, MAX_TOTAL_DISCOUNT = ?, APPLICABLE_TO = ?, RESERVE_TICKET_NOS = ?, MIN_FLAT_AMOUNT = ?, IS_DISCOUNT_ON_TOTAL = ? WHERE PLAN_ID = ?',
                    [
                        data.EARLY_ACCESS_ALLOWED,
                        data.IS_RESERVED_TICKETS,
                        data.EARLY_ACCESS_NOS,
                        data.RESERVATION_PER_EVENT,
                        data.DISCOUNT_TYPE,
                        data.DISCOUNT_VALUE,
                        data.MAX_OCCURENCES,
                        data.TICKET_LIMIT,
                        data.MAX_DISCOONT_PER_TICKET,
                        data.MAX_TOTAL_DISCOUNT,
                        data.APPLICABLE_TO,
                        data.RESERVE_TICKET_NOS,
                        data.MIN_FLAT_AMOUNT,
                        data.IS_DISCOUNT_ON_TOTAL,
                        data.PLAN_ID,
                    ],
                    supportKey,
                    (error, resultsUpdate) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                code: 400,
                                message: "Failed to update subscriptionDiscountRules information..."
                            });
                        } else {
                            res.status(200).json({
                                code: 200,
                                message: "SubscriptionDiscountRules information updated successfully..."
                            });
                        }
                    }
                );
            } else {
                mm.executeQueryData('INSERT INTO ' + subscriptionDiscountRules + ' SET ?', data, supportKey, (error, resultsInsert) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.status(400).json({
                            code: 400,
                            message: "Failed to save subscriptionDiscountRules information..."
                        });
                    } else {
                        res.status(200).json({
                            code: 200,
                            message: "SubscriptionDiscountRules information saved successfully..."
                        });
                    }
                });
            }
        });
    } catch (error) {
        console.log(error);
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        res.status(500).json({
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + subscriptionDiscountRules + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update subscriptionDiscountRules information."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "SubscriptionDiscountRules information updated successfully...",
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