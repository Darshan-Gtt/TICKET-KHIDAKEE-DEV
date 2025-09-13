const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const eventCastMapping = require("../../models/eventCastMapping");
const mongoose = require('mongoose');


const applicationkey = process.env.APPLICATION_KEY;

var castMaster = "cast_master";
var viewCastMaster = "view_" + castMaster;

function reqData(req) {

    var data = {
        NAME: req.body.NAME,
        PROFILE_IMAGE: req.body.PROFILE_IMAGE,
        DOB: req.body.DOB,
        NICKNAME: req.body.NICKNAME,
        BIRTHPLACE: req.body.BIRTHPLACE,
        DESCRIPTION: req.body.DESCRIPTION,
        SEQUENCE_NUMBER: req.body.SEQUENCE_NUMBER,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        TYPE: req.body.TYPE,
        FACEBOOK_URL: req.body.FACEBOOK_URL,
        INSTA_URL: req.body.INSTA_URL,
        TWITTER_URL: req.body.TWITTER_URL,
        YOUTUBE_URL: req.body.YOUTUBE_URL,
        FAMILY_DETAILS: req.body.FAMILY_DETAILS,
        ROLES: req.body.ROLES
    }
    return data;
}

exports.validate = function () {
    return [
        body('NAME').optional(),
        body('PROFILE_IMAGE').optional(),
        body('DOB').optional(),
        body('NICKNAME').optional(),
        body('BIRTHPLACE').optional(),
        body('DESCRIPTION').optional(),
        body('SEQUENCE_NUMBER').isInt().optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewCastMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get casts count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewCastMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get cast information."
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
            mm.executeQueryData('INSERT INTO ' + castMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save cast information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "Cast information saved successfully...",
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
            mm.executeQueryData(`UPDATE ` + castMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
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
        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                message: "Something went wrong."
            });
        }
    }
}

exports.addCast1 = (req, res) => {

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


            if (data.FAMILY_DETAILS) {
                data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
            }

            const connection = mm.openConnection();
            const query = `select * from ${castMaster} where SEQUENCE_NUMBER=?`;

            mm.executeDML(query, [data.SEQUENCE_NUMBER], supportKey, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save cast information..."
                    });
                } else {
                    if (resultsCheck.length > 0) {
                        res.send({
                            "code": 300,
                            "message": "Sequence number already exists..."
                        });
                    } else {
                        mm.executeDML('INSERT INTO ' + castMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save cast information..."
                                });
                            }
                            else {
                                if (results.insertId) {
                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    });

                                    let globalType = "";


                                    globalType = "Casts";


                                    mm.executeDML('INSERT INTO GLOBAL_SEARCH_DATA(GLOBAL_ID, GLOBAL_TYPE, GLOBAL_TITLE, GLOBAL_SEARCH) VALUES(?,?,?,?)', [results.insertId, globalType, data.NAME, globalSearchJson], supportKey, connection, (error, results) => {
                                        if (error) {
                                            console.log(error);
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save cast information..."
                                            });
                                        } else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information saved successfully...",
                                            });
                                        }
                                    })
                                } else {
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": " insert operation failed.."
                                    });
                                }
                            }
                        });
                    }
                }
            })

        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                message: "Something went wrong."
            });
        }
    }
}

