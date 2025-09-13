const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var organiserMaster = "organiser_master";
var viewOrganiserMaster = "view_" + organiserMaster;


function reqData(req) {
    var data = {
        NAME: req.body.NAME,
        EMAIL_ID: req.body.EMAIL_ID,
        MOBILE_NO: req.body.MOBILE_NO,
        ALTERNATIVE_MOBILE_NO: req.body.ALTERNATIVE_MOBILE_NO,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        CITY_ID: req.body.CITY_ID,
        ADDRESS: req.body.ADDRESS,
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME').optional(),
        body('EMAIL_ID').optional(),
        body('MOBILE_NO').optional(),
        body('ALTERNATIVE_MOBILE_NO').optional(),
        body('SEQUENCE_NUMBER').isInt().optional(),
        body('CITY_ID').isInt().optional(),
        body('ADDRESS').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewOrganiserMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get organiser count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewOrganiserMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get organiser information."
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
                code: 400,
                message: "Invalid filter parameter.",
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).json({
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {

            mm.executeQueryData(`select SEQUENCE_NUMBER , EMAIL_ID , MOBILE_NO FROM ` + organiserMaster + ` where  SEQUENCE_NUMBER = ? OR EMAIL_ID = ?  OR MOBILE_NO = ?`, [data.SEQUENCE_NUMBER, data.EMAIL_ID, data.MOBILE_NO], supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save organiser information..."
                    });
                }
                else {
                    if (results.length > 0) {
                        let seqExists = false;
                        let emailExists = false;
                        let mobileExists = false;

                        results.forEach(row => {
                            if (row.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER) seqExists = true;
                            if (row.EMAIL_ID === data.EMAIL_ID) emailExists = true;
                            if (row.MOBILE_NO === data.MOBILE_NO) mobileExists = true;
                        });
                        if (seqExists && mobileExists && emailExists) {
                            return res.status(200).json({
                                code: 301,
                                message: "Mobile number, sequence number, and email already exist."
                            });
                        } else if (seqExists && mobileExists) {
                            return res.status(200).json({
                                code: 302,
                                message: "Sequence number and mobile number already exist."
                            });
                        } else if (seqExists && emailExists) {
                            return res.status(200).json({
                                code: 303,
                                message: "Sequence number and email already exist."
                            });
                        } else if (mobileExists && emailExists) {
                            return res.status(200).json({
                                code: 304,
                                message: "Mobile number and email already exist."
                            });
                        } else if (seqExists) {
                            return res.status(200).json({
                                code: 300,
                                message: "Organiser with this sequence number already exists."
                            });
                        } else if (emailExists) {
                            return res.status(200).json({
                                code: 305,
                                message: "Email already exists."
                            });
                        } else if (mobileExists) {
                            return res.status(200).json({
                                code: 306,
                                message: "Mobile number already exists."
                            });
                        }

                    } else {
                        mm.executeQueryData('INSERT INTO ' + organiserMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to save organiser information..."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "Organiser information saved successfully...",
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
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {

            mm.executeQueryData(`select SEQUENCE_NUMBER, MOBILE_NO, EMAIL_ID FROM ` + organiserMaster + ` where 1  AND (SEQUENCE_NUMBER = ? OR EMAIL_ID = ? OR MOBILE_NO = ?) and ID != ?`, [data.SEQUENCE_NUMBER, data.EMAIL_ID, data.MOBILE_NO, criteria.ID], supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update organiser information."
                    });
                }
                else {
                    if (results.length > 0) {
                        let seqExists = false;
                        let emailExists = false;
                        let mobileExists = false;

                        results.forEach(row => {
                            if (row.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER) seqExists = true;
                            if (row.EMAIL_ID === data.EMAIL_ID) emailExists = true;
                            if (row.MOBILE_NO === data.MOBILE_NO) mobileExists = true;
                        });

                        if (seqExists && mobileExists && emailExists) {
                            return res.status(200).json({
                                code: 301,
                                message: "Mobile number, sequence number, and email already exist."
                            });
                        } else if (seqExists && mobileExists) {
                            return res.status(200).json({
                                code: 302,
                                message: "Sequence number and mobile number already exist."
                            });
                        } else if (seqExists && emailExists) {
                            return res.status(200).json({
                                code: 303,
                                message: "Sequence number and email already exist."
                            });
                        } else if (mobileExists && emailExists) {
                            return res.status(200).json({
                                code: 304,
                                message: "Mobile number and email already exist."
                            });
                        } else if (seqExists) {
                            return res.status(200).json({
                                code: 300,
                                message: "Organiser with this sequence number already exists."
                            });
                        } else if (emailExists) {
                            return res.status(200).json({
                                code: 305,
                                message: "Email already exists."
                            });
                        } else if (mobileExists) {
                            return res.status(200).json({
                                code: 306,
                                message: "Mobile number already exists."
                            });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + organiserMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.status(400).json({
                                    "code": 400,
                                    "message": "Failed to update organiser information."
                                });
                            }
                            else {
                                res.status(200).json({
                                    "code": 200,
                                    "message": "Organiser information updated successfully...",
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
                code: 500,
                message: "Something went wrong."
            });
        }
    }
}