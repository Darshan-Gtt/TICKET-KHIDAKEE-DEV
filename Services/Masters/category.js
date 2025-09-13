const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var categoryMaster = "category_master";
var viewCategoryMaster = "view_" + categoryMaster;

function reqData(req) {

    var data = {
        TYPE: req.body.TYPE,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        CLIENT_ID: req.body.CLIENT_ID,
    }
    return data;
}

exports.validate = function () {
    return [
        body('TYPE').optional(),
        body('SEQUENCE_NO').isInt().optional(),
        body('STATUS').optional(),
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

    let sortKey = 'SEQUENCE_NO';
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
            mm.executeQuery('select count(*) as cnt from ' + viewCategoryMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get categories count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewCategoryMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get category information."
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
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.send({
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
            const query = ` SELECT * FROM ${categoryMaster} WHERE LOWER(TYPE)=LOWER(?) OR SEQUENCE_NO = ? `;
            mm.executeQueryData(query, [data.TYPE, data.SEQUENCE_NO], supportKey, (error, checkResults) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save category information..."
                    });
                }
                else {
                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.TYPE.toLowerCase() === data.TYPE.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Category name and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Category name already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + categoryMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save category information..."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "Category information saved successfully...",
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
            const query = ` SELECT * FROM ${categoryMaster} WHERE (LOWER(TYPE)=LOWER(?) OR SEQUENCE_NO = ?) AND ID != ? `;
            mm.executeQueryData(query, [data.TYPE,data.SEQUENCE_NO, criteria.ID], supportKey, (error, checkResults) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save category information..."
                    });
                } else {
                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.TYPE.toLowerCase() === data.TYPE.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Category and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Category already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + categoryMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update entertainment information."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "Entertainment information updated successfully...",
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
                message: "Something went wrong."
            });
        }
    }
}