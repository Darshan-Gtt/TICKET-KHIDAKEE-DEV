const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var subscriptionPlans = "subscription_plans";
var viewSubscriptionPlans = "view_" + subscriptionPlans;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        DESCRIPTION: req.body.DESCRIPTION,
        TERMS_AND_CONDITIONS: req.body.TERMS_AND_CONDITIONS,
        RATE: req.body.RATE ? req.body.RATE : 0,
        PLAN_START_DATE: req.body.PLAN_START_DATE,
        PLAN_END_DATE: req.body.PLAN_END_DATE,
        PLAN_VISIBLITY_START_DATE: req.body.PLAN_VISIBLITY_START_DATE,
        PLAN_VISIBLITY_END_DATE: req.body.PLAN_VISIBLITY_END_DATE,
        VALIDITY_DAYS_FROM_PURCHASE: req.body.VALIDITY_DAYS_FROM_PURCHASE,
        IS_SPECIFIC_EVENT: req.body.IS_SPECIFIC_EVENT ? '1' : '0',
        IS_SPECIFIC_VENUE: req.body.IS_SPECIFIC_VENUE ? '1' : '0',
        IS_SPECIFIC_CITY: req.body.IS_SPECIFIC_CITY ? '1' : '0',
        IS_SPECIFIC_CATEGORY: req.body.IS_SPECIFIC_CATEGORY ? '1' : '0',
        IS_SPECIFIC_ORGANISER: req.body.IS_SPECIFIC_ORGANISER ? '1' : '0',
        STATUS: req.body.STATUS ? '1' : '0',
        CREATED_BY: req.body.CREATED_BY,
        CREATED_ON: req.body.CREATED_ON,
        UPDATED_ON: req.body.UPDATED_ON,
        CLIENT_ID: req.body.CLIENT_ID,
        VALIDITY_ON_DAYS: req.body.VALIDITY_ON_DAYS ? '1' : '0',
        SEQ_NO: req.body.SEQ_NO,
        ADDITIONAL_DETAILS: req.body.ADDITIONAL_DETAILS,
		CONVIENCE_FEE_TYPE: req.body.CONVIENCE_FEE_TYPE,
		CONVIENCE_FEE: req.body.CONVIENCE_FEE,
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME').optional(),
        body('DESCRIPTION').optional(),
        body('TERMS_AND_CONDITIONS').optional(),
        body('RATE').isDecimal().optional(),
        body('PLAN_START_DATE').optional(),
        body('PLAN_END_DATE').optional(),
        body('PLAN_VISIBLITY_START_DATE').optional(),
        body('PLAN_VISIBLITY_END_DATE').optional(),
        body('VALIDITY_DAYS_FROM_PURCHASE').optional(),
        body('CREATED_BY').optional(),
        body('CREATED_ON').optional(),
        body('UPDATED_ON').optional(),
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

    let sortKey = req.body.sortKey ? req.body.sortKey : 'SEQ_NO';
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
            mm.executeQuery('select count(*) as cnt from ' + viewSubscriptionPlans + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get subscriptionPlans count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewSubscriptionPlans + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get subscriptionPlans information."
                            });
                        }
                        else {
							//console.log("results",results)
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
            mm.executeQueryData('SELECT * FROM ' + subscriptionPlans + ' WHERE SEQ_NO = ?', [data.SEQ_NO], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save subscriptionPlans information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        return res.status(400).json({
                            "code": 300,
                            "message": "Sequence number already exists."
                        });
                    }
                    mm.executeQueryData('INSERT INTO ' + subscriptionPlans + ' SET ?', data, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to save subscriptionPlans information..."
                            });
                        }
                        else {
                            res.status(200).json({
                                "code": 200,
                                "message": "SubscriptionPlans information saved successfully...",
                            });
                        }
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
            mm.executeQueryData('SELECT * FROM ' + subscriptionPlans + ' WHERE SEQ_NO = ? AND ID != ?', [data.SEQ_NO, criteria.ID], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save subscriptionPlans information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        return res.status(400).json({
                            "code": 300,
                            "message": "Sequence number already exists."
                        });
                    }
                    mm.executeQueryData(`UPDATE ` + subscriptionPlans + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                        if (error) {
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            console.log(error);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to update subscriptionPlans information."
                            });
                        }
                        else {
                            res.status(200).json({
                                "code": 200,
                                "message": "SubscriptionPlans information updated successfully...",
                            });
                        }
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

exports.getReservedCountPlan = async (req, res) => {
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
 
        const totalCount = await scheduledEventSubscriptionPlan.countDocuments(filter);
        const data = await scheduledEventSubscriptionPlan.find(filter)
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
 
 