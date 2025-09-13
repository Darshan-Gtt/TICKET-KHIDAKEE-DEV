const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var coOrdinatorMaster = "co_ordinator_master";
var viewCoOrdinatorMaster = "view_" + coOrdinatorMaster;


function reqData(req) {

    var data = {
        CO_ORDINATOR_NAME: req.body.CO_ORDINATOR_NAME,
        EMAIL_ID: req.body.EMAIL_ID,
        MOBILE_NO: req.body.MOBILE_NO,
        ALTERNATIVE_MOBILE_NO: req.body.ALTERNATIVE_MOBILE_NO,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        CITY_ID: req.body.CITY_ID,

        CLIENT_ID: req.body.CLIENT_ID

    }
    return data;
}

exports.validate = function () {
    return [
        body('CO_ORDINATOR_NAME').optional(),
        body('EMAIL_ID').optional(),
        body('MOBILE_NO').optional(),
        body('ALTERNATIVE_MOBILE_NO').optional(),
        body('SEQUENCE_NUMBER').isInt().optional(),
        body('CITY_ID').isInt().optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewCoOrdinatorMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get coOrdinatorsMaster count.",
                    });
                }
                else {
                    console.log(results1);
                    mm.executeQuery('select * from ' + viewCoOrdinatorMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get coOrdinatorMaster information."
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
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        
        let checkQuery = `SELECT MOBILE_NO, ALTERNATIVE_MOBILE_NO, EMAIL_ID FROM ${coOrdinatorMaster} WHERE (MOBILE_NO = ? OR EMAIL_ID = ?)`;
        let params = [data.MOBILE_NO, data.EMAIL_ID];

        const hasAltMobile = data.ALTERNATIVE_MOBILE_NO && data.ALTERNATIVE_MOBILE_NO.trim() !== "";
        if (hasAltMobile) {
            checkQuery += ` OR ALTERNATIVE_MOBILE_NO = ?`;
            params.push(data.ALTERNATIVE_MOBILE_NO);
        }

        mm.executeQueryData(checkQuery, params, supportKey, (error, resultsCheck) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.status(400).json({
                    "code": 400,
                    "message": "Failed to validate mobile numbers."
                });
            } else {
                
                const mobileExists = resultsCheck.some(row =>
                    row.MOBILE_NO === data.MOBILE_NO || row.ALTERNATIVE_MOBILE_NO === data.MOBILE_NO
                );

                const altExists = hasAltMobile
                    ? resultsCheck.some(row =>
                        row.MOBILE_NO === data.ALTERNATIVE_MOBILE_NO || row.ALTERNATIVE_MOBILE_NO === data.ALTERNATIVE_MOBILE_NO
                    )
                    : false;

                const emailExists = resultsCheck.some(row => row.EMAIL_ID === data.EMAIL_ID);

                if (mobileExists && altExists && emailExists) {
                    return res.status(200).json({
                        code: 300,
                        message: "Mobile number, alternative mobile number and email already exist."
                    });
                } else if (mobileExists && altExists) {
                    return res.status(200).json({
                        code: 301,
                        message: "Mobile number and alternative mobile number already exist."
                    });
                } else if (mobileExists && emailExists) {
                    return res.status(200).json({
                        code: 302,
                        message: "Mobile number and email already exist."
                    });
                } else if (altExists && emailExists) {
                    return res.status(200).json({
                        code: 303,
                        message: "Alternative mobile number and email already exist."
                    });
                } else if (mobileExists) {
                    return res.status(200).json({
                        code: 304,
                        message: "Mobile number already exists."
                    });
                } else if (altExists) {
                    return res.status(200).json({
                        code: 305,
                        message: "Alternative mobile number already exists."
                    });
                } else if (emailExists) {
                    return res.status(200).json({
                        code: 306,
                        message: "Email already exists."
                    });
                }

                mm.executeQueryData('INSERT INTO ' + coOrdinatorMaster + ' SET ?', data, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        return res.status(400).json({
                            "code": 400,
                            "message": "Failed to save coOrdinatorMaster information..."
                        });
                    } else {
                        console.log(results);
                        return res.status(200).json({
                            "code": 200,
                            "message": "CoOrdinatorMaster information saved successfully...",
                        });
                    }
                });
            }
        });

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.status(500).json({
            message: "Something went wrong."
        });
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
        if (data[key] !== undefined && data[key] !== "") {
            setData += `${key} = ?, `;
            recordData.push(data[key]);
        }
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }

    try {
        let checkQuery = `SELECT MOBILE_NO, ALTERNATIVE_MOBILE_NO, EMAIL_ID FROM ${coOrdinatorMaster} WHERE `;
        let params = [data.MOBILE_NO, data.EMAIL_ID];

        const hasAltMobile = data.ALTERNATIVE_MOBILE_NO && data.ALTERNATIVE_MOBILE_NO.trim() !== "";
        let mainQuery = `(MOBILE_NO = ? OR EMAIL_ID = ?`
        if (hasAltMobile) {
            mainQuery += ` OR ALTERNATIVE_MOBILE_NO = ?)`;
            checkQuery += mainQuery;
            params.push(data.ALTERNATIVE_MOBILE_NO);
        } else {
            mainQuery += `)`
            checkQuery += mainQuery;
        }

        checkQuery += ` AND ID != ?`;
        params.push(criteria.ID);

        mm.executeQueryData(checkQuery, params, supportKey, (error, resultsCheck) => {
            if (error) {
                console.log(error);
                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                return res.send({
                    "code": 400,
                    "message": "Failed to validate mobile numbers."
                });
            } else {
                const mobileExists = resultsCheck.some(row =>
                    row.MOBILE_NO === data.MOBILE_NO || row.ALTERNATIVE_MOBILE_NO === data.MOBILE_NO
                );

                const altExists = hasAltMobile
                    ? resultsCheck.some(row =>
                        row.MOBILE_NO === data.ALTERNATIVE_MOBILE_NO || row.ALTERNATIVE_MOBILE_NO === data.ALTERNATIVE_MOBILE_NO
                    )
                    : false;

                const emailExists = resultsCheck.some(row => row.EMAIL_ID === data.EMAIL_ID);

                if (mobileExists && altExists && emailExists) {
                    return res.send({
                        code: 300,
                        message: "Mobile number, alternative mobile number and email already exist."
                    });
                } else if (mobileExists && altExists) {
                    return res.send({
                        code: 301,
                        message: "Mobile number and alternative mobile number already exist."
                    });
                } else if (mobileExists && emailExists) {
                    return res.send({
                        code: 302,
                        message: "Mobile number and email already exist."
                    });
                } else if (altExists && emailExists) {
                    return res.send({
                        code: 303,
                        message: "Alternative mobile number and email already exist."
                    });
                } else if (mobileExists) {
                    return res.send({
                        code: 304,
                        message: "Mobile number already exists."
                    });
                } else if (altExists) {
                    return res.send({
                        code: 305,
                        message: "Alternative mobile number already exists."
                    });
                } else if (emailExists) {
                    return res.send({
                        code: 306,
                        message: "Email already exists."
                    });
                }

                // If no conflicts, perform update
                const finalQuery = `UPDATE ${coOrdinatorMaster} SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' WHERE ID = ${criteria.ID}`;
                mm.executeQueryData(finalQuery, recordData, supportKey, (error, results) => {
                    if (error) {
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        console.log(error);
                        return res.send({
                            "code": 400,
                            "message": "Failed to update coOrdinatorMaster information."
                        });
                    } else {
                        return res.send({
                            "code": 200,
                            "message": "CoOrdinatorMaster information updated successfully...",
                        });
                    }
                });
            }
        });

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        return res.send({
            message: "Something went wrong."
        });
    }
}