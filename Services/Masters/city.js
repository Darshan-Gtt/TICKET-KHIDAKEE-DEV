const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;
const apikey = process.env.API_KEY;

var cityMaster = "city_master";
var viewCityMaster = "view_" + cityMaster;

function reqData12(req) {

    var data = {
        NAME: req.body.NAME,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        CLIENT_ID: req.body.CLIENT_ID,
        IS_POPULAR: req.body.IS_POPULAR ? '1' : '0',
        ICON: req.body.ICON
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME', ' parameter missing').exists(),
        body('SEQUENCE_NUMBER').isInt(),
        body('ID').optional(),
    ]
}

exports.get12 = (req, res) => {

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
        if (IS_FILTER_WRONG == '0') {
            mm.executeQuery('select count(*) as cnt from ' + viewCityMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get citymaster count.",
                    });
                }
                else {
                    mm.executeQuery('select ICON,ID,IS_POPULAR,NAME,SEQUENCE_NUMBER,STATUS from ' + viewCityMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get citymaster information."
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
                code:400,
                message: "Invalid filter parameter.",
            });
        }

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}



function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        STATUS: req.body.STATUS ? '1' : '0',
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        CLIENT_ID: req.body.CLIENT_ID,
        IS_POPULAR: req.body.IS_POPULAR ? '1' : '0',
        ICON: req.body.ICON,
        STATE_ID: req.body.STATE_ID,
        DISTRICT_ID: req.body.DISTRICT_ID
    }
    return data;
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
        if (IS_FILTER_WRONG == '0') {
            mm.executeQuery('select count(*) as cnt from ' + viewCityMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get citymaster count.",
                    });
                }
                else {
                    mm.executeQuery('select ICON,ID,IS_POPULAR,NAME,SEQUENCE_NUMBER,STATUS,STATE_ID,DISTRICT_ID,STATE_NAME,DISTRICT_NAME from ' + viewCityMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get citymaster information."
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
                code:400,
                message: "Invalid filter parameter.",
            });
        }

    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}


