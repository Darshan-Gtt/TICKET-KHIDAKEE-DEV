const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const { query } = require('../../utilities/dbConfig');

const applicationkey = process.env.APPLICATION_KEY;
const apikey = process.env.API_KEY;

var genresMaster = "genres_master";
var viewGenresMaster = "view_" + genresMaster;

function reqData(req) {

    var data = {
        TYPE: req.body.TYPE,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NO: req.body.SEQUENCE_NO,
        CLIENT_ID: req.body.CLIENT_ID,
        SHORT_NAME: req.body.SHORT_NAME,
        CATEGORY_ID: req.body.CATEGORY_ID
    }
    return data;
}

exports.validate = function () {
    return [
        body('TYPE', ' parameter missing').exists(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewGenresMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get genresMaster count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewGenresMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get genresMaster information."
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
        } else {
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
            const query = ` SELECT * FROM ${genresMaster} WHERE (LOWER(TYPE)=LOWER(?) AND CATEGORY_ID = ?) OR SEQUENCE_NO = ? `;
            mm.executeQueryData(query, [data.TYPE, data.CATEGORY_ID, data.SEQUENCE_NO], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save genresMaster information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        const nameExists = resultsCheck.find(
                            r => r.TYPE.toLowerCase() === data.TYPE.toLowerCase() && r.CATEGORY_ID == data.CATEGORY_ID
                        );

                        const seqExists = resultsCheck.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Genres and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Genres already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + genresMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save genresMaster information..."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "GenresMaster information saved successfully...",
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error)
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
            const query = ` SELECT * FROM ${genresMaster} WHERE ((LOWER(TYPE)=LOWER(?)AND CATEGORY_ID = ? )OR SEQUENCE_NO = ?) AND ID != ? `;
            mm.executeQueryData(query, [data.TYPE, data.CATEGORY_ID, data.SEQUENCE_NO, criteria.ID], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save genresMaster information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        const nameExists = resultsCheck.find(
                            r => r.TYPE.toLowerCase() === data.TYPE.toLowerCase() && r.CATEGORY_ID == data.CATEGORY_ID
                        );
                        const seqExists = resultsCheck.some(r => r.SEQUENCE_NO == data.SEQUENCE_NO);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Genres and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Genre already exists for this category." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + genresMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update genresMaster information."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "GenresMaster information updated successfully...",
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
        }
    }
}