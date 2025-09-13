const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");


const applicationkey = process.env.APPLICATION_KEY;

var memberEmailPreferences = "member_email_preferences";
var viewMemberEmailPreferences = "view_" + memberEmailPreferences;

function reqData(req) {

    var systemDate = mm.getSystemDate();

    var data = {
        MEMBER_ID: req.body.MEMBER_ID,
        BOOKING_CONFIRMATION: req.body.BOOKING_CONFIRMATION ? '1' : '0',
        EVENT_REMINDERS: req.body.EVENT_REMINDERS ? '1' : '0',
        ORGANIZER_COMMUNICATION: req.body.ORGANIZER_COMMUNICATION ? '1' : '0',
        ORGANIZER_INVITATION: req.body.ORGANIZER_INVITATION ? '1' : '0',
        EVENT_CANCELLATION_POSTPONE: req.body.EVENT_CANCELLATION_POSTPONE ? '1' : '0',
        TICKET_DOWNLOAD_LINK: req.body.TICKET_DOWNLOAD_LINK ? '1' : '0',
        PAYMENT_FAILURE_FOLLOWUP: req.body.PAYMENT_FAILURE_FOLLOWUP ? '1' : '0',
        NEWSLETTER_OPTION: req.body.NEWSLETTER_OPTION ? '1' : '0',
        OFFER_DISCOUNT: req.body.OFFER_DISCOUNT ? '1' : '0',
        UPCOMING_EVENT: req.body.UPCOMING_EVENT ? '1' : '0',
        FEEDBACK_REQUEST: req.body.FEEDBACK_REQUEST ? '1' : '0',
        LAST_UPDATED_DATETIME: systemDate,
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}

exports.validate = function () {
    return [
        body('MEMBER_ID').isInt(), 
        // body('LAST_UPDATED_DATETIME', ' parameter missing').exists(), 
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
            mm.executeQuery('select count(*) as cnt from ' + viewMemberEmailPreferences + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get memberemailpreferences count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewMemberEmailPreferences + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get memberemailpreferences information."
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

exports.create = (req, res) => {

    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + memberEmailPreferences + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save memberemailpreferences information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "Memberemailpreferences information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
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
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + memberEmailPreferences + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update memberemailpreferences information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "Memberemailpreferences information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}