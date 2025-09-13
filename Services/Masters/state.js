const mm = require('../../utilities/globalModule');
const logger = require("../../utilities/logger");
const { validationResult, body } = require('express-validator');


const applicationkey = process.env.APPLICATION_KEY;

var stateMaster = "state_master";
var viewStateMaster = "view_" + stateMaster;


function reqData(req) {
    var data = {
        NAME: req.body.NAME,
        SHORT_CODE: req.body.SHORT_CODE,
        CLIENT_ID: req.body.CLIENT_ID,
        IS_ACTIVE: req.body.IS_ACTIVE ? '1' : '0',
        SEQ_NO: req.body.SEQ_NO
    }
    return data;
}

exports.validate = function () {
    return [
        body('COUNTRY_ID').isInt().optional(),
        body('NAME').optional(),
        body('SHORT_CODE').optional(),
        body('ID').optional(),
    ]
}

exports.get = (req, res) => {

    var supportKey = req.headers['supportkey'];
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';

    var IS_FILTER_WRONG = mm.sanitizeFilter(filter);

    var start = 0;
    var end = 0;
    let criteria = '';
    let countCriteria = filter;

    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    try {
        if (IS_FILTER_WRONG == "0") {
            mm.executeQuery('select count(*) as cnt from ' + viewStateMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get state count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewStateMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get state information."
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
                message: "Invalid filter parameter."
            })
        }

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.create1 = (req, res) => {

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
            mm.executeQueryData('INSERT INTO ' + stateMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save state information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "State information saved successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error)
            res.send({
                "code": 400,
                "message": "Something went wrong."
            });
        }
    }
}

exports.update1 = (req, res) => {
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

    if (data.SHORT_CODE == '') {
        setData += `SHORT_CODE = ?, `;
        recordData.push(null);
    }

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + stateMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update state information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "SmsTemplate information updated successfully...",
                    });
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                "code": 500,
                "message": "Something went wrong."
            });
        }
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
            mm.executeQueryData('SELECT * FROM ' + stateMaster + ' WHERE SHORT_CODE = ? OR NAME=? OR SEQ_NO=?', [data.SHORT_CODE, data.NAME, data.SEQ_NO], supportKey, (error, resultsCheck) => {
                console.log(resultsCheck.length); // should return a number

                console.log("data", data)

                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save state information..."
                    });
                }
                else if (resultsCheck.length > 0) {
                    if (resultsCheck[0].SHORT_CODE.toLowerCase() === data.SHORT_CODE.toLowerCase()) {

                        return res.send({
                            "code": 301,
                            "message": "A state with the same SHORT_CODE already exists."
                        });
                    }
                    else if (resultsCheck[0].NAME.toLowerCase() === data.NAME.toLowerCase()) {

                        return res.send({
                            "code": 302,
                            "message": "A state with the same NAME already exists."
                        });
                    }
                    else if (resultsCheck[0].SEQ_NO == data.SEQ_NO) {

                        return res.send({
                            "code": 303,
                            "message": "A state with the same SEQ_NO already exists."
                        });
                    }
                }
                else {
                    mm.executeQueryData('INSERT INTO ' + stateMaster + ' SET ?', data, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to save state information..."
                            });
                        }
                        else {
                            res.send({
                                "code": 200,
                                "message": "State information saved successfully...",
                            });
                        }
                    });
                }
            });

        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error)
            res.send({
                "code": 400,
                "message": "Something went wrong."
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

    if (data.SHORT_CODE == '') {
        setData += `SHORT_CODE = ?, `;
        recordData.push(null);
    }

    if (!errors.isEmpty()) {
        console.log(errors);
        res.send({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('SELECT * FROM ' + stateMaster + ' WHERE (SEQ_NO = ? OR NAME=? OR SHORT_CODE) AND ID != ?', [data.SEQ_NO, data.NAME, data.SHORT_CODE, criteria.ID], supportKey, (error, resultsCheck) => {

                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save state information..."
                    });
                }
                else if (resultsCheck.length > 0) {
                    if (resultsCheck[0].SHORT_CODE.toLowerCase() === data.SHORT_CODE.toLowerCase()) {

                        return res.send({
                            "code": 301,
                            "message": "A state with the same SHORT_CODE already exists."
                        });
                    }
                    else if (resultsCheck[0].NAME.toLowerCase() === data.NAME.toLowerCase()) {

                        return res.send({
                            "code": 302,
                            "message": "A state with the same NAME already exists."
                        });
                    }
                    else if (resultsCheck[0].SEQ_NO == data.SEQ_NO) {

                        return res.send({
                            "code": 303,
                            "message": "A state with the same SEQ_NO already exists."
                        });
                    }
                }
                else {
                    mm.executeQueryData(`UPDATE ` + stateMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                        if (error) {
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            console.log(error);
                            res.send({
                                "code": 400,
                                "message": "Failed to update state information."
                            });
                        }
                        else {
                            res.send({
                                "code": 200,
                                "message": "SmsTemplate information updated successfully...",
                            });
                        }
                    });
                }
            });

        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                "code": 500,
                "message": "Something went wrong."
            });
        }
    }
}