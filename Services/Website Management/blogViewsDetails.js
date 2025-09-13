const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");

const applicationkey = process.env.APPLICATION_KEY;

var blogViewsDetails = "blog_views_details";
var viewBlogViewsDetails = "view_" + blogViewsDetails;


function reqData(req) {
    var data = {
        MEMBER_ID: req.body.MEMBER_ID,
        BLOG_ID: req.body.BLOG_ID,
        DEVICE_ID: req.body.DEVICE_ID,
        CLIENT_ID: req.body.CLIENT_ID
    }
    return data;
}



exports.validate = function () {
    return [
        body('MEMBER_ID').isInt().optional(),
        body('BLOG_ID').isInt().optional(),
        body('DEVICE_ID').optional(),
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
            mm.executeQuery('select count(*) as cnt from ' + viewBlogViewsDetails + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to get blogViewsDetails count.",
                    });
                }
                else {
                    mm.executeQuery('select * from ' + viewBlogViewsDetails + ' where 1 ' + criteria, supportKey, (error, results) => {
                        if (error) {
                            console.log(error);
                            logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                            res.status(400).json({
                                "code": 400,
                                "message": "Failed to get blogViewsDetails information."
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
            mm.executeQueryData('INSERT INTO ' + blogViewsDetails + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to save blogViewsDetails information..."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "BlogViewsDetails information saved successfully...",
                    });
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
            mm.executeQueryData(`UPDATE ` + blogViewsDetails + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `, recordData, supportKey, (error, results) => {
                if (error) {
                    logger.error(supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
                    console.log(error);
                    res.status(400).json({
                        "code": 400,
                        "message": "Failed to update blogViewsDetails information."
                    });
                }
                else {
                    res.status(200).json({
                        "code": 200,
                        "message": "BlogViewsDetails information updated successfully...",
                    });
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

exports.addViews = (req, res) => {
    var data = reqData(req);
    const errors = validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {
        console.log(errors);
        return res.status(422).json({
            code: 422,
            message: errors.errors
        });
    }

    const { BLOG_ID, DEVICE_ID, MEMBER_ID } = data;
    if (!BLOG_ID || !DEVICE_ID) {
        return res.status(400).json({
            code: 400,
            message: "blog id and device id required."
        })
    }

    try {
        const connection = mm.openConnection();
        let query = "";
        let params = [];

        if (!MEMBER_ID) {
            query = `SELECT * FROM ${blogViewsDetails} WHERE BLOG_ID = ? AND DEVICE_ID = ? AND MEMBER_ID IS NULL`;
            params = [BLOG_ID, DEVICE_ID];
        } else {
            query = `SELECT * FROM ${blogViewsDetails} WHERE BLOG_ID = ? AND MEMBER_ID = ?`;
            params = [BLOG_ID, MEMBER_ID];
        }

        mm.executeDML(query, params, supportKey, connection, (error, resultsCheck) => {
            if (error) {
                mm.rollbackConnection(connection);
                console.log(error);
                logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                return res.status(400).json({
                    code: 400,
                    message: "Failed to check existing views."
                });
            } else {

                const alreadyViewed = resultsCheck && resultsCheck.length > 0;

                if (alreadyViewed) {
                    return res.status(200).json({
                        code: 200,
                        message: "Blog already viewed by this user or device."
                    });
                }
                else {
                    mm.executeDML(`INSERT INTO ${blogViewsDetails} SET ?`, data, supportKey, connection, (error, results) => {
                        if (error) {
                            mm.rollbackConnection(connection);
                            console.log(error);
                            logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                            return res.status(400).json({
                                code: 400,
                                message: "Failed to insert view record."
                            });
                        } else {
                            mm.executeDML(`UPDATE blog_master SET VIEW_COUNT = COALESCE(VIEW_COUNT, 0) + 1 WHERE ID = ?`, [BLOG_ID], supportKey, connection, (error, resultsUpdate) => {
                                if (error) {
                                    mm.rollbackConnection(connection);
                                    console.log(error);
                                    logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
                                    return res.status(400).json({
                                        code: 400,
                                        message: "Failed to update blog views."
                                    });
                                } else {
                                    mm.commitConnection(connection);
                                    return res.status(200).json({
                                        code: 200,
                                        message: "Blog views added successfully."
                                    });
                                }
                            })
                        }
                    });
                }
            }
        });
    } catch (error) {
        logger.error(`${supportKey} ${req.method} ${req.url} ${JSON.stringify(error)}`, applicationkey);
        console.log(error);
        res.status(500).json({
            code: 500,
            message: "Something went wrong."
        });
    }
};


