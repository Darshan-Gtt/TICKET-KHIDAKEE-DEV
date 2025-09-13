const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");
const async = require("async");

const applicationkey = process.env.APPLICATION_KEY;

var blogCommentMapping = "blog_comment_mapping";
var viewBlogCommentMapping = "view_" + blogCommentMapping;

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
            mm.executeQuery('select count(*) as cnt from ' + viewBlogCommentMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get blogCommentMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewBlogCommentMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get blogCommentMapping information."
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
            mm.executeQueryData('INSERT INTO ' + blogCommentMapping + ' SET ?', data, supportKey, (error, results) => {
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
                        "message": "blogCommentMapping information saved successfully...",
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
            mm.executeQueryData(`UPDATE ` + blogCommentMapping + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.send({
                        "code": 400,
                        "message": "Failed to update blogCommentMapping information."
                    });
                }
                else {
                    res.send({
                        "code": 200,
                        "message": "blogCommentMapping information updated successfully...",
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

exports.comment11 = (req, res) => {
    var systemDate = mm.getSystemDate();
    var MEMBER_ID = req.body.MEMBER_ID
    var BLOG_ID = req.body.BLOG_ID
    var COMMENT_TEXT = req.body.COMMENT_TEXT
    var STATUS = req.body.STATUS
    var CLIENT_ID = req.body.CLIENT_ID
    var supportKey = req.headers['supportkey'];

    try {
        var connection = mm.openConnection();
        if (MEMBER_ID && MEMBER_ID != '' && BLOG_ID && BLOG_ID != '' && COMMENT_TEXT && COMMENT_TEXT != '' && STATUS && STATUS != '' && CLIENT_ID && CLIENT_ID != '') {
            mm.executeDML('INSERT INTO blog_comment_mapping (MEMBER_ID, BLOG_ID, COMMENT_TEXT, COMMENT_CREATED_DATETIME, STATUS, CLIENT_ID,IS_COMMENT_DELETE,IS_VISIBLE) VALUES (?,?,?,?,?,?,?,?)', [MEMBER_ID, BLOG_ID, COMMENT_TEXT, systemDate, STATUS, CLIENT_ID, 0, 1], supportKey, connection, (error, resultsComment) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection);
                    res.send({
                        code: 400,
                        message: "Failed to save post comment information!",
                    });
                }
                else {
                    mm.executeDML('select count(*)COMMENT_COUNT  FROM blog_comment_mapping where BLOG_ID = ? AND IS_COMMENT_DELETE=0 AND IS_VISIBLE=1', [BLOG_ID], supportKey, connection, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                            mm.rollbackConnection(connection)
                            res.send({
                                code: 400,
                                message: "Failed to get comment count information!",
                            });
                        } else {
                            mm.executeDML('UPDATE blog_master SET COMMENT_COUNT = ?,CREATED_MODIFIED_DATE=? where ID = ?', [results[0].COMMENT_COUNT, systemDate, BLOG_ID], supportKey, connection, (error, resultsLikes) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection)
                                    res.send({
                                        code: 400,
                                        message: "Failed to update comment information!",
                                    });
                                } else {
                                    addMemberLogs(MEMBER_ID, "blog comment", "Added Blog Comment", "Success", null, BLOG_ID);
                                    mm.commitConnection(connection)
                                    res.send({
                                        "code": 200,
                                        "message": "Successfully to save comment information..."
                                    });
                                }
                            })
                        }
                    })
                }
            })
        } else {
            res.send({
                code: 400,
                message: "MEMBER_ID, BLOG_ID, COMMENT_TEXT ,STATUS and CLIENT_ID Parameter Missing",
            });
        }
    } catch (error) {
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}

