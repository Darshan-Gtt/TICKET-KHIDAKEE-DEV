const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var seatLayoutGroupNames = "seat_layout_group_names";
var viewSeatLayoutGroupNames = "view_" + seatLayoutGroupNames;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        CLIENT_ID: req.body.CLIENT_ID,
        SHORT_CODE: req.body.SHORT_CODE
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME', ' parameter missing').exists(), body('SEQUENCE_NUMBER').isInt(), body('ID').optional(),
    ]
}

exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';

    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    console.log(pageIndex + " " + pageSize)
    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
        console.log(start + " " + end);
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
            mm.executeQuery('select count(*) as cnt from ' + viewSeatLayoutGroupNames + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get seatLayoutGroupNames count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewSeatLayoutGroupNames + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get seatLayoutGroupNames information."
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
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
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
            const query = ` SELECT * FROM ${seatLayoutGroupNames} WHERE (LOWER(NAME)=LOWER(?) OR SEQUENCE_NUMBER = ?   OR LOWER(SHORT_CODE) = LOWER(?))  `;
            mm.executeQueryData(query, [data.NAME, data.SEQUENCE_NUMBER, data.SHORT_CODE], supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save seatLayoutGroupNames information..."
                    });
                } else {
                    if (results.length > 0) {
                        let nameExists = false;
                        let seqExists = false;
                        let shortCodeExists = false;

                        results.forEach(row => {
                            if (row.NAME && row.NAME.toLowerCase() === data.NAME.toLowerCase()) nameExists = true;
                            if (row.SEQUENCE_NUMBER && row.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER) seqExists = true;
                            if (row.SHORT_CODE && row.SHORT_CODE.toLowerCase() === data.SHORT_CODE.toLowerCase()) shortCodeExists = true;
                        });
                        if (nameExists && seqExists && shortCodeExists) {
                            return res.send({ code: 300, message: "Name, Sequence number, and Short code already exist." });
                        } else if (nameExists && seqExists) {
                            return res.send({ code: 301, message: "Name and Sequence number already exist." });
                        } else if (nameExists && shortCodeExists) {
                            return res.send({ code: 302, message: "Name and Short code already exist." });
                        } else if (seqExists && shortCodeExists) {
                            return res.send({ code: 303, message: "Sequence number and Short code already exist." });
                        } else if (nameExists) {
                            return res.send({ code: 304, message: "Name already exists." });
                        } else if (seqExists) {
                            return res.send({ code: 305, message: "Sequence number already exists." });
                        } else if (shortCodeExists) {
                            return res.send({ code: 306, message: "Short code already exists." });
                        }
                    }
                    else {
                        mm.executeQueryData('INSERT INTO ' + seatLayoutGroupNames + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save seatLayoutGroupNames information..."
                                });
                            }
                            else {
                                console.log(results);
                                res.send({
                                    "code": 200,
                                    "message": "SeatLayoutGroupNames information saved successfully...",
                                });
                            }
                        });
                    }
                }
            });
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error)
            res.send({
                "code": 500,
                "message": "Something went wrong..."
            })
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
            const query = ` SELECT * FROM ${seatLayoutGroupNames} WHERE (LOWER(NAME)=LOWER(?) OR SEQUENCE_NUMBER = ? OR LOWER(SHORT_CODE) = LOWER(?)) AND ID != ? `;
            mm.executeQueryData(query, [data.NAME, data.SEQUENCE_NUMBER, data.SHORT_CODE, criteria.ID], supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save seatLayoutGroupNames information..."
                    });
                } else {
                    if (results.length > 0) {
                        let nameExists = false;
                        let seqExists = false;
                        let shortCodeExists = false;

                        results.forEach(row => {
                            if (row.NAME && row.NAME.toLowerCase() === data.NAME.toLowerCase()) nameExists = true;
                            if (row.SEQUENCE_NUMBER && row.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER) seqExists = true;
                            if (row.SHORT_CODE && row.SHORT_CODE.toLowerCase() === data.SHORT_CODE.toLowerCase()) shortCodeExists = true;
                        });

                        if (nameExists && seqExists && shortCodeExists) {
                            return res.send({ code: 300, message: "Name, Sequence number, and Short code already exist." });
                        } else if (nameExists && seqExists) {
                            return res.send({ code: 301, message: "Name and Sequence number already exist." });
                        } else if (nameExists && shortCodeExists) {
                            return res.send({ code: 302, message: "Name and Short code already exist." });
                        } else if (seqExists && shortCodeExists) {
                            return res.send({ code: 303, message: "Sequence number and Short code already exist." });
                        } else if (nameExists) {
                            return res.send({ code: 304, message: "Name already exists." });
                        } else if (seqExists) {
                            return res.send({ code: 305, message: "Sequence number already exists." });
                        } else if (shortCodeExists) {
                            return res.send({ code: 306, message: "Short code already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + seatLayoutGroupNames + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update seatLayoutGroupNames information."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "SeatLayoutGroupNames information updated successfully...",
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
                "message": "Something went wrong..."
            });
        }
    }
}