//modified by ujef 04-06-2025   (check city name already exists or not)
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
            const checkQuery = ` SELECT * FROM ${cityMaster} WHERE LOWER(NAME) = LOWER(?) OR SEQUENCE_NUMBER=?`;
            mm.executeQueryData(checkQuery, [data.NAME, data.SEQUENCE_NUMBER], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save citymaster information..."
                    });
                }
                else {
                    if (resultsCheck.length > 0) {
                        const nameExists = resultsCheck.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = resultsCheck.some(r => r.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "City name and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "City name already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData('INSERT INTO ' + cityMaster + ' SET ?', data, supportKey, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save citymaster information..."
                                });
                            }
                            else {
                                res.send({
                                    "code": 200,
                                    "message": "Citymaster information saved successfully...",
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
                "message": "Something went wrong"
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
    } else {
        try {
            const checkQuery = `SELECT * FROM ${cityMaster} WHERE (LOWER(NAME) = LOWER(?) OR SEQUENCE_NUMBER = ? )AND ID != ?`;
            mm.executeQueryData(checkQuery, [data.NAME, data.SEQUENCE_NUMBER, criteria.ID], supportKey, (err, checkResults) => {
                if (err) {
                    console.log(err);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(err), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to validate city name..."
                    });

                } else {

                    if (checkResults.length > 0) {
                        const nameExists = checkResults.some(r => r.NAME.toLowerCase() === data.NAME.toLowerCase());
                        const seqExists = checkResults.some(r => r.SEQUENCE_NUMBER == data.SEQUENCE_NUMBER);

                        if (nameExists && seqExists) {
                            res.send({ code: 302, message: "City name and sequence number already exist." });
                        } else if (nameExists) {
                            res.send({ code: 301, message: "City name already exists." });
                        } else if (seqExists) {
                            res.send({ code: 300, message: "Sequence number already exists." });
                        }
                    } else {
                        mm.executeQueryData(`UPDATE ` + cityMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                            if (error) {
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                console.log(error);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to update citymaster information."
                                });
                            } else {
                                res.send({
                                    "code": 200,
                                    "message": "Citymaster information updated successfully...",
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

exports.getCities = (req, res) => {

    var API = req.headers['api_key']
    var supportKey = req.headers['supportkey'];
    try {
        if (API) {
            var Query = 'SELECT * FROM view_city_master WHERE 1 order by id asc'
            mm.executeQuery(Query, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get citymaster count.",
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "Success",
                        "data": results1
                    })
                }
            })
        } else {
            res.send({
                "code": 400,
                "Message": "api key missing....!!",
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}

exports.getDrama = (req, res) => {

    var API = req.headers['api_key']
    var CITY_ID = req.body.city_id
    var supportKey = req.headers['supportkey'];

    try {
        if (!API == '' || !API == null || !API == undefined) {
            if (API === apikey) {
                var Query = `SELECT * FROM VIEW_DRAMA_MASTER WHERE CITY_ID = ? AND FROM_DATE >= CURRENT_DATE AND CURRENT_DATE < TO_DATE AND STATUS = 1 order by id ASC LIMIT 0,10`
                mm.executeQueryData(Query, [CITY_ID], supportKey, (error, results1) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to get citymaster count.",
                        });
                    }
                    else {
                        if (results1.length > 0) {
                            res.send({
                                "code": 200,
                                "message": "Success",
                                "count": results1.length,
                                "data": results1
                            })
                        } else {
                            res.send({
                                "code": 300,
                                "message": "No upcoming details found."
                            })
                        }
                    }
                })
            } else {
                res.send({
                    "code": 400,
                    "Message": "Access denied",
                    "Data": "Access denied, due to invalid api key."
                })
            }
        } else {
            res.send({
                "code": 400,
                "Message": "api key missing....!!",
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}

exports.getShowlist = (req, res) => {

    var API = req.headers['api_key']
    var CITY_ID = req.body.city_id
    var DRAMA_ID = req.body.drama_id
    var supportKey = req.headers['supportkey'];

    try {
        if (!API == '' || !API == null || !API == undefined) {
            if (API === apikey) {
                var Query1 = 'SELECT * FROM VIEW_DRAMA_MASTER WHERE ID = ? AND CITY_ID = ?'
                mm.executeQueryData(Query1, [DRAMA_ID, CITY_ID], supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to get citymaster count.",
                        });
                    }
                    else {
                        if (results.length > 0) {
                            var Query2 = `SELECT * FROM VIEW_SHOW_MASTER WHERE CITY_ID = ? AND DRAMA_ID = ? AND AVAILABLE_SEATS > 0 order by id desc`
                            mm.executeQueryData(Query2, [CITY_ID, DRAMA_ID], supportKey, (error, results1) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to get citymaster count.",
                                    });
                                }
                                else {
                                    if (results1.length > 0) {
                                        res.send({
                                            "code": 200,
                                            "message": "Success",
                                            "data": results1
                                        })
                                    } else {
                                        res.send({
                                            "code": 500,
                                            "message": "No Show found for selected drama."
                                        })
                                    }
                                }
                            })
                        } else {
                            res.send({
                                "code": 300,
                                "message": "Invalid Input",
                                "Data": "Invalid combination of city and drama."
                            })
                        }
                    }
                })
            } else {
                res.send({
                    "code": 400,
                    "Message": "Access denied",
                    "Data": "Access denied, due to invalid api key."
                })
            }
        } else {
            res.send({
                "code": 400,
                "Message": "api key missing....!!",
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }

}

exports.getSeatLayout = (req, res) => {

    var API = req.headers['api_key']
    var CITY_ID = req.body.city_id
    var DRAMA_ID = req.body.drama_id
    var SHOW_ID = req.body.show_id
    var supportKey = req.headers['supportkey'];

    try {
        if (!API == '' || !API == null || !API == undefined) {
            if (API === apikey) {
                var Query1 = 'SELECT SHOW_ID, ROW_NAME, SEAT_NUMBER, STATUS, BOOKING_ID,AMOUNT FROM VIEW_show_Seat_booking_details WHERE 1 AND SHOW_ID = ?'
                mm.executeQueryData(Query1, [SHOW_ID, SHOW_ID], supportKey, (error, results1) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to get citymaster count.",
                        });
                    }
                    else {
                        var Query2 = "SELECT AVAILABLE_SEATS from show_master where ID = ? AND BOOKING_STATUS = 'S'"
                        mm.executeQueryData(Query2, [SHOW_ID], supportKey, (error, results2) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to get citymaster count.",
                                });
                            } else {
                                if (results2.length > 0) {
                                    res.send({
                                        "code": 200,
                                        "message": "Success",
                                        "data": results1
                                    })
                                } else {
                                    res.send({
                                        "code": 300,
                                        "message": "Booking Not Yet Started",
                                    })
                                }
                            }
                        })
                    }
                })
            } else {
                res.send({
                    "code": 400,
                    "Message": "Access denied",
                    "Data": "Access denied, due to invalid api key."
                })
            }
        } else {
            res.send({
                "code": 400,
                "Message": "api key missing....!!",
            })
        }
    } catch (error) {
        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
        console.log(error);
    }
}