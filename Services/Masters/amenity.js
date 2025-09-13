const mm = require('../../utilities/globalModule');
const { validationResult, body, check } = require('express-validator');
const logger = require("../../utilities/logger");


const applicationkey = process.env.APPLICATION_KEY;

var amenityMaster = "amenity_master";
var viewAmenityMaster = "view_" + amenityMaster;


function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        ICON: req.body.ICON,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}



exports.validate = function () {
    return [
        body('NAME').optional(),
        body('ICON').optional(),
        body('ID').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewAmenityMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get amenityMasters count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewAmenityMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get amenityMaster information."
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
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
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
            const query = ` SELECT * FROM ${amenityMaster} WHERE LOWER(NAME)=LOWER(?) OR SEQUENCE_NUMBER = ? `;
            mm.executeQueryData(query, [data.NAME, data.SEQUENCE_NUMBER], supportKey, (error, checkResults) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save amenityMaster information..."
                    });
                }
                else {
                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Facility and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Facility already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + amenityMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to save amenityMaster information..."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "AmenityMaster information saved successfully...",
                                });
                            }
                        });
                    }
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
            const query = ` SELECT * FROM ${amenityMaster} WHERE (LOWER(NAME)=LOWER(?) OR SEQUENCE_NUMBER = ?) AND ID != ? `;
            mm.executeQueryData(query, [data.NAME, data.SEQUENCE_NUMBER, criteria.ID], supportKey, (error, checkResults) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save amenityMaster information..."
                    });
                }
                else {
                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "Facility and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "Facility already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + amenityMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to update amenityMaster information."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "AmenityMaster information updated successfully...",
                                });
                            }
                        });
                    }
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