const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");


const applicationkey = process.env.APPLICATION_KEY;

var subCategoryMaster = "sub_category_master";
var viewSubCategoryMaster = "view_" + subCategoryMaster;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        CLIENT_ID: req.body.CLIENT_ID,
        CATEGORY_ID: req.body.CATEGORY_ID,
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME').optional(),
        body('SEQUENCE_NO').isInt().optional(),
        body('STATUS').optional(),
        // body('ENTERTAINMENT_ID').isInt(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewSubCategoryMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get categories count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewSubCategoryMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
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
            const query = ` SELECT * FROM ${subCategoryMaster} WHERE (LOWER(NAME)=LOWER(?) AND CATEGORY_ID = ?) OR SEQUENCE_NO = ? `;
            mm.executeQueryData(query, [data.NAME, data.CATEGORY_ID, data.SEQUENCE_NO], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save category information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        const nameExists = resultsCheck.some(r =>
                            r.NAME.toLowerCase() === data.NAME.toLowerCase() && r.CATEGORY_ID == data.CATEGORY_ID
                        );
                        const seqExists = resultsCheck.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({
                                "code": 300,
                                "message": "sub category name and sequence number already exists with same category."
                            });
                        }
                        else if (nameExists) {
                            res.send({
                                "code": 301,
                                "message": "sub category already exists with same category."
                            });
                        }
                        else if (seqExists) {
                            res.send({
                                "code": 302,
                                "message": "sub category sequence number already exists with same category."
                            });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + subCategoryMaster + ' SET ?', data, supportKey, (error, results) => {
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
            const query = ` SELECT * FROM ${subCategoryMaster} WHERE ((LOWER(NAME)=LOWER(?) AND CATEGORY_ID = ?) OR SEQUENCE_NO = ?) AND ID != ? `;
            mm.executeQueryData(query, [data.NAME, data.CATEGORY_ID, data.SEQUENCE_NO, criteria.ID], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save category information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        const nameExists = resultsCheck.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase() && r.CATEGORY_ID == data.CATEGORY_ID);
                        const seqExists = resultsCheck.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({
                                "code": 300,
                                "message": "sub category name and sequence number already exists with same category."
                            });
                        }
                        else if (nameExists) {
                            res.send({
                                "code": 301,
                                "message": "sub category already exists with same category."
                            });
                        }
                        else if (seqExists) {
                            res.send({
                                "code": 302,
                                "message": "sub category sequence number already exists with same category."
                            });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + subCategoryMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update cast information."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "Cast information updated successfully...",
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