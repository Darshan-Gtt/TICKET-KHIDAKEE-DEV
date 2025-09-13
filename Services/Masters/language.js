const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;
const apikey = process.env.API_KEY;

var languageMaster = "language_master";
var viewLanguageMaster = "view_" + languageMaster;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        CLIENT_ID: req.body.CLIENT_ID,
        SHORT_NAME: req.body.SHORT_NAME
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME', ' parameter missing').exists(),
        body('SEQUENCE_NO').isInt(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewLanguageMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get languageMaster count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewLanguageMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get languageMaster information."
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
    }
}

//changed by ujef on 04-06-2025 for check language name and sequence no already exists or not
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
    } else {
        try {
            // const checkSequenceQuery = `SELECT * FROM ${languageMaster} WHERE SEQUENCE_NO = ? `;
            const checkQuery = `SELECT * FROM ${languageMaster} WHERE LOWER(NAME) = LOWER(?) OR SEQUENCE_NO = ?`;

            mm.executeQueryData(checkQuery, [data.NAME, data.SEQUENCE_NO], supportKey, (checkError, checkResults) => {
                if (checkError) {
                    console.log(checkError);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(checkError), applicationkey);
                    res.send({
                        "code": 500,
                        "message": "Error while checking sequence number..."
                    });

                } else {
                    if (checkResults.length > 0) {
                        // Check which one conflicts
                        const nameExists = checkResults.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Language name and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Language name already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + languageMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save languageMaster information..."
                                });
                            } else {
                                res.send({
                                    "code": 200,
                                    "message": "LanguageMaster information saved successfully...",
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                "code": 500,
                "message": "Something went wrong"
            });
        }
    }
}

//changed by ujef on 04-06-2025 for check language name and sequence no already exists or not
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
    } else {
        try {
            const checkQuery = `SELECT * FROM ${languageMaster} WHERE (LOWER(NAME) = LOWER(?) OR SEQUENCE_NO = ?) AND ID != ?`;

            mm.executeQueryData(checkQuery, [data.NAME, data.SEQUENCE_NO, criteria.ID], supportKey, (checkError, checkResults) => {
                if (checkError) {
                    console.log(checkError);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(checkError), applicationkey);
                    res.send({
                        "code": 500,
                        "message": "Error while checking sequence number..."
                    });
                } else {
                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Language name and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Language name already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + languageMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update languageMaster information."
                                });
                            } else {
                                res.send({
                                    "code": 200,
                                    "message": "LanguageMaster information updated successfully...",
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                "code": 500,
                "message": "Something went wrong"
            });
        }
    }
}