exports.updateCast1 = (req, res) => {

    const errors = validationResult(req);
    var data = reqData(req);
    if (data.FAMILY_DETAILS) {
        data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
    }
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
            if (criteria.ID) {

                const connection = mm.openConnection();
                const query = `select * from ${castMaster} where SEQUENCE_NUMBER=?`;

                mm.executeDML(query, [data.SEQUENCE_NUMBER], supportKey, (error, resultsCheck) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save cast information..."
                        });
                    } else {
                        if (resultsCheck.length > 0) {
                            res.send({
                                "code": 300,
                                "message": "Sequence number already exists..."
                            });
                        }
                        else {
                            mm.executeDML(`UPDATE ` + castMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, castUpdate) => {
                                if (error) {
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    console.log(error);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to update cast information."
                                    });
                                }
                                else {

                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    })

                                    mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_TITLE = ?, GLOBAL_SEARCH = ? where GLOBAL_ID = ? AND GLOBAL_TYPE = 'Casts' `, [data.NAME, globalSearchJson, String(criteria.ID)], supportKey, connection, (error, globalUpdate) => {
                                        if (error) {
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            console.log(error);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to update cast information."
                                            });
                                        } else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information updated successfully...",
                                            });
                                        }
                                    })
                                }
                            });
                        }
                    }
                });
            } else {
                res.send({
                    "code": 404,
                    "message": "ID Not Found...",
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
}

exports.getCast = async (req, res) => {
    const pageIndex = req.body.pageIndex || '';
    const pageSize = req.body.pageSize || '';
    let start = 0;
    let end = 0;

    if (pageIndex && pageSize) {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
    }

    const sortKey = req.body.sortKey || 'ID';
    const sortValue = req.body.sortValue || 'DESC';
    const filter = req.body.filter || '';
    const IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '') {
        criteria = filter + " ORDER BY " + sortKey + " " + sortValue;
    } else {
        criteria = filter + " ORDER BY " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;
    }

    const countCriteria = filter;
    const supportKey = req.headers['supportkey'];

    try {
        if (IS_FILTER_WRONG === "0") {
            // First query to get the count of casts
            const countResult = await new Promise((resolve, reject) => {
                mm.executeQuery(`SELECT count(*) as cnt FROM ${viewCastMaster} WHERE 1 ${countCriteria}`, supportKey, (error, results1) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(results1);
                    }
                });
            });

            // Second query to get cast information with matching EVENT_ID
            const castResult = await new Promise((resolve, reject) => {
                mm.executeQuery(`SELECT * FROM ${viewCastMaster} WHERE 1 ${criteria}`, supportKey, (error, results) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(results);
                    }
                });
            });

            // Get all CAST_IDs from castResult
            const castIds = castResult.map(cast => cast.ID);

            // Query eventCastMapping to get matching EVENT_IDs for each CAST_ID
            const eventMappings = await eventCastMapping.find({ CAST_ID: { $in: castIds } })
                .select('EVENT_ID CAST_ID')
                .exec();

            // Log event mappings before attaching to cast (useful for debugging)
            console.log('Event Mappings:', eventMappings);

            // Attach multiple EVENT_IDs to the respective cast
            const updatedResults = castResult.map(cast => {
                let castIdString = cast.ID.toString();  // Ensure it's a string

                // Find all matching event mappings for the current cast
                const matchingEvents = eventMappings.filter(event => event.CAST_ID === castIdString);

                if (matchingEvents.length > 0) {
                    // Extract the list of EVENT_IDs for the current CAST_ID
                    cast.EVENT_IDs = matchingEvents.map(event => event.EVENT_ID);
                } else {
                    cast.EVENT_IDs = [];  // No matching events, so set an empty array
                }

                return cast;
            });

            // Log the data to check if the CAST_ID is correctly matched and multiple EVENT_IDs are attached
            console.log('Cast Result:', castResult);
            console.log('Updated Results with Multiple Events:', updatedResults);

            // Send the response with updated cast data and count
            return res.send({
                "code": 200,
                "message": "success",
                "count": countResult[0].cnt,
                "data": updatedResults
            });
        } else {
            return res.send({
                "message": "Invalid filter parameter."
            });
        }
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        return res.send({
            "message": "Something went wrong."
        });
    }
};
//case sensitive
exports.addCast = (req, res) => {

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


            if (data.FAMILY_DETAILS) {
                data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
            }

            const connection = mm.openConnection();
            const query = `select * from ${castMaster} where SEQUENCE_NUMBER=?`;

            mm.executeDML(query, [data.SEQUENCE_NUMBER], supportKey, connection, (error, resultsCheck) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save cast information..."
                    });
                } else {
                    if (resultsCheck.length > 0) {
                        res.send({
                            "code": 300,
                            "message": "Sequence number already exists..."
                        });
                    } else {
                        mm.executeDML('INSERT INTO ' + castMaster + ' SET ?', data, supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                mm.rollbackConnection(connection);
                                res.send({
                                    "code": 400,
                                    "message": "Failed to save cast information..."
                                });
                            }
                            else {
                                if (results.insertId) {
                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    });

                                    let globalType = "";


                                    globalType = "Casts";


                                    mm.executeDML('INSERT INTO global_search_data(GLOBAL_ID, GLOBAL_TYPE, GLOBAL_TITLE, GLOBAL_SEARCH) VALUES(?,?,?,?)', [results.insertId, globalType, data.NAME, globalSearchJson], supportKey, connection, (error, results) => {
                                        if (error) {
                                            console.log(error);
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to save cast information..."
                                            });
                                        } else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information saved successfully...",
                                            });
                                        }
                                    })
                                } else {
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": " insert operation failed.."
                                    });
                                }
                            }
                        });
                    }
                }
            })

        } catch (error) {
            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
            console.log(error);
            res.send({
                message: "Something went wrong."
            });
        }
    }
}

exports.updateCast111 = (req, res) => {

    const errors = validationResult(req);
    var data = reqData(req);
    if (data.FAMILY_DETAILS) {
        data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
    }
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
            if (criteria.ID) {

                const connection = mm.openConnection();
                const query = `select * from ${castMaster} where SEQUENCE_NUMBER=? AND ID != ?`;

                mm.executeDML(query, [data.SEQUENCE_NUMBER, criteria.ID], supportKey,connection, (error, resultsCheck) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save cast information..."
                        });
                    } else {
                        if (resultsCheck.length > 0) {
                            res.send({
                                "code": 300,
                                "message": "Sequence number already exists..."
                            });
                        }
                        else {
                            mm.executeDML(`UPDATE ` + castMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, castUpdate) => {
                                if (error) {
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    console.log(error);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to update cast information."
                                    });
                                }
                                else {

                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    })

                                    mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_TITLE = ?, GLOBAL_SEARCH = ? where GLOBAL_ID = ? AND GLOBAL_TYPE = 'Casts' `, [data.NAME, globalSearchJson, String(criteria.ID)], supportKey, connection, (error, globalUpdate) => {
                                        if (error) {
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            console.log(error);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to update cast information."
                                            });
                                        } else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information updated successfully...",
                                            });
                                        }
                                    })
                                }
                            });
                        }
                    }
                });
            } else {
                res.send({
                    "code": 404,
                    "message": "ID Not Found...",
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
}


exports.updateCast211 = (req, res) => {

    const errors = validationResult(req);
    var data = reqData(req);
    if (data.FAMILY_DETAILS) {
        data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
    }
    var supportKey = req.headers['supportkey'];

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        setData += `${key} = ?, `;
        recordData.push(data[key] !== undefined ? data[key] : null); 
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
            if (criteria.ID) {

                const connection = mm.openConnection();
                const query = `select * from ${castMaster} where SEQUENCE_NUMBER=? AND ID != ?`;

                mm.executeDML(query, [data.SEQUENCE_NUMBER, criteria.ID], supportKey, connection, (error, resultsCheck) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save cast information..."
                        });
                    } else {
                        if (resultsCheck.length > 0) {
                            res.send({
                                "code": 300,
                                "message": "Sequence number already exists..."
                            });
                        }
                        else {
                            mm.executeDML(`UPDATE ` + castMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, castUpdate) => {
                                if (error) {
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    console.log(error);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to update cast information."
                                    });
                                }
                                else {

                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    })

                                    mm.executeDML(`UPDATE GLOBAL_SEARCH_DATA SET GLOBAL_TITLE = ?, GLOBAL_SEARCH = ? where GLOBAL_ID = ? AND GLOBAL_TYPE = 'Casts' `, [data.NAME, globalSearchJson, String(criteria.ID)], supportKey, connection, (error, globalUpdate) => {
                                        if (error) {
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            console.log(error);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to update cast information."
                                            });
                                        } else {
                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information updated successfully...",
                                            });
                                        }
                                    })
                                }
                            });
                        }
                    }
                });
            } else {
                res.send({
                    "code": 404,
                    "message": "ID Not Found...",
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
}


exports.updateCast = (req, res) => {

    const errors = validationResult(req);
    var data = reqData(req);
    if (data.FAMILY_DETAILS) {
        data.FAMILY_DETAILS = JSON.stringify(data.FAMILY_DETAILS);
    }
    var supportKey = req.headers['supportkey'];

    var criteria = {
        ID: req.body.ID,
    };

    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];

    Object.keys(data).forEach(key => {
        setData += `${key} = ?, `;
        recordData.push(data[key] !== undefined ? data[key] : null);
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
            if (criteria.ID) {

                const connection = mm.openConnection();
                const query = `select * from ${castMaster} where SEQUENCE_NUMBER=? AND ID != ?`;

                mm.executeDML(query, [data.SEQUENCE_NUMBER, criteria.ID], supportKey, connection, (error, resultsCheck) => {
                    if (error) {
                        console.log(error);
                        logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                        res.send({
                            "code": 400,
                            "message": "Failed to save cast information..."
                        });
                    } else {
                        if (resultsCheck.length > 0) {
                            res.send({
                                "code": 300,
                                "message": "Sequence number already exists..."
                            });
                        }
                        else {
                            mm.executeDML(`UPDATE ` + castMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, connection, (error, castUpdate) => {
                                if (error) {
                                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                    console.log(error);
                                    mm.rollbackConnection(connection);
                                    res.send({
                                        "code": 400,
                                        "message": "Failed to update cast information."
                                    });
                                }
                                else {

                                    const globalSearchJson = JSON.stringify({
                                        NAME: data.NAME,
                                        PROFILE_IMAGE: data.PROFILE_IMAGE,
                                        DOB: data.DOB,
                                        NICKNAME: data.NICKNAME,
                                        BIRTHPLACE: data.BIRTHPLACE,
                                        TYPE: data.TYPE,
                                        DESCRIPTION: data.DESCRIPTION,
                                    })

                                    mm.executeDML(`UPDATE global_search_data SET GLOBAL_TITLE = ?, GLOBAL_SEARCH = ? where GLOBAL_ID = ? AND GLOBAL_TYPE = 'Casts' `, [data.NAME, globalSearchJson, String(criteria.ID)], supportKey, connection, async (error, globalUpdate) => {
                                        if (error) {
                                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                                            console.log(error);
                                            mm.rollbackConnection(connection);
                                            res.send({
                                                "code": 400,
                                                "message": "Failed to update cast information."
                                            });
                                        } else {
                                            // 🔽 Update Mongoose eventCastMapping collection here
                                            const updated = await eventCastMapping.updateMany(
                                                { CAST_ID: String(criteria.ID) },
                                                {
                                                    $set: {
                                                        CAST_NAME: data.NAME,
                                                        CAST_PHOTO: data.PROFILE_IMAGE
                                                    }
                                                }
                                            );

                                            mm.commitConnection(connection);
                                            res.send({
                                                "code": 200,
                                                "message": "Cast information updated successfully...",
                                                updatedCastMappings: updated.modifiedCount || 0
                                            });
                                        }
                                    })
                                }
                            });
                        }
                    }
                });
            } else {
                res.send({
                    "code": 404,
                    "message": "ID Not Found...",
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
}