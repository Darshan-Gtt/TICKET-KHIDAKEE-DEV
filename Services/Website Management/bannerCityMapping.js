const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require("async");

const applicationkey = process.env.APPLICATION_KEY;

var bannerCityMapping = "banner_city_mapping";
var viewBannerCityMapping = "view_" + bannerCityMapping;

function reqData(req) {

    var data = {
        BANNER_ID: req.body.BANNER_ID,
        CITY_ID: req.body.CITY_ID,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
    }
    return data;
}

exports.validate = function () {
    return [
        body('BANNER_ID').isInt(),
        body('CITY_ID').isInt(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewBannerCityMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bannerCityMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewBannerCityMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bannerCityMapping information."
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
            mm.executeQueryData('INSERT INTO ' + bannerCityMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save banner information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "bannerCityMapping information saved successfully...",
                    });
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
            mm.executeQueryData(`UPDATE ` + bannerCityMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update bannerCityMapping information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "bannerCityMapping information updated successfully...",
                    });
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

exports.mapCity = (req, res) => {
    var BANNER_ID = req.body.BANNER_ID;
    var STATUS = req.body.STATUS;
    var IS_ACTIVE = STATUS == 'M' ? '1' : '0';
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        if (BANNER_ID && data) {
            const connection = mm.openConnection()
            async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
                mm.executeDML(`select * from banner_city_mapping where CITY_ID=? and BANNER_ID=?`, [roleDetailsItem.CITY_ID, BANNER_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                    if (error) {
                        console.log(error);
                        inner_callback(error);
                    } else {

                        if (resultsIsDataPresent.length > 0) {
                            mm.executeDML(`update banner_city_mapping set IS_ACTIVE = ? ,STATUS = ? where  ID = ?`, [IS_ACTIVE, STATUS, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        } else {
                            mm.executeDML('INSERT INTO banner_city_mapping (BANNER_ID,CITY_ID,IS_ACTIVE,STATUS,CLIENT_ID) VALUES (?,?,?,?,?)', [BANNER_ID, roleDetailsItem.CITY_ID, IS_ACTIVE, STATUS, 1], supportKey, connection, (error, resultsInsert) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        }
                    }
                });
            }, function subCb(error) {
                if (error) {
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to Insert bannerCityMapping information..."
                    });
                } else {
                    mm.commitConnection(connection);
                    res.send({
                        "code": 200,
                        "message": "New bannerCityMapping Successfully added",
                    });
                }
            });
        } else {
            res.send({
                "code": 300,
                "message": "provide banner_id and data"
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMapCity = (req, res) => {
    var BANNER_ID = req.body.BANNER_ID;
    var data = req.body.data;
    var supportKey = req.headers['supportkey'];
    try {
        if (BANNER_ID && data) {
            const connection = mm.openConnection()
            async.eachSeries(data, function iteratorOverElems(roleDetailsItem, inner_callback) {
                mm.executeDML(`select * from banner_city_mapping where CITY_ID=? AND BANNER_ID=?`, [roleDetailsItem.CITY_ID, BANNER_ID], supportKey, connection, (error, resultsIsDataPresent) => {
                    if (error) {
                        console.log(error);
                        inner_callback(error);
                    } else {
                        if (resultsIsDataPresent.length > 0) {
                            mm.executeDML(`update banner_city_mapping set STATUS = ?,IS_ACTIVE=? where  ID = ?`, ["M", roleDetailsItem.IS_ACTIVE, resultsIsDataPresent[0].ID], supportKey, connection, (error, resultsUpdate) => {
                                if (error) {
                                    console.log("error", error);
                                    inner_callback(error);
                                } else {
                                    inner_callback(null);
                                }
                            });
                        } else {
                            inner_callback(null);
                        }
                    }
                });
            }, function subCb(error) {
                if (error) {
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to Insert bannerCityMapping information..."
                    });
                } else {
                    mm.commitConnection(connection);
                    res.send({
                        "code": 200,
                        "message": "bannerCityMapping unmapped successfully",
                    });
                }
            });
        } else {
            res.send({
                "code": 300,
                "message": "provide BANNER_ID and data"
            });
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.unMappedCities = (req, res) => {
    var supportKey = req.headers['supportkey'];
    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';
    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
    var BANNER_ID = req.body.BANNER_ID;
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
        if (IS_FILTER_WRONG == "0" && BANNER_ID) {
            mm.executeQuery(`select count(*) as cnt from city_master p where 1 AND ID NOT IN (select CITY_ID from banner_city_mapping where BANNER_ID = ${BANNER_ID})` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).send({
                        "code": 400,
                        "message": "Failed to get group count.",
                    });
                }
                else {
                    mm.executeQuery(`select * from city_master p where 1 AND ID NOT IN (select CITY_ID from banner_city_mapping where BANNER_ID = ${BANNER_ID})` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).send({
                                "code": 400,
                                "message": "Failed to get group information."
                            });
                        }
                        else {
                            res.status(200).send({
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
            res.status(400).send({
                code: 400,
                message: "Invalid filter parameter..."
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
        res.status(500).send({
            "code": 500,
            "message": "Something went wrong."
        });
    }
}

exports.getCityBanners = (req, res) => {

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
            mm.executeQuery(`select count(*) as cnt from ${viewBannerCityMapping} where 1 AND STATUS = 'M' AND IS_ACTIVE = 1 and BANNER_STATUS = 1 ` + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get bannerCityMapping count.",
                    });
                }
                else {
                    mm.executeQuery(`select * from ${viewBannerCityMapping} where 1 AND STATUS = 'M' AND IS_ACTIVE = 1 and BANNER_STATUS = 1 ` + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get bannerCityMapping information."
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