exports.getBlogCommentData = (req, res) => {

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
            mm.executeQuery('select count(*) as cnt from ' + viewBlogCommentMapping + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.send({
                        "code": 400,
                        "message": "Failed to get blogCommentMapping count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewBlogCommentMapping + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.send({
                                "code": 400,
                                "message": "Failed to get blogCommentMapping information."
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

exports.commentAction = (req, res) => {
    var systemDate = mm.getSystemDate();
    var DATA = req.body.DATA
    var supportKey = req.headers['supportkey'];

    try {
        var connection = mm.openConnection();
        if (DATA) {
            async.eachSeries(DATA, function iteratorOverElems(element, callback) {
                mm.executeDML('UPDATE blog_comment_mapping SET IS_VISIBLE=? WHERE ID=?', [element.IS_VISIBLE, element.ID], supportKey, connection, (error, resultsComment) => {
                    if (error) {
                        console.log(error);
                        callback(error)
                    }
                    else {
                        mm.executeDML('select count(*)COMMENT_COUNT  FROM blog_comment_mapping where BLOG_ID = ? AND IS_COMMENT_DELETE=0 AND IS_VISIBLE=1', [element.BLOG_ID], supportKey, connection, (error, results) => {
                            if (error) {
                                console.log(error);
                                callback(error)

                            } else {
                                mm.executeDML('UPDATE blog_master SET COMMENT_COUNT = ?,CREATED_MODIFIED_DATE=? where ID = ?', [results[0].COMMENT_COUNT, systemDate, element.BLOG_ID], supportKey, connection, (error, resultsLikes) => {
                                    if (error) {
                                        console.log(error);
                                        callback(error)

                                    } else {
                                        callback(null)
                                    }
                                })
                            }
                        })
                    }
                })
            }, function subCb(error) {
                if (error) {
                    mm.rollbackConnection(connection);
                    res.send({
                        "code": 400,
                        "message": "Failed to save commment information"
                    });
                } else {
                    mm.commitConnection(connection)
                    res.send({
                        "code": 200,
                        "message": "Successfully to save comment information."
                    });
                }
            });

        } else {
            res.send({
                code: 400,
                message: "Data Parameter Missing",
            });
        }
    } catch (error) {
        console.log(error);
        res.send({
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


exports.comment = (req, res) => {
    var systemDate = mm.getSystemDate();
    var MEMBER_ID = req.body.MEMBER_ID
    var BLOG_ID = req.body.BLOG_ID
    var COMMENT_TEXT = req.body.COMMENT_TEXT
    var STATUS = req.body.STATUS;
    var CLIENT_ID = req.body.CLIENT_ID
    var supportKey = req.headers['supportkey'];

    try {
        var connection = mm.openConnection();
        if (MEMBER_ID && MEMBER_ID != '' && BLOG_ID && BLOG_ID != '' && COMMENT_TEXT && COMMENT_TEXT != '' && CLIENT_ID && CLIENT_ID != '') {
            mm.executeDML('INSERT INTO blog_comment_mapping (MEMBER_ID, BLOG_ID, COMMENT_TEXT, COMMENT_CREATED_DATETIME, STATUS, CLIENT_ID,IS_COMMENT_DELETE,IS_VISIBLE) VALUES (?,?,?,?,?,?,?,?)', [MEMBER_ID, BLOG_ID, COMMENT_TEXT, systemDate, STATUS, CLIENT_ID, 0, 0], supportKey, connection, (error, resultsComment) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                    mm.rollbackConnection(connection);
                    res.send({
                        code: 400,
                        message: "Failed to save post comment information!",
                    });
                }
                else {
                    mm.executeDML('select count(*)COMMENT_COUNT  FROM blog_comment_mapping where BLOG_ID = ? AND IS_COMMENT_DELETE=0 AND IS_VISIBLE=1', [BLOG_ID], supportKey, connection, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                            mm.rollbackConnection(connection)
                            res.send({
                                code: 400,
                                message: "Failed to get comment count information!",
                            });
                        } else {
                            mm.executeDML('UPDATE blog_master SET COMMENT_COUNT = ?,CREATED_MODIFIED_DATE=? where ID = ?', [results[0].COMMENT_COUNT, systemDate, BLOG_ID], supportKey, connection, (error, resultsLikes) => {
                                if (error) {
                                    console.log(error);
                                    logger.error(supportKey + " " + req.method + " " + req.url + " " + JSON.stringify(error), applicationkey);
                                    mm.rollbackConnection(connection)
                                    res.send({
                                        code: 400,
                                        message: "Failed to update comment information!",
                                    });
                                } else {
                                    addMemberLogs(MEMBER_ID, "blog comment", "Added Blog Comment", "Success", null, BLOG_ID);
                                    mm.commitConnection(connection)
                                    res.send({
                                        "code": 200,
                                        "message": "Successfully to save comment information..."
                                    });
                                }
                            })
                        }
                    })
                }
            })
        } else {
            res.send({
                code: 400,
                message: "MEMBER_ID, BLOG_ID, COMMENT_TEXT ,STATUS and CLIENT_ID Parameter Missing",
            });
        }
    } catch (error) {
        console.log(error);
        res.send({
            code: 500,
            message: "Something went wrong."
        });
    }
}