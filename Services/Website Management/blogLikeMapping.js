const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require("async");

const applicationkey = process.env.APPLICATION_KEY;

var blogLikeMapping = "blog_like_mapping";
var viewBlogLikeMapping = "view_" + blogLikeMapping;

function reqData(req) {

    var data = {
        BLOG_ID: req.body.BLOG_ID,
        MEMBER_ID: req.body.MEMBER_ID,
        STATUS: req.body.STATUS ? '1' : '0',
        CLIENT_ID: req.body.CLIENT_ID,
        COMMENT_TEXT: req.body.COMMENT_TEXT
    }
    return data;
}

exports.validate = function () {
    return [
        body('BLOG_ID').isInt(),
        body('MEMBER_ID').isInt(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewBlogLikeMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get blogLikeMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewBlogLikeMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get blogLikeMapping information."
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
            mm.executeQueryData('INSERT INTO ' + blogLikeMapping + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to save Blog Comment information..."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "blogLikeMapping information saved successfully...",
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
            mm.executeQueryData(`UPDATE ` + blogLikeMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update blogLikeMapping information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "blogLikeMapping information updated successfully...",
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

exports.like = (req, res) => {
    var systemDate = mm.getSystemDate();
    var MEMBER_ID = req.body.MEMBER_ID
    var BLOG_ID = req.body.BLOG_ID
    var STATUS = req.body.STATUS
    var CLIENT_ID = req.body.CLIENT_ID
    var supportKey = req.headers['supportkey'];

    try {

        if (MEMBER_ID && MEMBER_ID != '' && BLOG_ID && BLOG_ID != '') {
            const connection = mm.openConnection();
            var query = 'SELECT * FROM blog_like_mapping WHERE BLOG_ID = ? and MEMBER_ID = ? AND STATUS=1;'
            mm.executeDML(query, [BLOG_ID, MEMBER_ID], supportKey, connection, (error, resultsLike) => {
                if (error) {
                    mm.rollbackConnection(connection)
                    console.log(error);
                    logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        code: 400,
                        message: "Failed to get post like information!",
                    });
                }
                else {
                    if (!resultsLike.length > 0) {
                        var query2 = 'INSERT INTO blog_like_mapping (MEMBER_ID , BLOG_ID, STATUS,CLIENT_ID) VALUES (?,?,?,?)'
                        mm.executeDML(query2, [MEMBER_ID, BLOG_ID, STATUS, CLIENT_ID], supportKey, connection, (error, results) => {
                            if (error) {
                                mm.rollbackConnection(connection)
                                console.log(error);
                                logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                res.status(400).json({
                                    code: 400,
                                    message: "Failed to save post like information!",
                                });
                            }
                            else {
                                var query3 = `select COUNT(*) LIKE_COUNT FROM blog_like_mapping where BLOG_ID = ? AND STATUS = 1`
                                mm.executeDML(query3, [BLOG_ID], supportKey, connection, (error, results123) => {
                                    if (error) {
                                        mm.rollbackConnection(connection)
                                        console.log(error);
                                        logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                        res.status(400).json({
                                            code: 400,
                                            message: "Failed to get like count information!",
                                        });
                                    }
                                    else {
                                        var like_count = results123[0].LIKE_COUNT
                                        var query4 = 'UPDATE blog_master SET LIKE_COUNT = ? WHERE ID = ?'
                                        mm.executeDML(query4, [like_count, BLOG_ID], supportKey, connection, (error, resultsLikes) => {
                                            if (error) {
                                                mm.rollbackConnection(connection)
                                                console.log(error);
                                                logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                                res.status(400).json({
                                                    code: 400,
                                                    message: "Failed to update like count information!",
                                                });
                                            }
                                            else {
                                                addMemberLogs(MEMBER_ID, "BLOG_LIKE", "Like blog post", "Success", null, BLOG_ID);
                                                mm.commitConnection(connection);
                                                res.status(200).json({
                                                    "code": 200,
                                                    "message": "Sucessfully  save like information...",
                                                    "LIKE_COUNT": like_count
                                                });

                                            }
                                        })
                                    }
                                })
                            }
                        })
                    }
                    else {
                        var query2 = 'UPDATE blog_like_mapping set STATUS = ? WHERE ID = ?'
                        mm.executeDML(query2, [STATUS, resultsLike[0].ID], supportKey, connection, (error, results) => {
                            if (error) {
                                mm.rollbackConnection(connection)
                                console.log(error);
                                logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                res.status(400).json({
                                    code: 400,
                                    message: "Failed to save post like mapping information!",
                                });
                            }
                            else {
                                var query3 = 'select COUNT(*) LIKE_COUNT FROM blog_like_mapping where BLOG_ID = ? AND STATUS =1'
                                mm.executeDML(query3, [BLOG_ID], supportKey, connection, (error, results123) => {
                                    if (error) {
                                        mm.rollbackConnection(connection)
                                        console.log(error);
                                        logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                        res.status(400).json({
                                            code: 400,
                                            message: "Failed to get like count information!",
                                        });
                                    }
                                    else {
                                        var like_count = results123[0].LIKE_COUNT
                                        var query4 = 'UPDATE blog_master SET LIKE_COUNT = ? WHERE ID = ?'
                                        mm.executeDML(query4, [like_count, BLOG_ID], supportKey, connection, (error, resultsLikes) => {
                                            if (error) {
                                                mm.rollbackConnection(connection)
                                                console.log(error);
                                                logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                                res.status(400).json({
                                                    code: 400,
                                                    message: "Failed to update like count information!",
                                                });
                                            }
                                            else {
                                                addMemberLogs(MEMBER_ID, "BLOG_LIKE", "Updated blog like", "Success", null, BLOG_ID);
                                                mm.commitConnection(connection);
                                                res.status(200).json({
                                                    "code": 200,
                                                    "message": "Sucessfully  save like information...",
                                                    "LIKE_COUNT": like_count
                                                });
                                            }
                                        })
                                    }
                                })
                            }
                        })
                    }
                }
            })
        } else {
            res.status(400).json({
                code: 400,
                message: "MEMBER_ID, BLOG_ID Parameter Missing",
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


function addMemberLogs(MEMBER_ID, ACTION_TYPE, ACTION_DETAIL, ACTION_STATUS, FAILURE_REASON, BLOG_ID) {
    var systemDate = mm.getSystemDate();
    var data = {
        MEMBER_ID: MEMBER_ID,
        ACTION_TYPE: ACTION_TYPE,
        ACTION_DETAIL: ACTION_DETAIL,
        ACTION_STATUS: ACTION_STATUS,
        CREATED_AT: systemDate,
        FAILURE_REASON: FAILURE_REASON,
        CLIENT_ID: 1,
        BLOG_ID: BLOG_ID
    };
    mm.executeQueryData('INSERT INTO member_action_logs SET ?', data, '123456789', (error, results) => {
        if (error) {
            console.log("Error adding member logs:", error);
        } else {
            console.log("Member logs added successfully.");
        }
    });
}